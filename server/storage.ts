import { type User, type InsertUser, type CalculatorSettings, type InsertCalculatorSettings } from "@shared/schema";
import { randomUUID } from "crypto";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Calculator settings methods
  getCalculatorSettings(): Promise<CalculatorSettings | undefined>;
  updateCalculatorSettings(settings: InsertCalculatorSettings): Promise<CalculatorSettings>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private calculatorSettings: CalculatorSettings | undefined;

  constructor() {
    this.users = new Map();
    // Initialize with default calculator settings
    this.calculatorSettings = {
      id: randomUUID(),
      vatPercentage: "18.00",
      commissionPercentage: "4.90",
      bookingFeeAmount: "7.50",
      updatedAt: new Date(),
    };
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getCalculatorSettings(): Promise<CalculatorSettings | undefined> {
    return this.calculatorSettings;
  }

  async updateCalculatorSettings(settings: InsertCalculatorSettings): Promise<CalculatorSettings> {
    if (!this.calculatorSettings) {
      // Create new settings if none exist
      this.calculatorSettings = {
        id: randomUUID(),
        vatPercentage: settings.vatPercentage || "18.00",
        commissionPercentage: settings.commissionPercentage || "4.90",
        bookingFeeAmount: settings.bookingFeeAmount || "7.50",
        updatedAt: new Date(),
      };
    } else {
      // Update existing settings
      this.calculatorSettings = {
        ...this.calculatorSettings,
        vatPercentage: settings.vatPercentage || this.calculatorSettings.vatPercentage,
        commissionPercentage: settings.commissionPercentage || this.calculatorSettings.commissionPercentage,
        bookingFeeAmount: settings.bookingFeeAmount || this.calculatorSettings.bookingFeeAmount,
        updatedAt: new Date(),
      };
    }
    return this.calculatorSettings;
  }
}

export const storage = new MemStorage();
