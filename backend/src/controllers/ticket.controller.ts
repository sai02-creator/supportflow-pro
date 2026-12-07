
import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { UserRole } from "../generated/prisma/client.js";
import {
  createTicketSchema,
  updateTicketSchema,
  assignTicketSchema,
  createCommentSchema,
} from "../utils/ticket.schemas.js";

// Create a new ticket
export const createTicket = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    const validation = createTicketSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const ticket = await prisma.ticket.create({
      data: {
        ...validation.data,
        customerName: user.name,
        customerEmail: user.email,
        createdById: userId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      data: { ticket },
    });
  } catch (error) {
    console.error("Create ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while creating the ticket",
    });
  }
};

// Get tickets based on the authenticated user's role
export const getMyTickets = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId || !userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    let where = {};

    if (userRole === UserRole.CUSTOMER) {
      where = { createdById: userId };
    } else if (userRole === UserRole.AGENT) {
      where = { assignedToId: userId };
    } else if (userRole !== UserRole.ADMIN) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access tickets",
      });
    }

    const tickets = await prisma.ticket.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Tickets retrieved successfully",
      count: tickets.length,
      data: { tickets },
    });
  } catch (error) {
    console.error("Get tickets error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while retrieving tickets",
    });
  }
};

// Get a specific ticket based on the authenticated user's role
export const getTicketById = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId || !userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID is required",
      });
    }

    if (
      userRole !== UserRole.CUSTOMER &&
      userRole !== UserRole.AGENT &&
      userRole !== UserRole.ADMIN
    ) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this ticket",
      });
    }

    const ticket = await prisma.ticket.findFirst({
      where: {
        id,
        ...(userRole === UserRole.CUSTOMER && { createdById: userId }),
        ...(userRole === UserRole.AGENT && { assignedToId: userId }),
      },
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ticket retrieved successfully",
      data: { ticket },
    });
  } catch (error) {
    console.error("Get ticket by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while retrieving the ticket",
    });
  }
};

// Update ticket status and/or priority
export const updateTicket = async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID is required",
      });
    }

    const validation = updateTicketSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const existingTicket = await prisma.ticket.findUnique({
      where: { id },
    });

    if (!existingTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    // Agents can only update tickets assigned to them
    if (
      req.user?.role === UserRole.AGENT &&
      existingTicket.assignedToId !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update tickets assigned to you",
      });
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id },
      data: validation.data,
    });

    return res.status(200).json({
      success: true,
      message: "Ticket updated successfully",
      data: { ticket: updatedTicket },
    });
  } catch (error) {
    console.error("Update ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while updating the ticket",
    });
  }
};

// Assign a ticket to an agent
export const assignTicket = async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID is required",
      });
    }

    const validation = assignTicketSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { assignedToId } = validation.data;

    const existingTicket = await prisma.ticket.findUnique({
      where: { id },
    });

    if (!existingTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const agent = await prisma.user.findUnique({
      where: { id: assignedToId },
    });

    if (!agent || agent.role !== UserRole.AGENT) {
      return res.status(404).json({
        success: false,
        message: "Agent not found",
      });
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id },
      data: {
        assignedToId,
      },
      include: {
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Ticket assigned successfully",
      data: { ticket: updatedTicket },
    });
  } catch (error) {
    console.error("Assign ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while assigning the ticket",
    });
  }
};

// Create a comment on a ticket
export const createTicketComment = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId || !userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID is required",
      });
    }

    const validation = createCommentSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { content, isInternal } = validation.data;

    const ticket = await prisma.ticket.findUnique({
      where: { id },
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const hasAccess =
      userRole === UserRole.ADMIN ||
      (userRole === UserRole.CUSTOMER && ticket.createdById === userId) ||
      (userRole === UserRole.AGENT && ticket.assignedToId === userId);

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to comment on this ticket",
      });
    }

    if (isInternal && userRole === UserRole.CUSTOMER) {
      return res.status(403).json({
        success: false,
        message: "Customers cannot create internal comments",
      });
    }

    const comment = await prisma.ticketComment.create({
      data: {
        content,
        isInternal,
        ticketId: id,
        authorId: userId,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Comment created successfully",
      data: { comment },
    });
  } catch (error) {
    console.error("Create ticket comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while creating the comment",
    });
  }
};

// Get comments for a ticket
export const getTicketComments = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId || !userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Ticket ID is required",
      });
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id },
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    const hasAccess =
      userRole === UserRole.ADMIN ||
      (userRole === UserRole.CUSTOMER && ticket.createdById === userId) ||
      (userRole === UserRole.AGENT && ticket.assignedToId === userId);

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this conversation",
      });
    }

    const comments = await prisma.ticketComment.findMany({
      where: {
        ticketId: id,
        ...(userRole === UserRole.CUSTOMER ? { isInternal: false } : {}),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Comments retrieved successfully",
      count: comments.length,
      data: { comments },
    });
  } catch (error) {
    console.error("Get ticket comments error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while retrieving comments",
    });
  }
};
