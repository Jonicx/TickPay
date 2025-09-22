import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCalculatorSettingsSchema, insertUserSchema, type User } from "@shared/schema";
import { z } from "zod";
import bcrypt from "bcrypt";
import { randomBytes } from "crypto";

// Extend Request to include session
interface AuthenticatedRequest extends Request {
  session: any & {
    userId?: string;
    user?: User;
    destroy: (callback: (err?: any) => void) => void;
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes
  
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
      
      // Create user
      const user = await storage.createUser({
        ...validatedData,
        password: hashedPassword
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
  app.put("/api/calculator-settings", async (req, res) => {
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

  const httpServer = createServer(app);

  return httpServer;
}
