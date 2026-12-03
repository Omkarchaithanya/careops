import { int, json, mysqlEnum, mysqlTable, text, timestamp, varchar, uniqueIndex, index } from "drizzle-orm/mysql-core";
import type { WorkItem } from "@shared/planning";
import type { ResearchAnswer } from "@shared/research";

/** Core OAuth-backed user table. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Tenant aggregate is the single durable source for nested operational state and revision. */
export const careopsTenantStates = mysqlTable("careops_tenant_states", {
  tenantId: varchar("tenantId", { length: 96 }).primaryKey(),
  revision: int("revision").notNull().default(0),
  state: json("state").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Append-only audit chain. The migration must not add update/delete paths for this table. */
export const careopsAuditEvents = mysqlTable("careops_audit_events", {
  id: varchar("id", { length: 96 }).primaryKey(),
  tenantId: varchar("tenantId", { length: 96 }).notNull(),
  sequence: int("sequence").notNull(),
  actor: varchar("actor", { length: 160 }).notNull(),
  action: varchar("action", { length: 96 }).notNull(),
  resourceId: varchar("resourceId", { length: 96 }),
  at: timestamp("at").notNull(),
  reason: text("reason").notNull(),
  previousHash: varchar("previousHash", { length: 64 }).notNull(),
  valueHash: varchar("valueHash", { length: 64 }).notNull(),
  eventHash: varchar("eventHash", { length: 64 }).notNull(),
  source: varchar("source", { length: 96 }).notNull(),
}, (table) => ({
  tenantSequenceUnique: uniqueIndex("careops_audit_tenant_sequence_unique").on(table.tenantId, table.sequence),
  tenantAtIndex: index("careops_audit_tenant_at_idx").on(table.tenantId, table.at),
}));

/** Explicit tenant grants. A null userId is an invitation until a verified OAuth user binds it. */
export const careopsMemberships = mysqlTable("careops_memberships", {
  id: varchar("id", { length: 96 }).primaryKey(),
  tenantId: varchar("tenantId", { length: 96 }).notNull(),
  userId: int("userId"),
  email: varchar("email", { length: 320 }).notNull(),
  role: mysqlEnum("role", ["platform_admin", "tenant_admin", "client_manager", "supervisor", "us_associate", "india_associate", "reviewer", "qa", "auditor"]).notNull(),
  skills: json("skills").notNull(),
  clientIds: json("clientIds").notNull(),
  status: mysqlEnum("status", ["invited", "active", "revoked"]).notNull().default("invited"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  tenantEmailUnique: uniqueIndex("careops_membership_tenant_email_unique").on(table.tenantId, table.email),
  userTenantIndex: index("careops_membership_user_tenant_idx").on(table.userId, table.tenantId),
}));

/** Durable jobs are retained for operational inspection; state.jobs remains the atomic workflow projection. */
export const careopsJobs = mysqlTable("careops_jobs", {
  id: varchar("id", { length: 96 }).primaryKey(),
  tenantId: varchar("tenantId", { length: 96 }).notNull(),
  itemId: varchar("itemId", { length: 96 }),
  type: varchar("type", { length: 96 }).notNull(),
  status: mysqlEnum("status", ["pending", "running", "completed", "dead-letter"]).notNull().default("pending"),
  attempts: int("attempts").notNull().default(0),
  dueAt: timestamp("dueAt").notNull(),
  lastError: text("lastError"),
  idempotencyKey: varchar("idempotencyKey", { length: 160 }).notNull(),
});

/** Public research request counts and short-lived concurrency leases; no questions or source bodies. */
export const researchBudgets = mysqlTable("careops_research_budgets", {
  bucketId: varchar("bucketId", { length: 96 }).primaryKey(),
  attempts: int("attempts").notNull().default(0),
  leases: json("leases").$type<Array<{ id: string; expiresAt: number }>>().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** One bounded planning aggregate per authenticated Manus user. */
export const planningWorkspaces = mysqlTable("planning_workspaces", {
  userId: int("userId").primaryKey(),
  revision: int("revision").notNull().default(0),
  items: json("items").$type<WorkItem[]>().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Verified research snapshots available for user-scoped planning attachments. */
export const researchReceipts = mysqlTable("research_receipts", {
  id: varchar("id", { length: 96 }).primaryKey(),
  userId: int("userId").notNull(),
  answer: json("answer").$type<ResearchAnswer>().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  userCreatedIndex: index("research_receipts_user_created_idx").on(table.userId, table.createdAt),
}));
