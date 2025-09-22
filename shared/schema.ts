import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, numeric, timestamp, integer, boolean, json, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table - keeping existing structure for compatibility
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").unique(),
  phone: text("phone"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  isAdmin: boolean("is_admin").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Events table for event management
export const events = pgTable("events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  venue: text("venue").notNull(),
  location: text("location").notNull(),
  date: timestamp("date").notNull(),
  time: text("time").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  totalTickets: integer("total_tickets").notNull(),
  availableTickets: integer("available_tickets").notNull(),
  imageUrl: text("image_url"),
  organizerId: varchar("organizer_id").references(() => users.id),
  coordinates: json("coordinates").$type<{ lat: number; lng: number }>(),
  weather: json("weather").$type<{ condition: string; temp: number }>(),
  transport: json("transport").$type<{ bodaBodaTime: string; walkingDistance: string; dalaDalaRoutes: string[] }>(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  categoryIdx: index("category_idx").on(table.category),
  dateIdx: index("date_idx").on(table.date),
  locationIdx: index("location_idx").on(table.location),
}));

// Tickets table for purchased tickets
export const tickets = pgTable("tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  eventId: varchar("event_id").notNull().references(() => events.id),
  orderId: varchar("order_id").notNull().references(() => orders.id),
  qrCode: text("qr_code").notNull().unique(),
  seatNumber: text("seat_number"),
  status: text("status").notNull().default("active"), // active, used, cancelled, refunded
  purchasePrice: numeric("purchase_price", { precision: 10, scale: 2 }).notNull(),
  purchasedAt: timestamp("purchased_at").defaultNow(),
  usedAt: timestamp("used_at"),
}, (table) => ({
  userIdx: index("user_tickets_idx").on(table.userId),
  eventIdx: index("event_tickets_idx").on(table.eventId),
  orderIdx: index("order_tickets_idx").on(table.orderId),
  seatEventUniqueIdx: index("seat_event_unique_idx").on(table.eventId, table.seatNumber),
}));

// Orders table for transaction management
export const orders = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  eventId: varchar("event_id").notNull().references(() => events.id),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
  ticketQuantity: integer("ticket_quantity").notNull(),
  status: text("status").notNull().default("pending"), // pending, completed, failed, cancelled, refunded
  paymentMethod: text("payment_method").default("mpesa"),
  paymentReference: text("payment_reference").unique(),
  paymentIntentId: text("payment_intent_id").unique(),
  mpesaReceiptNumber: text("mpesa_receipt_number").unique(),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userIdx: index("user_orders_idx").on(table.userId),
  statusIdx: index("order_status_idx").on(table.status),
  paymentRefIdx: index("payment_ref_idx").on(table.paymentReference),
  paymentIntentIdx: index("payment_intent_idx").on(table.paymentIntentId),
}));

// Payment transactions for M-Pesa integration
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull().references(() => orders.id),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("TZS"),
  paymentMethod: text("payment_method").notNull().default("mpesa"),
  phoneNumber: text("phone_number"),
  mpesaReceiptNumber: text("mpesa_receipt_number").unique(),
  transactionId: text("transaction_id").unique(),
  status: text("status").notNull().default("pending"), // pending, completed, failed
  webhookData: json("webhook_data"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
}, (table) => ({
  orderIdx: index("payment_order_idx").on(table.orderId),
  statusIdx: index("payment_status_idx").on(table.status),
  transactionIdx: index("transaction_idx").on(table.transactionId),
}));

// Receipts table for payment receipts
export const receipts = pgTable("receipts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull().references(() => orders.id),
  paymentIntentId: text("payment_intent_id"),
  chargeId: text("charge_id"),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("TZS"),
  paymentMethod: text("payment_method").notNull(),
  cardBrand: text("card_brand"), // visa, mastercard, etc.
  cardLast4: text("card_last4"), // last 4 digits
  receiptNumber: text("receipt_number").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  orderIdx: index("receipt_order_idx").on(table.orderId),
  paymentIntentIdx: index("receipt_payment_intent_idx").on(table.paymentIntentId),
  receiptNumberIdx: index("receipt_number_idx").on(table.receiptNumber),
}));

// Calculator configuration settings for admin management
export const calculatorSettings = pgTable("calculator_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vatPercentage: numeric("vat_percentage", { precision: 5, scale: 2 }).notNull().default("18.00"),
  commissionPercentage: numeric("commission_percentage", { precision: 5, scale: 2 }).notNull().default("4.90"),
  bookingFeeAmount: numeric("booking_fee_amount", { precision: 10, scale: 2 }).notNull().default("7.50"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  events: many(events),
  tickets: many(tickets),
  orders: many(orders),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  organizer: one(users, {
    fields: [events.organizerId],
    references: [users.id],
  }),
  tickets: many(tickets),
  orders: many(orders),
}));

export const ticketsRelations = relations(tickets, ({ one }) => ({
  user: one(users, {
    fields: [tickets.userId],
    references: [users.id],
  }),
  event: one(events, {
    fields: [tickets.eventId],
    references: [events.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  event: one(events, {
    fields: [orders.eventId],
    references: [events.id],
  }),
  tickets: many(tickets),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));

export const receiptsRelations = relations(receipts, ({ one }) => ({
  order: one(orders, {
    fields: [receipts.orderId],
    references: [orders.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
  phone: true,
  firstName: true,
  lastName: true,
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  availableTickets: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  date: z.coerce.date().refine(d => !isNaN(d.getTime()), { message: "Invalid date" }),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Time must be in HH:MM format"),
  price: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0;
  }, "Price must be a positive number"),
  totalTickets: z.number().int().positive("Total tickets must be a positive integer"),
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  purchasedAt: true,
  usedAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export const insertReceiptSchema = createInsertSchema(receipts).omit({
  id: true,
  createdAt: true,
});

export const insertCalculatorSettingsSchema = createInsertSchema(calculatorSettings).pick({
  vatPercentage: true,
  commissionPercentage: true,
  bookingFeeAmount: true,
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;

export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Ticket = typeof tickets.$inferSelect;

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

export type InsertReceipt = z.infer<typeof insertReceiptSchema>;
export type Receipt = typeof receipts.$inferSelect;

export type InsertCalculatorSettings = z.infer<typeof insertCalculatorSettingsSchema>;
export type CalculatorSettings = typeof calculatorSettings.$inferSelect;
