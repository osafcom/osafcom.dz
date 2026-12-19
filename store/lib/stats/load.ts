import "server-only";
import { cache } from "react";
import { db } from "../db";
import * as s from "../db/schema";

// The rows the statistics are computed from, each read once per page. A small company's whole
// history fits in memory; only the columns that are needed are read (never passwords or secrets).

export const loadDocuments = cache(() =>
  db
    .select({
      id: s.documents.id,
      kind: s.documents.kind,
      status: s.documents.status,
      number: s.documents.number,
      clientId: s.documents.clientId,
      orderId: s.documents.orderId,
      parentId: s.documents.parentId,
      totalCents: s.documents.totalCents,
      createdAt: s.documents.createdAt,
      updatedAt: s.documents.updatedAt,
      respondedAt: s.documents.respondedAt,
      validUntil: s.documents.validUntil,
      createdBy: s.documents.createdBy,
      data: s.documents.data,
    })
    .from(s.documents),
);
export const loadTransactions = cache(() => db.select().from(s.transactions));
export const loadOrders = cache(() => db.select().from(s.orders));
export const loadOrderItems = cache(() => db.select().from(s.orderItems));
export const loadOrderEvents = cache(() => db.select({ userId: s.orderEvents.userId, createdAt: s.orderEvents.createdAt }).from(s.orderEvents));
export const loadClients = cache(() => db.select().from(s.clients));
export const loadLeads = cache(() => db.select().from(s.leads));
export const loadProducts = cache(() => db.select().from(s.products));
export const loadCategories = cache(() => db.select().from(s.categories));
export const loadWarranties = cache(() => db.select().from(s.warranties));
export const loadClaims = cache(() => db.select().from(s.warrantyClaims));
export const loadProjects = cache(() => db.select().from(s.projects));
export const loadTasks = cache(() => db.select().from(s.tasks));
export const loadContent = cache(() => db.select().from(s.content));
export const loadPaymentRequests = cache(() => db.select().from(s.paymentRequests));
export const loadAttempts = cache(() => db.select().from(s.paymentAttempts));
export const loadMembers = cache(() => db.select({ id: s.users.id, name: s.users.name, active: s.users.active, role: s.users.role, lastLoginAt: s.users.lastLoginAt }).from(s.users));
