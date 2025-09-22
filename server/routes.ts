import type { Express, Request, Response } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCalculatorSettingsSchema, insertUserSchema, insertEventSchema, insertOrderSchema, insertTicketSchema, insertReceiptSchema, type User, type Event, type Order, type Ticket, type Receipt } from "@shared/schema";
import { z } from "zod";
import bcrypt from "bcrypt";
import { randomBytes } from "crypto";
import Stripe from "stripe";
import QRCode from "qrcode";
import mpesaService from "./mpesa-service.js";
import type { CallbackResponse, MPesaTransactionData } from "@shared/mpesa-types";

// Initialize Stripe - referencing javascript_stripe integration
const stripe = process.env.STRIPE_SECRET_KEY 
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" })
  : null;

// Extend Request to include session
interface AuthenticatedRequest extends Request {
  session: any & {
    userId?: string;
    user?: User;
    destroy: (callback: (err?: any) => void) => void;
  };
}

// Admin authentication middleware
async function requireAdmin(req: AuthenticatedRequest, res: Response, next: any) {
  try {
    // Check if user is authenticated
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Authentication required"
      });
    }

    // Get user details to check admin status
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    // Check if user is admin
    if (!user.isAdmin) {
      return res.status(403).json({
        message: "Admin access required"
      });
    }

    // User is admin, proceed to next middleware
    next();
  } catch (error) {
    console.error("Error in admin middleware:", error);
    res.status(500).json({
      message: "Internal server error"
    });
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Stripe webhook endpoint - raw body already handled in server/index.ts
  app.post('/api/webhooks/stripe', async (req: Request, res: Response) => {
    if (!stripe) {
      return res.status(501).send('Stripe not configured');
    }
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    
    if (!sig || !webhookSecret) {
      console.error('Missing Stripe signature or webhook secret');
      return res.status(400).send('Missing Stripe signature or webhook secret');
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
      console.error('Stripe webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook signature verification failed: ${err.message}`);
    }

    try {
      // Handle payment_intent.succeeded event
      if (event.type === 'payment_intent.succeeded') {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log('Payment succeeded:', paymentIntent.id);

        // Find order by payment intent ID
        const order = await storage.getOrderByPaymentIntentId(paymentIntent.id);
        if (!order) {
          console.error('Order not found for PaymentIntent:', paymentIntent.id);
          return res.status(404).send('Order not found');
        }

        // Mark order as completed
        await storage.updateOrderStatus(order.id, 'completed', new Date());

        // Create receipt
        const charges = paymentIntent.charges?.data;
        const charge = charges && charges.length > 0 ? charges[0] : null;
        const paymentMethodDetails = charge?.payment_method_details?.card;

        const receiptNumber = `TCK-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
        
        // TZS is zero-decimal currency, don't divide by 100
        const receiptAmount = paymentIntent.currency === 'tzs' 
          ? paymentIntent.amount.toString()
          : (paymentIntent.amount / 100).toString();

        await storage.createReceipt({
          orderId: order.id,
          paymentIntentId: paymentIntent.id,
          chargeId: charge?.id,
          amount: receiptAmount,
          currency: paymentIntent.currency.toUpperCase(),
          paymentMethod: 'card',
          cardBrand: paymentMethodDetails?.brand,
          cardLast4: paymentMethodDetails?.last4,
          receiptNumber: receiptNumber,
        });

        // Generate tickets
        await storage.generateTicketsForOrder(order.id);

        console.log(`Order ${order.id} completed successfully with receipt ${receiptNumber}`);
      }

      res.status(200).send('Webhook received');
    } catch (error) {
      console.error('Error processing webhook:', error);
      res.status(500).send('Error processing webhook');
    }
  });

  // Authentication routes
  
  // PATCH /api/profile/update - Update user profile
  app.patch("/api/profile/update", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      // Basic validation
      const { firstName, lastName, email, phone } = req.body;
      
      if (email && !email.includes('@')) {
        return res.status(400).json({
          message: "Invalid email format"
        });
      }
      
      // Update user profile
      const updatedUser = await storage.updateUserProfile(req.session.userId, {
        firstName,
        lastName,
        email,
        phone
      });

      if (!updatedUser) {
        return res.status(404).json({
          message: "User not found"
        });
      }

      // Remove sensitive fields before returning
      const { password, ...safeUser } = updatedUser;
      
      res.json({
        message: "Profile updated successfully",
        user: safeUser
      });
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // PATCH /api/profile/password - Update user password
  app.patch("/api/profile/password", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { currentPassword, newPassword } = req.body;

      // Validate input
      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          message: "Current password and new password are required"
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          message: "New password must be at least 6 characters long"
        });
      }

      // Update password
      const success = await storage.updateUserPassword(req.session.userId, currentPassword, newPassword);

      if (!success) {
        return res.status(400).json({
          message: "Current password is incorrect"
        });
      }

      res.json({
        message: "Password updated successfully"
      });
    } catch (error) {
      console.error("Error updating password:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // POST /api/register - User registration
  app.post("/api/register", async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByUsername(validatedData.username);
      if (existingUser) {
        return res.status(409).json({
          message: "Username already exists"
        });
      }
      
      // Check if email already exists
      if (validatedData.email) {
        const existingEmailUser = await storage.getUserByEmail(validatedData.email);
        if (existingEmailUser) {
          return res.status(409).json({
            message: "Email already registered"
          });
        }
      }
      
      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(validatedData.password, saltRounds);
      
      // Create user - FORCE isAdmin to false for security
      const user = await storage.createUser({
        ...validatedData,
        password: hashedPassword,
        isAdmin: false  // CRITICAL: Prevent privilege escalation
      });
      
      // Remove password from response
      const { password, ...safeUser } = user;
      
      // Set session
      req.session.userId = user.id;
      req.session.user = safeUser as User;
      
      res.status(201).json({
        message: "User registered successfully",
        user: safeUser
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Invalid input data",
          errors: error.errors
        });
      }
      
      console.error("Error registering user:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });
  
  // POST /api/login - User login
  app.post("/api/login", async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({
          message: "Username and password are required"
        });
      }
      
      // Find user
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({
          message: "Invalid credentials"
        });
      }
      
      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({
          message: "Invalid credentials"
        });
      }
      
      // Remove password from response
      const { password: _, ...safeUser } = user;
      
      // Set session
      req.session.userId = user.id;
      req.session.user = safeUser as User;
      
      res.json({
        message: "Login successful",
        user: safeUser
      });
    } catch (error) {
      console.error("Error logging in user:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });
  
  // POST /api/logout - User logout
  app.post("/api/logout", (req: AuthenticatedRequest, res: Response) => {
    req.session.destroy((err: any) => {
      if (err) {
        console.error("Error destroying session:", err);
        return res.status(500).json({
          message: "Error logging out"
        });
      }
      
      res.clearCookie('connect.sid');
      res.json({
        message: "Logout successful"
      });
    });
  });
  
  // GET /api/me - Get current user
  app.get("/api/me", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Not authenticated"
        });
      }
      
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({
          message: "User not found"
        });
      }
      
      // Remove password from response
      const { password, ...safeUser } = user;
      
      res.json({
        user: safeUser
      });
    } catch (error) {
      console.error("Error fetching current user:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // Calculator settings routes
  
  // GET /api/calculator-settings - Get current calculator configuration
  app.get("/api/calculator-settings", async (req, res) => {
    try {
      const settings = await storage.getCalculatorSettings();
      
      if (!settings) {
        return res.status(404).json({ 
          message: "Calculator settings not found" 
        });
      }

      res.json(settings);
    } catch (error) {
      console.error("Error fetching calculator settings:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // PUT /api/calculator-settings - Update calculator configuration (admin only)
  app.put("/api/calculator-settings", requireAdmin, async (req, res) => {
    try {
      // Validate request body against the schema
      const validatedData = insertCalculatorSettingsSchema.parse(req.body);
      
      const updatedSettings = await storage.updateCalculatorSettings(validatedData);
      
      res.json(updatedSettings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Invalid input data",
          errors: error.errors
        });
      }
      
      console.error("Error updating calculator settings:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // Event management routes
  
  // GET /api/events - Get all active events
  app.get("/api/events", async (req, res) => {
    try {
      const events = await storage.getEvents();
      res.json(events);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/events/search - Enhanced search with filtering, sorting, and pagination
  app.get("/api/events/search", async (req, res) => {
    try {
      const {
        q: query,
        category,
        location,
        minPrice,
        maxPrice,
        startDate,
        endDate,
        sortBy,
        sortOrder,
        page = '1',
        limit = '20'
      } = req.query;

      // Parse and validate query parameters
      const filters: any = {};
      
      if (query && typeof query === 'string') {
        filters.query = query.trim();
      }
      
      if (category && typeof category === 'string' && category !== 'All') {
        filters.category = category;
      }
      
      if (location && typeof location === 'string') {
        filters.location = location.trim();
      }
      
      if (minPrice && typeof minPrice === 'string') {
        const min = parseFloat(minPrice);
        if (!isNaN(min) && min >= 0) {
          filters.minPrice = min;
        }
      }
      
      if (maxPrice && typeof maxPrice === 'string') {
        const max = parseFloat(maxPrice);
        if (!isNaN(max) && max >= 0) {
          filters.maxPrice = max;
        }
      }
      
      if (startDate && typeof startDate === 'string') {
        const start = new Date(startDate);
        if (!isNaN(start.getTime())) {
          filters.startDate = start;
        }
      }
      
      if (endDate && typeof endDate === 'string') {
        const end = new Date(endDate);
        if (!isNaN(end.getTime())) {
          filters.endDate = end;
        }
      }
      
      if (sortBy && typeof sortBy === 'string' && ['date', 'price', 'title', 'popularity'].includes(sortBy)) {
        filters.sortBy = sortBy as 'date' | 'price' | 'title' | 'popularity';
      }
      
      if (sortOrder && typeof sortOrder === 'string' && ['asc', 'desc'].includes(sortOrder)) {
        filters.sortOrder = sortOrder as 'asc' | 'desc';
      }
      
      // Parse pagination
      const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
      const limitNum = Math.max(1, Math.min(100, parseInt(limit as string, 10) || 20)); // Max 100 events per page
      
      filters.offset = (pageNum - 1) * limitNum;
      filters.limit = limitNum;

      const result = await storage.searchEvents(filters);
      const totalPages = Math.ceil(result.total / limitNum);
      
      res.json({
        events: result.events,
        total: result.total,
        hasMore: result.hasMore,
        page: pageNum,
        limit: limitNum,
        totalPages
      });
    } catch (error) {
      console.error("Error searching events:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/events/category/:category - Get events by category
  app.get("/api/events/category/:category", async (req, res) => {
    try {
      const { category } = req.params;
      const events = await storage.getEventsByCategory(category);
      res.json(events);
    } catch (error) {
      console.error("Error fetching events by category:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/events/my-events - Get events organized by the authenticated user
  app.get("/api/events/my-events", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const user = await storage.getUser(req.session.userId);
      let events;
      
      if (user?.isAdmin) {
        // Admins can see all events
        events = await storage.getAllEvents();
      } else {
        // Regular users only see their own events
        events = await storage.getEventsByOrganizer(req.session.userId);
      }
      
      // Format for event selector
      const eventOptions = events.map(event => ({
        id: event.id,
        title: event.title,
        venue: event.venue,
        date: event.date.toISOString(),
        isActive: event.isActive
      }));
      
      res.json(eventOptions);
    } catch (error) {
      console.error("Error fetching user events:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/events/:id - Get single event
  app.get("/api/events/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const event = await storage.getEvent(id);
      
      if (!event) {
        return res.status(404).json({ 
          message: "Event not found" 
        });
      }
      
      res.json(event);
    } catch (error) {
      console.error("Error fetching event:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // POST /api/events - Create new event (authenticated users only)
  app.post("/api/events", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      // Validate request body
      const validatedData = insertEventSchema.parse(req.body);
      
      // Set organizer ID to current user
      const eventData = {
        ...validatedData,
        organizerId: req.session.userId
      };
      
      const event = await storage.createEvent(eventData);
      res.status(201).json(event);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Invalid input data",
          errors: error.errors
        });
      }
      
      console.error("Error creating event:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // PUT /api/events/:id - Update event (organizer only)
  app.put("/api/events/:id", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { id } = req.params;
      
      // Check if event exists and user is the organizer or admin
      const existingEvent = await storage.getEvent(id);
      if (!existingEvent) {
        return res.status(404).json({
          message: "Event not found"
        });
      }
      
      // Get user details to check admin status
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({
          message: "User not found"
        });
      }
      
      // Allow organizers and admins to update events
      if (existingEvent.organizerId !== req.session.userId && !user.isAdmin) {
        return res.status(403).json({
          message: "Not authorized to update this event"
        });
      }

      // Validate request body
      const validatedData = insertEventSchema.partial().parse(req.body);
      
      const event = await storage.updateEvent(id, validatedData);
      
      if (!event) {
        return res.status(404).json({
          message: "Event not found"
        });
      }
      
      res.json(event);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Invalid input data",
          errors: error.errors
        });
      }
      
      console.error("Error updating event:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // DELETE /api/events/:id - Delete event (organizer only)
  app.delete("/api/events/:id", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { id } = req.params;
      
      // Check if event exists and user is the organizer or admin
      const existingEvent = await storage.getEvent(id);
      if (!existingEvent) {
        return res.status(404).json({
          message: "Event not found"
        });
      }
      
      // Get user details to check admin status
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({
          message: "User not found"
        });
      }
      
      // Allow organizers and admins to delete events
      if (existingEvent.organizerId !== req.session.userId && !user.isAdmin) {
        return res.status(403).json({
          message: "Not authorized to delete this event"
        });
      }

      const success = await storage.deleteEvent(id);
      
      if (!success) {
        return res.status(404).json({
          message: "Event not found"
        });
      }
      
      res.json({ message: "Event deleted successfully" });
    } catch (error) {
      console.error("Error deleting event:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // Ticket and Order API routes
  
  // POST /api/events/:id/purchase - Create order and initiate payment for tickets
  app.post("/api/events/:id/purchase", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { id: eventId } = req.params;
      const { ticketQuantity, paymentMethod = 'stripe' } = req.body;

      // Validate input
      if (!ticketQuantity || ticketQuantity < 1) {
        return res.status(400).json({
          message: "Invalid ticket quantity"
        });
      }

      // Get event details
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({
          message: "Event not found"
        });
      }

      // Check if enough tickets are available
      if (event.availableTickets < ticketQuantity) {
        return res.status(400).json({
          message: `Only ${event.availableTickets} tickets available`
        });
      }

      // Calculate total amount (price is stored as string, convert to number)
      const basePrice = parseFloat(event.price);
      const totalAmount = (basePrice + 2000) * ticketQuantity; // Add processing fee

      if (paymentMethod === 'card') {
        // Stripe Card payment flow
        if (!stripe) {
          return res.status(501).json({ 
            success: false,
            message: "Card payments not available - Stripe not configured" 
          });
        }

        // Create order
        const order = await storage.createOrder({
          userId: req.session.userId,
          eventId,
          totalAmount: totalAmount.toString(),
          ticketQuantity,
          status: "pending",
          paymentMethod: "card"
        });

        // Create Stripe PaymentIntent - TZS is zero-decimal currency
        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(totalAmount), // TZS doesn't use cents
          currency: "tzs", 
          metadata: {
            orderId: order.id,
            eventId,
            userId: req.session.userId,
            ticketQuantity: ticketQuantity.toString()
          }
        });

        // Associate PaymentIntent with order
        await storage.updateOrderPaymentIntentId(order.id, paymentIntent.id);

        res.status(201).json({
          success: true,
          orderId: order.id,
          clientSecret: paymentIntent.client_secret,
          totalAmount,
          displayTotal: totalAmount
        });
      } else {
        // Legacy Stripe flow - fallback
        const order = await storage.createOrder({
          userId: req.session.userId,
          eventId,
          totalAmount: totalAmount.toString(),
          ticketQuantity,
          status: "pending",
          paymentMethod: "stripe"
        });

        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(totalAmount),
          currency: "tzs",
          metadata: {
            orderId: order.id,
            eventId,
            userId: req.session.userId,
            ticketQuantity: ticketQuantity.toString()
          }
        });

        res.status(201).json({
          orderId: order.id,
          clientSecret: paymentIntent.client_secret,
          totalAmount,
          ticketQuantity
        });
      }
    } catch (error) {
      console.error("Error creating order:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // POST /api/orders/:id/complete - Complete order and create tickets after successful payment
  app.post("/api/orders/:id/complete", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { id: orderId } = req.params;
      const { paymentIntentId } = req.body;

      // Get order
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({
          message: "Order not found"
        });
      }

      // Verify order belongs to user
      if (order.userId !== req.session.userId) {
        return res.status(403).json({
          message: "Not authorized to complete this order"
        });
      }

      // Check if order is already completed
      if (order.status === "completed") {
        return res.status(400).json({
          message: "Order already completed"
        });
      }

      // Verify payment with Stripe and validate details
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      if (paymentIntent.status !== "succeeded") {
        return res.status(400).json({
          message: "Payment not confirmed"
        });
      }

      // Get event for proper amount validation
      const event = await storage.getEvent(order.eventId);
      if (!event) {
        return res.status(404).json({
          message: "Event not found"
        });
      }

      // Validate payment amount against server-computed total (prevent tampering)
      const serverComputedAmount = Math.round(parseFloat(event.price) * order.ticketQuantity * 100); // Convert to cents
      if (paymentIntent.amount !== serverComputedAmount) {
        return res.status(400).json({
          message: "Payment amount mismatch"
        });
      }

      // Validate currency (allowing both TZS for live mode and USD for test mode)
      if (paymentIntent.currency !== "tzs" && paymentIntent.currency !== "usd") {
        return res.status(400).json({
          message: "Payment currency mismatch"
        });
      }

      // Strict payment intent binding validation
      if (!paymentIntent.metadata?.orderId || paymentIntent.metadata.orderId !== orderId) {
        return res.status(400).json({
          message: "Payment intent not bound to this order"
        });
      }

      if (!paymentIntent.metadata?.userId || paymentIntent.metadata.userId !== req.session.userId) {
        return res.status(400).json({
          message: "Payment intent not authorized for this user"
        });
      }

      // Check if payment intent was already used for another order (idempotency)
      const existingOrder = await storage.getOrderByPaymentIntent(paymentIntentId);
      if (existingOrder && existingOrder.id !== orderId) {
        return res.status(400).json({
          message: "Payment intent already used"
        });
      }

      // Check ticket availability again (race condition protection)
      if (event.availableTickets < order.ticketQuantity) {
        return res.status(400).json({
          message: "Tickets no longer available"
        });
      }

      // Perform all operations in a transaction for atomicity
      const db = await import("./db").then(m => m.db);
      const { events } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");

      const tickets: Ticket[] = await db.transaction(async (tx) => {
        // Import schemas and types needed within transaction
        const { orders, tickets: ticketsTable } = await import("@shared/schema");
        
        // Double-check availability within transaction
        const [currentEvent] = await tx
          .select({ availableTickets: events.availableTickets })
          .from(events)
          .where(eq(events.id, order.eventId));

        if (!currentEvent || currentEvent.availableTickets < order.ticketQuantity) {
          throw new Error("Tickets no longer available");
        }

        // Update event available tickets first
        const newAvailableTickets = currentEvent.availableTickets - order.ticketQuantity;
        await tx.update(events)
          .set({ availableTickets: newAvailableTickets })
          .where(eq(events.id, order.eventId));

        // Create tickets with enhanced QR security (within transaction)
        const ticketsInTx: Ticket[] = [];
        for (let i = 0; i < order.ticketQuantity; i++) {
          // Generate secure QR code data with timestamp and random component
          const timestamp = Date.now();
          const randomPart = Math.random().toString(36).substring(2, 15);
          const qrData = `TICKET:${order.id}:${i + 1}:${timestamp}:${randomPart}`;
          const qrCode = await QRCode.toDataURL(qrData);

          // Insert ticket using transaction handle
          const [ticket] = await tx.insert(ticketsTable)
            .values({
              userId: req.session.userId,
              eventId: order.eventId,
              orderId: order.id,
              qrCode,
              purchasePrice: event.price,
              status: "active",
              purchasedAt: new Date()
            })
            .returning();

          ticketsInTx.push(ticket);
        }

        // Update order status to completed with payment reference (within transaction)
        await tx.update(orders)
          .set({ 
            status: "completed",
            paymentIntentId,
            updatedAt: new Date()
          })
          .where(eq(orders.id, orderId));

        return ticketsInTx;
      });

      res.json({
        message: "Order completed successfully",
        tickets,
        order: { ...order, status: "completed" }
      });
    } catch (error) {
      console.error("Error completing order:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // GET /api/tickets/user/:userId - Get user's tickets
  app.get("/api/tickets/user/:userId", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { userId } = req.params;

      // Users can only access their own tickets
      if (userId !== req.session.userId) {
        return res.status(403).json({
          message: "Not authorized to access these tickets"
        });
      }

      const tickets = await storage.getTicketsByUser(userId);
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching user tickets:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // GET /api/tickets/:id - Get single ticket
  app.get("/api/tickets/:id", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { id } = req.params;
      const ticket = await storage.getTicket(id);
      
      if (!ticket) {
        return res.status(404).json({
          message: "Ticket not found"
        });
      }

      // Users can only access their own tickets
      if (ticket.userId !== req.session.userId) {
        return res.status(403).json({
          message: "Not authorized to access this ticket"
        });
      }

      res.json(ticket);
    } catch (error) {
      console.error("Error fetching ticket:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // GET /api/orders/user/:userId - Get user's orders
  app.get("/api/orders/user/:userId", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { userId } = req.params;

      // Users can only access their own orders
      if (userId !== req.session.userId) {
        return res.status(403).json({
          message: "Not authorized to access these orders"
        });
      }

      const orders = await storage.getOrdersByUser(userId);
      res.json(orders);
    } catch (error) {
      console.error("Error fetching user orders:", error);
      res.status(500).json({
        message: "Internal server error"
      });
    }
  });

  // M-Pesa Payment Routes
  
  // POST /api/mpesa/payment - Initiate M-Pesa STK Push payment
  app.post("/api/mpesa/payment", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { orderId, phoneNumber } = req.body;

      // Validate input
      if (!orderId || !phoneNumber) {
        return res.status(400).json({
          message: "Order ID and phone number are required"
        });
      }

      // Validate phone number format
      if (!mpesaService.validatePhoneNumber(phoneNumber)) {
        return res.status(400).json({
          message: "Invalid phone number format. Use format: 0712345678 or +254712345678"
        });
      }

      // Get order
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({
          message: "Order not found"
        });
      }

      // Verify order belongs to user
      if (order.userId !== req.session.userId) {
        return res.status(403).json({
          message: "Not authorized to pay for this order"
        });
      }

      // Check if order is already completed
      if (order.status === "completed") {
        return res.status(400).json({
          message: "Order already completed"
        });
      }

      // Get event details
      const event = await storage.getEvent(order.eventId);
      if (!event) {
        return res.status(404).json({
          message: "Event not found"
        });
      }

      // Initiate M-Pesa payment
      const mpesaResponse = await mpesaService.initiateSTKPush({
        amount: parseFloat(order.totalAmount),
        phoneNumber,
        accountReference: `TICKET-${orderId.slice(-8)}`,
        description: `TickPay: ${event.title}`,
        orderId
      });

      // Update order with M-Pesa details
      await storage.updateOrder(orderId, {
        paymentMethod: "mpesa",
        paymentReference: mpesaResponse.CheckoutRequestID
      });

      // Create payment record
      await storage.createPayment({
        orderId,
        amount: order.totalAmount,
        currency: "TZS",
        paymentMethod: "mpesa",
        phoneNumber,
        transactionId: mpesaResponse.CheckoutRequestID,
        status: "pending"
      });

      res.status(200).json({
        success: true,
        message: "Payment request sent to your phone",
        checkoutRequestId: mpesaResponse.CheckoutRequestID,
        customerMessage: mpesaResponse.CustomerMessage
      });
    } catch (error: any) {
      console.error("M-Pesa payment initiation failed:", error);
      res.status(500).json({
        message: error.message || "Payment initiation failed"
      });
    }
  });

  // POST /api/mpesa/callback - Handle M-Pesa payment callback
  app.post("/api/mpesa/callback", async (req: Request, res: Response) => {
    try {
      const callbackData: CallbackResponse = req.body;
      const { stkCallback } = callbackData.Body;

      console.log('M-Pesa Callback received:', JSON.stringify(stkCallback, null, 2));

      if (stkCallback.ResultCode === 0) {
        // Payment successful
        const metadata = stkCallback.CallbackMetadata?.Item || [];
        const transactionData: MPesaTransactionData = {
          merchantRequestId: stkCallback.MerchantRequestID,
          checkoutRequestId: stkCallback.CheckoutRequestID,
          amount: metadata.find(item => item.Name === 'Amount')?.Value || 0,
          mpesaReceiptNumber: metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value as string || '',
          transactionDate: metadata.find(item => item.Name === 'TransactionDate')?.Value || 0,
          phoneNumber: metadata.find(item => item.Name === 'PhoneNumber')?.Value as string || '',
        };

        // Find order by checkout request ID
        const order = await storage.getOrderByPaymentReference(stkCallback.CheckoutRequestID);
        if (!order) {
          console.error('Order not found for CheckoutRequestID:', stkCallback.CheckoutRequestID);
          return res.status(200).json({ message: 'Callback received' });
        }

        // Update payment record
        await storage.updatePaymentByTransactionId(stkCallback.CheckoutRequestID, {
          status: "completed",
          mpesaReceiptNumber: transactionData.mpesaReceiptNumber,
          webhookData: stkCallback
        } as any);

        // Complete the order (similar to Stripe completion logic)
        const event = await storage.getEvent(order.eventId);
        if (!event) {
          console.error('Event not found for order:', order.id);
          return res.status(200).json({ message: 'Callback received' });
        }

        // Check ticket availability one more time
        if (event.availableTickets < order.ticketQuantity) {
          console.error('Insufficient tickets available');
          return res.status(200).json({ message: 'Callback received' });
        }

        // Create tickets for completed M-Pesa payment
        const tickets = [];
        for (let i = 0; i < order.ticketQuantity; i++) {
          const ticketId = randomBytes(16).toString('hex');
          // Use simple ticket ID for QR code to avoid database index size issues
          const qrCode = await QRCode.toDataURL(ticketId);
          
          const ticket = await storage.createTicket({
            userId: order.userId,
            eventId: order.eventId,
            orderId: order.id,
            qrCode,
            purchasePrice: (parseFloat(order.totalAmount) / order.ticketQuantity).toString(),
            status: "active"
          });
          
          tickets.push(ticket);
        }

        // Update event availability  
        await storage.updateEvent(order.eventId, {
          availableTickets: event.availableTickets - order.ticketQuantity
        } as any);

        // Update order status
        await storage.updateOrder(order.id, {
          status: "completed",
          mpesaReceiptNumber: transactionData.mpesaReceiptNumber
        } as any);

        console.log('M-Pesa payment processed successfully:', {
          orderId: order.id,
          mpesaReceipt: transactionData.mpesaReceiptNumber,
          ticketsCreated: tickets.length
        });
      } else {
        // Payment failed
        console.log('M-Pesa payment failed:', stkCallback.ResultDesc);
        
        // Find and update payment record
        const order = await storage.getOrderByPaymentReference(stkCallback.CheckoutRequestID);
        if (order) {
          await storage.updatePaymentByTransactionId(stkCallback.CheckoutRequestID, {
            status: "failed",
            webhookData: stkCallback
          });
          
          await storage.updateOrder(order.id, {
            status: "failed"
          });
        }
      }

      res.status(200).json({ message: 'Callback received' });
    } catch (error) {
      console.error('M-Pesa callback processing failed:', error);
      res.status(500).json({ error: 'Callback processing failed' });
    }
  });

  // GET /api/mpesa/status/:checkoutRequestId - Check M-Pesa payment status
  app.get("/api/mpesa/status/:checkoutRequestId", async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }

      const { checkoutRequestId } = req.params;

      // Query M-Pesa status
      const status = await mpesaService.querySTKPush(checkoutRequestId);
      
      // Check if payment is successful and order needs completion
      if (status.ResponseCode === "0") {
        // Find order by checkout request ID
        const order = await storage.getOrderByPaymentReference(checkoutRequestId);
        if (order && order.status === "pending") {
          console.log('Processing successful M-Pesa payment from status check:', checkoutRequestId);
          
          // Get event details
          const event = await storage.getEvent(order.eventId);
          if (!event) {
            console.error('Event not found for order:', order.id);
            return res.status(200).json({ ...status, status: 'failed' });
          }

          // Check ticket availability
          if (event.availableTickets < order.ticketQuantity) {
            console.error('Insufficient tickets available');
            return res.status(200).json({ ...status, status: 'failed' });
          }

          // Create tickets for successful payment
          const tickets = [];
          for (let i = 0; i < order.ticketQuantity; i++) {
            const ticketId = randomBytes(16).toString('hex');
            // Use simple ticket ID for QR code to avoid database index size issues
            const qrCode = await QRCode.toDataURL(ticketId);
            
            const ticket = await storage.createTicket({
              userId: order.userId,
              eventId: order.eventId,
              orderId: order.id,
              qrCode,
              purchasePrice: (parseFloat(order.totalAmount) / order.ticketQuantity).toString(),
              status: "active"
            });
            
            tickets.push(ticket);
          }

          // Update event availability  
          await storage.updateEvent(order.eventId, {
            availableTickets: event.availableTickets - order.ticketQuantity
          } as any);

          // Update order status
          await storage.updateOrder(order.id, {
            status: "completed",
            mpesaReceiptNumber: status.MpesaReceiptNumber || `SIM_${Date.now()}`
          } as any);

          // Update payment record
          await storage.updatePaymentByTransactionId(checkoutRequestId, {
            status: "completed",
            mpesaReceiptNumber: status.MpesaReceiptNumber || `SIM_${Date.now()}`,
            webhookData: status
          } as any);

          console.log('M-Pesa payment completed via status check:', {
            orderId: order.id,
            checkoutRequestId,
            ticketsCreated: tickets.length
          });
          
          return res.status(200).json({ ...status, status: 'completed' });
        }
      }
      
      // Return status with simplified response for frontend
      const simpleStatus = status.ResponseCode === "0" ? 'completed' : 
                          status.ResponseCode === "1" ? 'failed' : 'pending';
      
      res.status(200).json({ ...status, status: simpleStatus });
    } catch (error: any) {
      console.error('M-Pesa status check failed:', error);
      res.status(500).json({
        message: error.message || "Status check failed"
      });
    }
  });

  // Stripe webhook endpoint - must handle raw body for signature verification
  app.post("/api/webhooks/stripe", express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('Stripe webhook secret not configured');
      return res.status(400).send('Webhook secret not configured');
    }

    let event: Stripe.Event;

    try {
      // Verify webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig as string, webhookSecret);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    try {
      switch (event.type) {
        case 'payment_intent.succeeded':
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          await handlePaymentIntentSucceeded(paymentIntent);
          break;
        case 'payment_intent.payment_failed':
          const failedPaymentIntent = event.data.object as Stripe.PaymentIntent;
          await handlePaymentIntentFailed(failedPaymentIntent);
          break;
        default:
          console.log(`Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Webhook event processing failed:', error);
      res.status(500).send('Webhook processing failed');
    }
  });

  // Helper function to handle successful payment
  async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    try {
      const orderId = paymentIntent.metadata?.orderId;
      
      if (!orderId) {
        console.error('No orderId in PaymentIntent metadata');
        return;
      }

      // Get the order
      const order = await storage.getOrder(orderId);
      if (!order) {
        console.error(`Order not found for PaymentIntent: ${paymentIntent.id}`);
        return;
      }

      // Check if order is already completed
      if (order.status === 'completed') {
        console.log(`Order ${orderId} already completed`);
        return;
      }

      // Get event details for ticket creation
      const event = await storage.getEvent(order.eventId);
      if (!event) {
        console.error(`Event not found for order: ${orderId}`);
        return;
      }

      console.log(`Processing successful payment for order: ${orderId}`);

      // Import database modules for transaction
      const db = await import("./db").then(m => m.db);
      const { events, orders, tickets: ticketsTable } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");

      // Create tickets and update order in transaction
      const tickets: Ticket[] = await db.transaction(async (tx) => {
        // Check ticket availability within transaction
        const [currentEvent] = await tx
          .select({ availableTickets: events.availableTickets })
          .from(events)
          .where(eq(events.id, order.eventId));

        if (!currentEvent || currentEvent.availableTickets < order.ticketQuantity) {
          throw new Error("Tickets no longer available");
        }

        // Update event available tickets
        const newAvailableTickets = currentEvent.availableTickets - order.ticketQuantity;
        await tx.update(events)
          .set({ availableTickets: newAvailableTickets })
          .where(eq(events.id, order.eventId));

        // Create tickets
        const ticketsInTx: Ticket[] = [];
        for (let i = 0; i < order.ticketQuantity; i++) {
          const timestamp = Date.now();
          const randomPart = Math.random().toString(36).substring(2, 15);
          const qrData = `TICKET:${order.id}:${i + 1}:${timestamp}:${randomPart}`;
          const qrCode = await QRCode.toDataURL(qrData);

          const [ticket] = await tx.insert(ticketsTable)
            .values({
              userId: order.userId,
              eventId: order.eventId,
              orderId: order.id,
              qrCode,
              purchasePrice: event.price,
              status: "active",
              purchasedAt: new Date()
            })
            .returning();

          ticketsInTx.push(ticket);
        }

        // Update order status to completed
        await tx.update(orders)
          .set({ 
            status: "completed",
            paymentIntentId: paymentIntent.id,
            updatedAt: new Date()
          })
          .where(eq(orders.id, orderId));

        return ticketsInTx;
      });

      console.log(`Successfully processed payment for order ${orderId}, created ${tickets.length} tickets`);
    } catch (error) {
      console.error('Error processing successful payment:', error);
      throw error;
    }
  }

  // Helper function to handle failed payment
  async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
    try {
      const orderId = paymentIntent.metadata?.orderId;
      
      if (!orderId) {
        console.error('No orderId in PaymentIntent metadata for failed payment');
        return;
      }

      // Update order status to failed
      await storage.updateOrder(orderId, {
        status: "failed",
        paymentIntentId: paymentIntent.id,
        updatedAt: new Date()
      });

      console.log(`Updated order ${orderId} status to failed`);
    } catch (error) {
      console.error('Error processing failed payment:', error);
    }
  }

  // Admin Analytics API Routes (admin only)
  
  // GET /api/admin/analytics/summary - Get analytics summary
  app.get("/api/admin/analytics/summary", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = await storage.getAnalyticsSummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching analytics summary:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/admin/analytics/revenue - Get revenue over time
  app.get("/api/admin/analytics/revenue", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const daysParam = req.query.days as string;
      const days = daysParam ? Math.max(1, Math.min(365, parseInt(daysParam))) : 30;
      
      if (daysParam && isNaN(days)) {
        return res.status(400).json({ message: "Invalid days parameter" });
      }
      
      const revenueData = await storage.getRevenueOverTime(days);
      res.json(revenueData);
    } catch (error) {
      console.error("Error fetching revenue analytics:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/admin/analytics/events - Get event performance
  app.get("/api/admin/analytics/events", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const eventPerformance = await storage.getEventPerformance();
      res.json(eventPerformance);
    } catch (error) {
      console.error("Error fetching event performance:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/admin/analytics/users - Get user registration trends
  app.get("/api/admin/analytics/users", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const daysParam = req.query.days as string;
      const days = daysParam ? Math.max(1, Math.min(365, parseInt(daysParam))) : 30;
      
      if (daysParam && isNaN(days)) {
        return res.status(400).json({ message: "Invalid days parameter" });
      }
      
      const userTrends = await storage.getUserRegistrationTrends(days);
      res.json(userTrends);
    } catch (error) {
      console.error("Error fetching user analytics:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/admin/analytics/payments - Get payment method breakdown
  app.get("/api/admin/analytics/payments", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const paymentBreakdown = await storage.getPaymentMethodBreakdown();
      res.json(paymentBreakdown);
    } catch (error) {
      console.error("Error fetching payment analytics:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // Event Organizer Analytics Routes
  
  // GET /api/organizer/analytics/summary - Get organizer's events summary
  app.get("/api/organizer/analytics/summary", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const summary = await storage.getOrganizerEventsSummary(req.session.userId);
      res.json(summary);
    } catch (error) {
      console.error("Error fetching organizer summary:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/organizer/analytics/events - Get organizer's events performance
  app.get("/api/organizer/analytics/events", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const eventsPerformance = await storage.getOrganizerEventsPerformance(req.session.userId);
      res.json(eventsPerformance);
    } catch (error) {
      console.error("Error fetching organizer events:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/organizer/analytics/revenue - Get organizer's revenue over time
  app.get("/api/organizer/analytics/revenue", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const daysParam = req.query.days as string;
      const days = daysParam ? Math.max(1, Math.min(365, parseInt(daysParam))) : 30;
      
      if (daysParam && isNaN(days)) {
        return res.status(400).json({ message: "Invalid days parameter" });
      }
      
      const revenueData = await storage.getOrganizerRevenueOverTime(req.session.userId, days);
      res.json(revenueData);
    } catch (error) {
      console.error("Error fetching organizer revenue:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/organizer/analytics/attendees - Get organizer's attendees list
  app.get("/api/organizer/analytics/attendees", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const eventId = req.query.eventId as string;
      const attendees = await storage.getOrganizerAttendeesList(req.session.userId, eventId);
      res.json(attendees);
    } catch (error) {
      console.error("Error fetching organizer attendees:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // QR Code validation and entry management routes
  
  // POST /api/qr/validate - Validate QR code and get ticket information (organizers/admins only)
  app.post("/api/qr/validate", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      // Validate request body with Zod
      const requestSchema = z.object({
        qrCode: z.string().min(1, "QR code is required"),
        eventId: z.string().uuid("Valid event ID is required")
      });
      
      const validationResult = requestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.errors
        });
      }
      
      const { qrCode, eventId } = validationResult.data;
      
      // Check if user is admin or event organizer
      const user = await storage.getUser(req.session.userId);
      if (!user?.isAdmin) {
        const event = await storage.getEvent(eventId);
        if (!event || event.organizerId !== req.session.userId) {
          return res.status(403).json({
            message: "Not authorized to validate tickets for this event"
          });
        }
      }
      
      const qrValidationResult = await storage.validateQRCode(qrCode);
      
      // Additional check: ensure ticket belongs to the specified event
      if (qrValidationResult.valid && qrValidationResult.ticket?.eventId !== eventId) {
        return res.json({
          valid: false,
          error: "Ticket does not belong to this event"
        });
      }
      
      res.json(qrValidationResult);
    } catch (error) {
      console.error("Error validating QR code:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // POST /api/qr/entry - Mark ticket as used for entry (organizers/admins only)
  app.post("/api/qr/entry", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      // Validate request body with Zod
      const requestSchema = z.object({
        ticketId: z.string().uuid("Valid ticket ID is required"),
        eventId: z.string().uuid("Valid event ID is required")
      });
      
      const validationResult = requestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.errors
        });
      }
      
      const { ticketId, eventId } = validationResult.data;
      
      // Check if user is admin or event organizer
      const user = await storage.getUser(req.session.userId);
      if (!user?.isAdmin) {
        const event = await storage.getEvent(eventId);
        if (!event || event.organizerId !== req.session.userId) {
          return res.status(403).json({
            message: "Not authorized to mark tickets for this event"
          });
        }
      }
      
      // Verify ticket belongs to the event
      const ticket = await storage.getTicket(ticketId);
      if (!ticket || ticket.eventId !== eventId) {
        return res.status(400).json({ 
          success: false, 
          message: "Ticket does not belong to this event" 
        });
      }
      
      const success = await storage.markTicketAsUsed(ticketId);
      
      if (success) {
        res.json({ 
          success: true, 
          message: "Ticket marked as used successfully" 
        });
      } else {
        res.status(400).json({ 
          success: false, 
          message: "Failed to mark ticket as used - ticket may already be used or invalid" 
        });
      }
    } catch (error) {
      console.error("Error marking ticket as used:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  // GET /api/events/:id/entry-stats - Get entry statistics for an event (organizers/admins only)
  app.get("/api/events/:id/entry-stats", async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Authentication required"
        });
      }
      
      const eventId = req.params.id;
      
      if (!eventId) {
        return res.status(400).json({ 
          message: "Event ID is required" 
        });
      }
      
      // Check if user is admin or event organizer
      const user = await storage.getUser(req.session.userId);
      if (!user?.isAdmin) {
        const event = await storage.getEvent(eventId);
        if (!event || event.organizerId !== req.session.userId) {
          return res.status(403).json({
            message: "Not authorized to view stats for this event"
          });
        }
      }
      
      const stats = await storage.getEventEntryStats(eventId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching entry stats:", error);
      res.status(500).json({ 
        message: "Internal server error" 
      });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
