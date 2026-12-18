import { z } from "zod";

import { addressFields } from "./order.schema.js";

export const updateProfileSchema = z.object({
  // Same rule as registering
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(50, "Name cannot exceed 50 characters"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),

    newPassword: z
      .string()
      .min(8, "New password must contain at least 8 characters")
      .max(72, "New password is too long"),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });

// A saved address = the delivery address fields + a nickname + "make default"
const label = z.string().trim().max(30, "Label cannot exceed 30 characters");

export const addAddressSchema = z.object({
  ...addressFields,
  landmark: addressFields.landmark.optional().default(""),
  label: label.optional().default(""),
  isDefault: z.boolean().optional().default(false),
});

export const updateAddressSchema = z
  .object({
    ...addressFields,
    label,
    isDefault: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });