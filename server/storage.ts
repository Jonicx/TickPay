import { 
  type User, type InsertUser, 
  type Event, type InsertEvent,
  type Ticket, type InsertTicket,
  type Order, type InsertOrder,
  type Payment, type InsertPayment,
  type CalculatorSettings, type InsertCalculatorSettings,
  users, events, tickets, orders, payments, calculatorSettings
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, count, sum, sql, gte, lte } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  
  // Event methods
  getEvents(): Promise<Event[]>;
  getEvent(id: string): Promise<Event | undefined>;
  getEventsByCategory(category: string): Promise<Event[]>;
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
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, orderUpdate: Partial<InsertOrder>): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: string): Promise<Order | undefined>;
  
  // Payment methods
  getPayment(id: string): Promise<Payment | undefined>;
  getPaymentByTransaction(transactionId: string): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePaymentStatus(id: string, status: string, webhookData?: any): Promise<Payment | undefined>;
  updatePaymentByTransactionId(transactionId: string, paymentUpdate: Partial<InsertPayment>): Promise<Payment | undefined>;
  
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

  async getEvent(id: string): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getEventsByCategory(category: string): Promise<Event[]> {
    return await db.select().from(events)
      .where(and(eq(events.category, category), eq(events.isActive, true)))
      .orderBy(asc(events.date));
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
      method: payments.method,
      count: count(),
      revenue: sql<number>`COALESCE(SUM(CAST(${payments.amount} AS DOUBLE PRECISION)), 0)`,
    })
    .from(payments)
    .where(eq(payments.status, 'completed'))
    .groupBy(payments.method);
    
    // Calculate total revenue for percentage calculation
    const totalRevenue = results.reduce((total, row) => total + row.revenue, 0);
    
    return results.map(row => ({
      method: row.method,
      count: row.count,
      revenue: row.revenue,
      percentage: totalRevenue > 0 ? (row.revenue / totalRevenue) * 100 : 0,
    }));
  }
}

export const storage = new DatabaseStorage();
