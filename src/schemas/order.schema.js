import { z } from "zod";

const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),

  // Nepali mobile number: 10 digits starting with 96, 97 or 98
  phone: z
    .string()
    .trim()
    .regex(/^9[6-8]\d{8}$/, "Enter a valid 10-digit mobile number"),

  province: z.string().trim().min(1, "Province is required"),

  district: z.string().trim().min(1, "District is required"),

  municipality: z.string().trim().min(1, "Municipality is required"),

  // Ward number 1 to 35
  ward: z
    .string()
    .trim()
    .regex(/^([1-9]|[12]\d|3[0-5])$/, "Ward must be a number from 1 to 35"),

  street: z.string().trim().min(1, "Street address is required").max(200),

  landmark: z.string().trim().max(200).optional().default(""),
});

export const createOrderSchema = z.object({
  shippingAddress: shippingAddressSchema,

  paymentMethod: z.enum(["khalti", "cod"], {
    message: "Payment method must be khalti or cod",
  }),
});

// Khalti sends the customer back with a "pidx". We verify it.
export const verifyKhaltiSchema = z.object({
  pidx: z.string().trim().min(1, "Payment ID is required").max(100),
});
