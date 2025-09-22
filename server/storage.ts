import { 
  type User, type InsertUser, 
  type Event, type InsertEvent,
  type Ticket, type InsertTicket,
  type Order, type InsertOrder,
  type Payment, type InsertPayment,
  type Receipt, type InsertReceipt,
  type CalculatorSettings, type InsertCalculatorSettings,
  users, events, tickets, orders, payments, receipts, calculatorSettings
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, asc, count, sum, sql, gte, lte } from "drizzle-orm";
import bcrypt from "bcrypt";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  updateUserProfile(userId: string, profileData: { firstName?: string; lastName?: string; email?: string; phone?: string; }): Promise<User | null>;
  updateUserPassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean>;
  
  // Event methods
  getEvents(): Promise<Event[]>;
  getAllEvents(): Promise<Event[]>;
  getEvent(id: string): Promise<Event | undefined>;
  getEventsByCategory(category: string): Promise<Event[]>;
  getEventsByOrganizer(organizerId: string): Promise<Event[]>;
  searchEvents(filters: {
    query?: string;
    category?: string;
    location?: string;
    minPrice?: number;
    maxPrice?: number;
    startDate?: Date;
    endDate?: Date;
    sortBy?: 'date' | 'price' | 'title' | 'popularity';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  }): Promise<{
    events: Event[];
    total: number;
    hasMore: boolean;
  }>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: string, event: Partial<InsertEvent>): Promise<Event | undefined>;
  deleteEvent(id: string): Promise<boolean>;
  
  // Ticket methods
  getTicket(id: string): Promise<Ticket | undefined>;
  getTicketsByUser(userId: string): Promise<Ticket[]>;
  getTicketsByEvent(eventId: string): Promise<Ticket[]>;
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  updateTicketStatus(id: string, status: string): Promise<Ticket | undefined>;
  
  // Order methods
  getOrder(id: string): Promise<Order | undefined>;
  getOrdersByUser(userId: string): Promise<Order[]>;
  getOrderByPaymentReference(paymentReference: string): Promise<Order | undefined>;
  getOrderByPaymentIntentId(paymentIntentId: string): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, orderUpdate: Partial<InsertOrder>): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: string, completedAt?: Date): Promise<Order | undefined>;
  updateOrderPaymentReference(id: string, paymentReference: string): Promise<Order | undefined>;
  updateOrderPaymentIntentId(id: string, paymentIntentId: string): Promise<Order | undefined>;
  
  // Payment methods
  getPayment(id: string): Promise<Payment | undefined>;
  getPaymentByTransaction(transactionId: string): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePaymentStatus(id: string, status: string, webhookData?: any): Promise<Payment | undefined>;
  updatePaymentByTransactionId(transactionId: string, paymentUpdate: Partial<InsertPayment>): Promise<Payment | undefined>;
  
  // Receipt methods
  getReceipt(id: string): Promise<Receipt | undefined>;
  getReceiptByOrder(orderId: string): Promise<Receipt | undefined>;
  createReceipt(receipt: InsertReceipt): Promise<Receipt>;

  // Ticket generation methods
  generateTicketsForOrder(orderId: string): Promise<Ticket[]>;

  // Calculator settings methods
  getCalculatorSettings(): Promise<CalculatorSettings | undefined>;
  updateCalculatorSettings(settings: InsertCalculatorSettings): Promise<CalculatorSettings>;
  
  // Analytics methods (admin only)
  getAnalyticsSummary(): Promise<{
    totalUsers: number;
    totalEvents: number;
    totalTicketsSold: number;
    totalRevenue: number;
    completedOrders: number;
    pendingOrders: number;
  }>;
  getRevenueOverTime(days: number): Promise<{
    date: string;
    revenue: number;
    ticketsSold: number;
    ordersCount: number;
  }[]>;
  getEventPerformance(): Promise<{
    eventId: string;
    eventTitle: string;
    ticketsSold: number;
    revenue: number;
    category: string;
  }[]>;
  getUserRegistrationTrends(days: number): Promise<{
    date: string;
    newUsers: number;
    cumulativeUsers: number;
  }[]>;
  getPaymentMethodBreakdown(): Promise<{
    method: string;
    count: number;
    revenue: number;
    percentage: number;
  }[]>;
  
  // Event organizer analytics methods
  getOrganizerEventsSummary(organizerId: string): Promise<{
    totalEvents: number;
    totalTicketsSold: number;
    totalRevenue: number;
    activeEvents: number;
    completedOrders: number;
    pendingOrders: number;
  }>;
  getOrganizerEventsPerformance(organizerId: string): Promise<{
    eventId: string;
    eventTitle: string;
    ticketsSold: number;
    revenue: number;
    totalTickets: number;
    salesPercentage: number;
    status: string;
  }[]>;
  getOrganizerRevenueOverTime(organizerId: string, days: number): Promise<{
    date: string;
    revenue: number;
    ticketsSold: number;
    ordersCount: number;
  }[]>;
  getOrganizerAttendeesList(organizerId: string, eventId?: string): Promise<{
    userId: string;
    userName: string;
    userEmail: string | null;
    eventId: string;
    eventTitle: string;
    ticketId: string;
    ticketStatus: string;
    purchaseDate: string;
    seatNumber?: string;
  }[]>;

  // Ticket methods
  getTicket(ticketId: string): Promise<Ticket | undefined>;
  
  // QR Code validation methods
  validateQRCode(qrCode: string): Promise<{
    valid: boolean;
    ticket?: {
      id: string;
      userId: string;
      userName: string;
      eventId: string;
      eventTitle: string;
      eventDate: string;
      eventVenue: string;
      seatNumber?: string;
      purchasePrice: number;
      status: string;
      purchasedAt: string;
      usedAt?: string;
    };
    error?: string;
  }>;
  
  markTicketAsUsed(ticketId: string): Promise<boolean>;
  
  getEventEntryStats(eventId: string): Promise<{
    totalTickets: number;
    usedTickets: number;
    activeTickets: number;
    entryPercentage: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, userUpdate: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set({ ...userUpdate, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  // Event methods
  async getEvents(): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.isActive, true)).orderBy(asc(events.date));
  }

  async getAllEvents(): Promise<Event[]> {
    return await db.select().from(events).orderBy(asc(events.date));
  }

  async getEvent(id: string): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getEventsByOrganizer(organizerId: string): Promise<Event[]> {
    return await db.select().from(events)
      .where(eq(events.organizerId, organizerId))
      .orderBy(asc(events.date));
  }

  async getEventsByCategory(category: string): Promise<Event[]> {
    return await db.select().from(events)
      .where(and(eq(events.category, category), eq(events.isActive, true)))
      .orderBy(asc(events.date));
  }

  async searchEvents(filters: {
    query?: string;
    category?: string;
    location?: string;
    minPrice?: number;
    maxPrice?: number;
    startDate?: Date;
    endDate?: Date;
    sortBy?: 'date' | 'price' | 'title' | 'popularity';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  }): Promise<{
    events: Event[];
    total: number;
    hasMore: boolean;
  }> {
    const {
      query,
      category,
      location,
      minPrice,
      maxPrice,
      startDate,
      endDate,
      sortBy = 'date',
      sortOrder = 'asc',
      limit = 20,
      offset = 0
    } = filters;

    // Build WHERE conditions
    const conditions = [eq(events.isActive, true)];

    // Text search across title, description, and location
    if (query && query.trim()) {
      const searchTerm = `%${query.toLowerCase()}%`;
      conditions.push(
        or(
          sql`LOWER(${events.title}) LIKE ${searchTerm}`,
          sql`LOWER(${events.description}) LIKE ${searchTerm}`,
          sql`LOWER(${events.location}) LIKE ${searchTerm}`,
          sql`LOWER(${events.venue}) LIKE ${searchTerm}`
        )!
      );
    }

    // Category filter
    if (category && category !== 'All') {
      conditions.push(eq(events.category, category));
    }

    // Location filter
    if (location && location.trim()) {
      const locationTerm = `%${location.toLowerCase()}%`;
      conditions.push(
        or(
          sql`LOWER(${events.location}) LIKE ${locationTerm}`,
          sql`LOWER(${events.venue}) LIKE ${locationTerm}`
        )!
      );
    }

    // Price range filters
    if (minPrice !== undefined) {
      conditions.push(sql`CAST(${events.price} AS DECIMAL) >= ${minPrice}`);
    }
    if (maxPrice !== undefined) {
      conditions.push(sql`CAST(${events.price} AS DECIMAL) <= ${maxPrice}`);
    }

    // Date range filters
    if (startDate) {
      conditions.push(sql`${events.date} >= ${startDate}`);
    }
    if (endDate) {
      conditions.push(sql`${events.date} <= ${endDate}`);
    }

    // Build ORDER BY clause
    let orderByClause;
    if (sortBy === 'price') {
      orderByClause = sortOrder === 'asc' 
        ? sql`CAST(${events.price} AS DECIMAL) ASC`
        : sql`CAST(${events.price} AS DECIMAL) DESC`;
    } else if (sortBy === 'title') {
      orderByClause = sortOrder === 'asc' 
        ? asc(events.title)
        : desc(events.title);
    } else if (sortBy === 'popularity') {
      // Sort by tickets sold (total tickets - available tickets)
      orderByClause = sortOrder === 'asc'
        ? sql`(${events.totalTickets} - ${events.availableTickets}) ASC`
        : sql`(${events.totalTickets} - ${events.availableTickets}) DESC`;
    } else { // sortBy === 'date'
      orderByClause = sortOrder === 'asc' 
        ? asc(events.date)
        : desc(events.date);
    }

    // Get total count for pagination
    const totalResult = await db
      .select({ count: sql`COUNT(*)` })
      .from(events)
      .where(and(...conditions));
    
    const total = Number(totalResult[0]?.count) || 0;

    // Get paginated results
    const eventResults = await db
      .select()
      .from(events)
      .where(and(...conditions))
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset);

    const hasMore = offset + eventResults.length < total;

    return {
      events: eventResults,
      total,
      hasMore
    };
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const eventData: any = {
      ...insertEvent,
      availableTickets: insertEvent.totalTickets,
    };
    const [event] = await db.insert(events).values(eventData).returning();
    return event;
  }

  async updateEvent(id: string, eventUpdate: Partial<InsertEvent>): Promise<Event | undefined> {
    const updateData: any = { ...eventUpdate, updatedAt: new Date() };
    const [event] = await db.update(events)
      .set(updateData)
      .where(eq(events.id, id))
      .returning();
    return event || undefined;
  }

  async deleteEvent(id: string): Promise<boolean> {
    const [event] = await db.update(events)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(events.id, id))
      .returning();
    return !!event;
  }

  // Ticket methods
  async getTicket(id: string): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id));
    return ticket || undefined;
  }

  async getTicketsByUser(userId: string): Promise<Ticket[]> {
    return await db.select().from(tickets)
      .where(eq(tickets.userId, userId))
      .orderBy(desc(tickets.purchasedAt));
  }

  async getTicketsByEvent(eventId: string): Promise<Ticket[]> {
    return await db.select().from(tickets)
      .where(eq(tickets.eventId, eventId))
      .orderBy(desc(tickets.purchasedAt));
  }

  async createTicket(insertTicket: InsertTicket): Promise<Ticket> {
    const [ticket] = await db.insert(tickets).values(insertTicket).returning();
    return ticket;
  }

  async updateTicketStatus(id: string, status: string): Promise<Ticket | undefined> {
    const updateData: any = { status };
    if (status === 'used') {
      updateData.usedAt = new Date();
    }
    
    const [ticket] = await db.update(tickets)
      .set(updateData)
      .where(eq(tickets.id, id))
      .returning();
    return ticket || undefined;
  }

  // Order methods
  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order || undefined;
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    return await db.select().from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
  }

  async getOrderByPaymentReference(paymentReference: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.paymentReference, paymentReference));
    return order || undefined;
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const [order] = await db.insert(orders).values(insertOrder).returning();
    return order;
  }

  async updateOrder(id: string, orderUpdate: Partial<InsertOrder>): Promise<Order | undefined> {
    const updateData: any = { ...orderUpdate, updatedAt: new Date() };
    const [order] = await db.update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return order || undefined;
  }

  async updateOrderStatus(id: string, status: string): Promise<Order | undefined> {
    const updateData: any = { status };
    if (status === 'completed') {
      updateData.completedAt = new Date();
    }
    
    const [order] = await db.update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return order || undefined;
  }

  async getOrderByPaymentIntent(paymentIntentId: string): Promise<Order | undefined> {
    const [order] = await db.select()
      .from(orders)
      .where(eq(orders.paymentIntentId, paymentIntentId))
      .limit(1);
    return order || undefined;
  }

  // Payment methods
  async getPayment(id: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment || undefined;
  }

  async getPaymentByTransaction(transactionId: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.transactionId, transactionId));
    return payment || undefined;
  }

  async createPayment(insertPayment: InsertPayment): Promise<Payment> {
    const [payment] = await db.insert(payments).values(insertPayment).returning();
    return payment;
  }

  async updatePaymentStatus(id: string, status: string, webhookData?: any): Promise<Payment | undefined> {
    const updateData: any = { status };
    if (status === 'completed') {
      updateData.completedAt = new Date();
    }
    if (webhookData) {
      updateData.webhookData = webhookData;
    }
    
    const [payment] = await db.update(payments)
      .set(updateData)
      .where(eq(payments.id, id))
      .returning();
    return payment || undefined;
  }

  async updatePaymentByTransactionId(transactionId: string, paymentUpdate: Partial<InsertPayment>): Promise<Payment | undefined> {
    const updateData: any = { ...paymentUpdate };
    const [payment] = await db.update(payments)
      .set(updateData)
      .where(eq(payments.transactionId, transactionId))
      .returning();
    return payment || undefined;
  }

  // QR Code validation helper method

  // QR Code validation methods
  async validateQRCode(qrCode: string): Promise<{
    valid: boolean;
    ticket?: {
      id: string;
      userId: string;
      userName: string;
      eventId: string;
      eventTitle: string;
      eventDate: string;
      eventVenue: string;
      seatNumber?: string;
      purchasePrice: number;
      status: string;
      purchasedAt: string;
      usedAt?: string;
    };
    error?: string;
  }> {
    try {
      // First, find the ticket by QR code
      const result = await db
        .select({
          ticketId: tickets.id,
          userId: tickets.userId,
          userName: users.username,
          eventId: tickets.eventId,
          eventTitle: events.title,
          eventDate: events.date,
          eventVenue: events.venue,
          seatNumber: tickets.seatNumber,
          purchasePrice: tickets.purchasePrice,
          status: tickets.status,
          purchasedAt: tickets.purchasedAt,
          usedAt: tickets.usedAt,
        })
        .from(tickets)
        .innerJoin(users, eq(tickets.userId, users.id))
        .innerJoin(events, eq(tickets.eventId, events.id))
        .where(eq(tickets.qrCode, qrCode))
        .limit(1);

      if (result.length === 0) {
        return {
          valid: false,
          error: "Invalid QR code - ticket not found"
        };
      }

      const ticket = result[0];

      // Check if ticket is already used
      if (ticket.status === 'used') {
        return {
          valid: false,
          ticket: {
            id: ticket.ticketId,
            userId: ticket.userId,
            userName: ticket.userName,
            eventId: ticket.eventId,
            eventTitle: ticket.eventTitle,
            eventDate: ticket.eventDate.toISOString(),
            eventVenue: ticket.eventVenue,
            seatNumber: ticket.seatNumber || undefined,
            purchasePrice: parseFloat(ticket.purchasePrice),
            status: ticket.status,
            purchasedAt: ticket.purchasedAt?.toISOString() || new Date().toISOString(),
            usedAt: ticket.usedAt?.toISOString(),
          },
          error: "Ticket already used"
        };
      }

      // Check if ticket is cancelled or refunded
      if (ticket.status === 'cancelled' || ticket.status === 'refunded') {
        return {
          valid: false,
          ticket: {
            id: ticket.ticketId,
            userId: ticket.userId,
            userName: ticket.userName,
            eventId: ticket.eventId,
            eventTitle: ticket.eventTitle,
            eventDate: ticket.eventDate.toISOString(),
            eventVenue: ticket.eventVenue,
            seatNumber: ticket.seatNumber || undefined,
            purchasePrice: parseFloat(ticket.purchasePrice),
            status: ticket.status,
            purchasedAt: ticket.purchasedAt?.toISOString() || new Date().toISOString(),
            usedAt: ticket.usedAt?.toISOString(),
          },
          error: `Ticket is ${ticket.status}`
        };
      }

      // Valid ticket
      return {
        valid: true,
        ticket: {
          id: ticket.ticketId,
          userId: ticket.userId,
          userName: ticket.userName,
          eventId: ticket.eventId,
          eventTitle: ticket.eventTitle,
          eventDate: ticket.eventDate.toISOString(),
          eventVenue: ticket.eventVenue,
          seatNumber: ticket.seatNumber || undefined,
          purchasePrice: parseFloat(ticket.purchasePrice),
          status: ticket.status,
          purchasedAt: ticket.purchasedAt?.toISOString() || new Date().toISOString(),
          usedAt: ticket.usedAt?.toISOString(),
        }
      };
    } catch (error) {
      console.error('Error validating QR code:', error);
      return {
        valid: false,
        error: "Internal server error"
      };
    }
  }

  async markTicketAsUsed(ticketId: string): Promise<boolean> {
    try {
      const result = await db
        .update(tickets)
        .set({ 
          status: 'used',
          usedAt: new Date()
        })
        .where(and(
          eq(tickets.id, ticketId),
          eq(tickets.status, 'active')
        ))
        .returning({ id: tickets.id });

      return result.length > 0;
    } catch (error) {
      console.error('Error marking ticket as used:', error);
      return false;
    }
  }

  async getEventEntryStats(eventId: string): Promise<{
    totalTickets: number;
    usedTickets: number;
    activeTickets: number;
    entryPercentage: number;
  }> {
    try {
      const stats = await db
        .select({
          totalTickets: sql<number>`count(*)`,
          usedTickets: sql<number>`count(case when ${tickets.status} = 'used' then 1 end)`,
          activeTickets: sql<number>`count(case when ${tickets.status} = 'active' then 1 end)`,
        })
        .from(tickets)
        .where(eq(tickets.eventId, eventId));

      if (stats.length === 0) {
        return {
          totalTickets: 0,
          usedTickets: 0,
          activeTickets: 0,
          entryPercentage: 0
        };
      }

      const stat = stats[0];
      const entryPercentage = stat.totalTickets > 0 
        ? (stat.usedTickets / stat.totalTickets) * 100 
        : 0;

      return {
        totalTickets: stat.totalTickets,
        usedTickets: stat.usedTickets,
        activeTickets: stat.activeTickets,
        entryPercentage: parseFloat(entryPercentage.toFixed(2))
      };
    } catch (error) {
      console.error('Error getting event entry stats:', error);
      return {
        totalTickets: 0,
        usedTickets: 0,
        activeTickets: 0,
        entryPercentage: 0
      };
    }
  }

  // Calculator settings methods
  async getCalculatorSettings(): Promise<CalculatorSettings | undefined> {
    const [settings] = await db.select().from(calculatorSettings).limit(1);
    return settings || undefined;
  }

  async updateCalculatorSettings(insertSettings: InsertCalculatorSettings): Promise<CalculatorSettings> {
    const existing = await this.getCalculatorSettings();
    
    if (!existing) {
      const [settings] = await db.insert(calculatorSettings).values(insertSettings).returning();
      return settings;
    } else {
      const [settings] = await db.update(calculatorSettings)
        .set({ ...insertSettings, updatedAt: new Date() })
        .where(eq(calculatorSettings.id, existing.id))
        .returning();
      return settings;
    }
  }

  // Analytics methods (admin only)
  async getAnalyticsSummary(): Promise<{
    totalUsers: number;
    totalEvents: number;
    totalTicketsSold: number;
    totalRevenue: number;
    completedOrders: number;
    pendingOrders: number;
  }> {
    // Get total users
    const [userCount] = await db.select({ count: count() }).from(users);
    
    // Get total events
    const [eventCount] = await db.select({ count: count() }).from(events);
    
    // Get total tickets sold (completed orders only)
    const [ticketCount] = await db.select({ 
      count: sql<number>`COALESCE(SUM(${orders.ticketQuantity}), 0)` 
    })
      .from(orders)
      .where(eq(orders.status, 'completed'));
    
    // Get total revenue (completed orders only)
    const [revenueResult] = await db.select({ 
      total: sql<number>`COALESCE(SUM(CAST(${orders.totalAmount} AS DOUBLE PRECISION)), 0)` 
    })
    .from(orders)
    .where(eq(orders.status, 'completed'));
    
    // Get completed orders count
    const [completedCount] = await db.select({ count: count() })
      .from(orders)
      .where(eq(orders.status, 'completed'));
    
    // Get pending orders count
    const [pendingCount] = await db.select({ count: count() })
      .from(orders)
      .where(eq(orders.status, 'pending'));
    
    return {
      totalUsers: userCount.count,
      totalEvents: eventCount.count,
      totalTicketsSold: ticketCount.count,
      totalRevenue: revenueResult.total || 0,
      completedOrders: completedCount.count,
      pendingOrders: pendingCount.count,
    };
  }

  async getRevenueOverTime(days: number): Promise<{
    date: string;
    revenue: number;
    ticketsSold: number;
    ordersCount: number;
  }[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const results = await db.select({
      date: sql<string>`DATE(${orders.completedAt})`,
      revenue: sql<number>`COALESCE(SUM(CAST(${orders.totalAmount} AS DOUBLE PRECISION)), 0)`,
      ticketsSold: sql<number>`COALESCE(SUM(${orders.ticketQuantity}), 0)`,
      ordersCount: count(),
    })
    .from(orders)
    .where(
      and(
        eq(orders.status, 'completed'),
        gte(orders.completedAt, startDate)
      )
    )
    .groupBy(sql`DATE(${orders.completedAt})`)
    .orderBy(sql`DATE(${orders.completedAt})`);
    
    return results.map(row => ({
      date: row.date,
      revenue: row.revenue,
      ticketsSold: row.ticketsSold,
      ordersCount: row.ordersCount,
    }));
  }

  async getEventPerformance(): Promise<{
    eventId: string;
    eventTitle: string;
    ticketsSold: number;
    revenue: number;
    category: string;
  }[]> {
    const results = await db.select({
      eventId: events.id,
      eventTitle: events.title,
      ticketsSold: sql<number>`COALESCE(SUM(${orders.ticketQuantity}), 0)`,
      revenue: sql<number>`COALESCE(SUM(CAST(${orders.totalAmount} AS DOUBLE PRECISION)), 0)`,
      category: events.category,
    })
    .from(events)
    .leftJoin(orders, and(
      eq(orders.eventId, events.id),
      eq(orders.status, 'completed')
    ))
    .groupBy(events.id, events.title, events.category)
    .orderBy(desc(sql`COALESCE(SUM(${orders.totalAmount}), 0)`));
    
    return results.map(row => ({
      eventId: row.eventId,
      eventTitle: row.eventTitle,
      ticketsSold: row.ticketsSold,
      revenue: row.revenue,
      category: row.category,
    }));
  }

  async getUserRegistrationTrends(days: number): Promise<{
    date: string;
    newUsers: number;
    cumulativeUsers: number;
  }[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const results = await db.select({
      date: sql<string>`DATE(${users.createdAt})`,
      newUsers: count(),
    })
    .from(users)
    .where(gte(users.createdAt, startDate))
    .groupBy(sql`DATE(${users.createdAt})`)
    .orderBy(sql`DATE(${users.createdAt})`);
    
    // Calculate cumulative users
    let cumulative = 0;
    return results.map(row => {
      cumulative += row.newUsers;
      return {
        date: row.date,
        newUsers: row.newUsers,
        cumulativeUsers: cumulative,
      };
    });
  }

  async getPaymentMethodBreakdown(): Promise<{
    method: string;
    count: number;
    revenue: number;
    percentage: number;
  }[]> {
    const results = await db.select({
      method: payments.paymentMethod,
      count: count(),
      revenue: sql<number>`COALESCE(SUM(CAST(${payments.amount} AS DOUBLE PRECISION)), 0)`,
    })
    .from(payments)
    .where(eq(payments.status, 'completed'))
    .groupBy(payments.paymentMethod);
    
    // Calculate total revenue for percentage calculation
    const totalRevenue = results.reduce((total, row) => total + row.revenue, 0);
    
    return results.map(row => ({
      method: row.method,
      count: row.count,
      revenue: row.revenue,
      percentage: totalRevenue > 0 ? (row.revenue / totalRevenue) * 100 : 0,
    }));
  }

  // Event organizer analytics methods implementation
  async getOrganizerEventsSummary(organizerId: string): Promise<{
    totalEvents: number;
    totalTicketsSold: number;
    totalRevenue: number;
    activeEvents: number;
    completedOrders: number;
    pendingOrders: number;
  }> {
    // Get organizer's events count
    const eventsCount = await db.select({ count: count() })
      .from(events)
      .where(eq(events.organizerId, organizerId));
    
    // Get active events count
    const activeEventsCount = await db.select({ count: count() })
      .from(events)
      .where(and(eq(events.organizerId, organizerId), eq(events.isActive, true)));
    
    // Get tickets sold and revenue from organizer's events
    const ticketsAndRevenue = await db.select({
      ticketsSold: sql<number>`COALESCE(COUNT(${tickets.id}), 0)`,
      revenue: sql<number>`COALESCE(SUM(CAST(${tickets.purchasePrice} AS DOUBLE PRECISION)), 0)`,
    })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .where(and(
      eq(events.organizerId, organizerId),
      eq(tickets.status, 'active')
    ));
    
    // Get order counts for organizer's events
    const completedOrdersCount = await db.select({ count: count() })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .where(and(
        eq(events.organizerId, organizerId),
        eq(orders.status, 'completed')
      ));
    
    const pendingOrdersCount = await db.select({ count: count() })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .where(and(
        eq(events.organizerId, organizerId),
        eq(orders.status, 'pending')
      ));
    
    return {
      totalEvents: eventsCount[0]?.count || 0,
      totalTicketsSold: ticketsAndRevenue[0]?.ticketsSold || 0,
      totalRevenue: ticketsAndRevenue[0]?.revenue || 0,
      activeEvents: activeEventsCount[0]?.count || 0,
      completedOrders: completedOrdersCount[0]?.count || 0,
      pendingOrders: pendingOrdersCount[0]?.count || 0,
    };
  }

  async getOrganizerEventsPerformance(organizerId: string): Promise<{
    eventId: string;
    eventTitle: string;
    ticketsSold: number;
    revenue: number;
    totalTickets: number;
    salesPercentage: number;
    status: string;
  }[]> {
    const results = await db.select({
      eventId: events.id,
      eventTitle: events.title,
      totalTickets: events.totalTickets,
      isActive: events.isActive,
      eventDate: events.date,
      ticketsSold: sql<number>`COALESCE(COUNT(${tickets.id}), 0)`,
      revenue: sql<number>`COALESCE(SUM(CAST(${tickets.purchasePrice} AS DOUBLE PRECISION)), 0)`,
    })
    .from(events)
    .leftJoin(tickets, and(
      eq(tickets.eventId, events.id),
      eq(tickets.status, 'active')
    ))
    .where(eq(events.organizerId, organizerId))
    .groupBy(events.id, events.title, events.totalTickets, events.isActive, events.date)
    .orderBy(desc(events.date));
    
    const now = new Date();
    
    return results.map(row => {
      const salesPercentage = row.totalTickets > 0 ? (row.ticketsSold / row.totalTickets) * 100 : 0;
      const eventDate = new Date(row.eventDate);
      let status = 'upcoming';
      
      if (!row.isActive) {
        status = 'inactive';
      } else if (eventDate < now) {
        status = 'completed';
      } else if (salesPercentage === 100) {
        status = 'sold_out';
      }
      
      return {
        eventId: row.eventId,
        eventTitle: row.eventTitle,
        ticketsSold: row.ticketsSold,
        revenue: row.revenue,
        totalTickets: row.totalTickets,
        salesPercentage,
        status,
      };
    });
  }

  async getOrganizerRevenueOverTime(organizerId: string, days: number): Promise<{
    date: string;
    revenue: number;
    ticketsSold: number;
    ordersCount: number;
  }[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const results = await db.select({
      date: sql<string>`DATE(${tickets.purchasedAt})`,
      revenue: sql<number>`COALESCE(SUM(CAST(${tickets.purchasePrice} AS DOUBLE PRECISION)), 0)`,
      ticketsSold: count(tickets.id),
      ordersCount: sql<number>`COUNT(DISTINCT ${tickets.orderId})`,
    })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .where(and(
      eq(events.organizerId, organizerId),
      eq(tickets.status, 'active'),
      gte(tickets.purchasedAt, startDate)
    ))
    .groupBy(sql`DATE(${tickets.purchasedAt})`)
    .orderBy(sql`DATE(${tickets.purchasedAt})`);
    
    return results;
  }

  async getOrganizerAttendeesList(organizerId: string, eventId?: string): Promise<{
    userId: string;
    userName: string;
    userEmail: string;
    eventId: string;
    eventTitle: string;
    ticketId: string;
    ticketStatus: string;
    purchaseDate: string;
    seatNumber?: string;
  }[]> {
    const whereConditions = [
      eq(events.organizerId, organizerId),
      eq(tickets.status, 'active')
    ];
    
    if (eventId) {
      whereConditions.push(eq(events.id, eventId));
    }
    
    const results = await db.select({
      userId: users.id,
      userName: sql<string>`COALESCE(${users.firstName} || ' ' || ${users.lastName}, ${users.username})`,
      userEmail: sql<string>`COALESCE(${users.email}, '')`,
      eventId: events.id,
      eventTitle: events.title,
      ticketId: tickets.id,
      ticketStatus: tickets.status,
      purchaseDate: sql<string>`DATE(${tickets.purchasedAt})`,
      seatNumber: tickets.seatNumber,
    })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(and(...whereConditions))
    .orderBy(desc(tickets.purchasedAt));
    
    return results;
  }

  async updateUserProfile(userId: string, profileData: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  }): Promise<User | null> {
    try {
      // Build update object with only defined values
      const updateData: any = { updatedAt: new Date() };
      if (profileData.firstName !== undefined) updateData.firstName = profileData.firstName;
      if (profileData.lastName !== undefined) updateData.lastName = profileData.lastName;
      if (profileData.email !== undefined) updateData.email = profileData.email;
      if (profileData.phone !== undefined) updateData.phone = profileData.phone;

      const result = await db
        .update(users)
        .set(updateData)
        .where(eq(users.id, userId))
        .returning();

      return result[0] || null;
    } catch (error) {
      console.error('Error updating user profile:', error);
      throw error;
    }
  }

  async updateUserPassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean> {
    try {
      // First, verify the current password
      const user = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (user.length === 0) {
        return false;
      }

      const isValidPassword = await bcrypt.compare(currentPassword, user[0].password);
      if (!isValidPassword) {
        return false;
      }

      // Hash the new password
      const hashedNewPassword = await bcrypt.hash(newPassword, 10);

      // Update the password
      const result = await db
        .update(users)
        .set({
          password: hashedNewPassword,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning({ id: users.id });

      return result.length > 0;
    } catch (error) {
      console.error('Error updating user password:', error);
      throw error;
    }
  }
}

export const storage = new DatabaseStorage();
