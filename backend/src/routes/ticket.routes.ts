
import { Router } from "express";
import {
  createTicket,
  getMyTickets,
  getTicketById,
  updateTicket,
  assignTicket,
  createTicketComment,
  getTicketComments,
} from "../controllers/ticket.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorize.middleware.js";
import { UserRole } from "../generated/prisma/client.js";

const router = Router();

// Create a new ticket - CUSTOMER only
router.post(
  "/",
  authenticateToken,
  authorizeRoles(UserRole.CUSTOMER),
  createTicket
);

// Get tickets based on the authenticated user's role
router.get(
  "/",
  authenticateToken,
  authorizeRoles(UserRole.CUSTOMER, UserRole.AGENT, UserRole.ADMIN),
  getMyTickets
);

// Get a specific ticket based on the authenticated user's role
router.get(
  "/:id",
  authenticateToken,
  authorizeRoles(UserRole.CUSTOMER, UserRole.AGENT, UserRole.ADMIN),
  getTicketById
);

// Update ticket status or priority - ADMIN and AGENT only
router.patch(
  "/:id",
  authenticateToken,
  authorizeRoles(UserRole.ADMIN, UserRole.AGENT),
  updateTicket
);

// Assign a ticket to an agent - ADMIN only
router.patch(
  "/:id/assign",
  authenticateToken,
  authorizeRoles(UserRole.ADMIN),
  assignTicket
);

// Add a comment to a ticket - CUSTOMER, ADMIN and AGENT
router.post(
  "/:id/comments",
  authenticateToken,
  authorizeRoles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.AGENT),
  createTicketComment
);

// Get comments for a ticket - CUSTOMER, ADMIN and AGENT
router.get(
  "/:id/comments",
  authenticateToken,
  authorizeRoles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.AGENT),
  getTicketComments
);

export default router;
