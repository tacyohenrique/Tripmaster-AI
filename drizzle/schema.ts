import { index, integer, pgEnum, pgTable, text, timestamp, varchar, jsonb, serial } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const sessionStatus = pgEnum("session_status", ["pending", "processing", "completed", "error"]);

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = pgTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: serial("id").primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).unique(),
  username: varchar("username", { length: 64 }).unique(),
  password: varchar("password", { length: 255 }),
  /** Aumenta quando a senha muda, para encerrar as sessões abertas */
  sessionVersion: integer("sessionVersion").default(1).notNull(),
  resetToken: varchar("resetToken", { length: 255 }),
  resetTokenExpiry: timestamp("resetTokenExpiry", { withTimezone: true }),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: userRole("role").default("user").notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
  lastSignedIn: timestamp("lastSignedIn", { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Travel planning sessions table.
 * Stores all user sessions with their input, status, and final travel plan.
 */
export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 36 }).primaryKey(), // UUID
  userId: integer("userId").notNull().references(() => users.id),
  inputText: text("inputText").notNull(), // User's natural language input
  status: sessionStatus("status").default("pending").notNull(),
  currentAgent: varchar("currentAgent", { length: 64 }), // Name of agent currently executing
  context: jsonb("context"), // Accumulated context from previous agents (JSON)
  result: text("result"), // Final travel plan in markdown format
  errorMessage: text("errorMessage"), // Error message if status = error
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
  completedAt: timestamp("completedAt", { withTimezone: true }),
}, table => [
  index("sessions_user_created_idx").on(table.userId, table.createdAt),
]);

export type Session = typeof sessions.$inferSelect;
export type InsertSession = typeof sessions.$inferInsert;

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));
