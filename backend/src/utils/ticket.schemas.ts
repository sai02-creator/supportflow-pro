
import { z } from "zod";

// Validation for creating a ticket
export const createTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Ticket title must contain at least 5 characters")
    .max(150, "Ticket title cannot exceed 150 characters"),

  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters")
    .max(5000, "Description cannot exceed 5000 characters"),

  priority: z
    .enum(["LOW", "MEDIUM", "HIGH", "URGENT"])
    .default("MEDIUM"),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;

// Validation for updating ticket status and priority
export const updateTicketSchema = z
  .object({
    status: z
      .enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"])
      .optional(),

    priority: z
      .enum(["LOW", "MEDIUM", "HIGH", "URGENT"])
      .optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.priority !== undefined,
    {
      message: "At least one field (status or priority) must be provided",
    }
  );

export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
// Validation for assigning a ticket to an agent
export const assignTicketSchema = z.object({
  assignedToId: z.string().min(1, "Agent ID is required"),
});

export type AssignTicketInput = z.infer<typeof assignTicketSchema>;
// Validation for creating a ticket comment
export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(5000, "Comment cannot exceed 5000 characters"),

  isInternal: z.boolean().optional().default(false),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
