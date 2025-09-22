import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCalculatorSettingsSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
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
