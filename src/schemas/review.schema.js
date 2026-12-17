import { z } from "zod";

const rating = z
  .number({ message: "Please choose a star rating" })
  .int("Rating must be a whole number")
  .min(1, "Please choose a star rating")
  .max(5, "Rating cannot be more than 5");

const title = z.string().trim().max(80, "Title cannot exceed 80 characters");

const comment = z
  .string()
  .trim()
  .max(1000, "Review cannot exceed 1000 characters");

export const createReviewSchema = z.object({
  rating,
  title: title.optional().default(""),
  comment: comment.optional().default(""),
});

export const updateReviewSchema = z
  .object({
    rating: rating.optional(),
    title: title.optional(),
    comment: comment.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

// ?page=2&limit=10 on the public review list
export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

// Admin list: ?status=hidden&page=1
export const adminReviewListSchema = z.object({
  status: z.enum(["visible", "hidden"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const reviewStatusSchema = z.object({
  status: z.enum(["visible", "hidden"], { message: "Invalid review status" }),
});