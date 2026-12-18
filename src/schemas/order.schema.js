import { z } from "zod";

// The rules for a delivery address. Shared by checkout (here) and by the
// account centre's saved addresses (account.schema.js), so both always agree.
export const addressFields = {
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

  landmark: z.string().trim().max(200),
};

const shippingAddressSchema = z.object({
  ...addressFields,
  landmark: addressFields.landmark.optional().default(""),
});

export const createOrderSchema = z.object({
  shippingAddress: shippingAddressSchema,

  paymentMethod: z.enum(["khalti", "paybridge", "cod"], {
    message: "Payment method must be khalti, paybridge or cod",
  }),
});

// Khalti sends the customer back with a "pidx". We verify it.
export const verifyKhaltiSchema = z.object({
  pidx: z.string().trim().min(1, "Payment ID is required").max(100),
});

// PayBridgeNP sends the customer back with a "session_id". We verify it.
export const verifyPaybridgeSchema = z.object({
  sessionId: z.string().trim().min(1, "Session ID is required").max(100),
});

// ---------- Admin ----------

// Filters for the admin orders list (all come from the URL, so they are text)
export const adminOrderListSchema = z.object({
  status: z
    .enum(["pending", "processing", "shipped", "delivered", "cancelled"])
    .optional(),

  // "true" = only cancelled Khalti orders that were paid and need a refund
  needsRefund: z.enum(["true"]).optional(),

  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// The next status an admin wants to move an order to
export const updateOrderStatusSchema = z.object({
  status: z.enum(["processing", "shipped", "delivered", "cancelled"], {
    message: "Invalid order status",
  }),
});