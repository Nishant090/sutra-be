import mongoose from "mongoose";

// Product details saved at the time of purchase.
// We copy name/price/image so the order stays correct even if the
// product is edited or deleted later.
const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    imageUrl: {
      type: String,
      default: "",
    },

    variantSku: {
      type: String,
      required: true,
    },

    // e.g. { size: "M", color: "Black" }
    attributes: {
      type: Map,
      of: String,
      default: {},
    },

    // Price of ONE item at purchase time (NPR)
    price: {
      type: Number,
      required: true,
      min: 0,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be an integer",
      },
    },

    // price * quantity
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// Delivery address saved with the order (a snapshot, not a reference)
const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    province: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    municipality: { type: String, required: true, trim: true },
    ward: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

// Payment information.
// Payment status is kept SEPARATE from order status, because a COD order
// can be shipped while its payment is still "pending".
const paymentSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ["khalti", "paybridge", "cod"],
      required: true,
    },

    // pending   -> not paid yet (all new orders; COD stays here until delivery)
    // initiated -> Khalti payment started, waiting for the customer to pay
    // paid      -> money received (Khalti verified, or COD collected)
    // failed    -> Khalti payment failed / cancelled / expired
    // refunded  -> money was paid, then given back to the customer
    status: {
      type: String,
      enum: ["pending", "initiated", "paid", "failed", "refunded"],
      default: "pending",
    },

    // Khalti only
    pidx: {
      type: String,
      default: null,
    },

    // PayBridgeNP only: the checkout session we created for this order
    sessionId: {
      type: String,
      default: null,
    },

    // PayBridgeNP only: which wallet the customer used (esewa, khalti, fonepay)
    provider: {
      type: String,
      default: null,
    },

    transactionId: {
      type: String,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    refundedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

// Main order schema
const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one item.",
      },
    },

    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    shippingFee: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    // subtotal + shippingFee
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      enum: ["NPR"],
      default: "NPR",
    },

    // Order lifecycle (payment has its own status above)
    status: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
    },

    // True once stock has been reduced for this order.
    // Prevents reducing it twice, and tells us whether to give stock
    // back if the order is cancelled.
    stockDeducted: {
      type: Boolean,
      default: false,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    payment: {
      type: paymentSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// "My orders" page: a customer's orders, newest first
orderSchema.index({ userId: 1, createdAt: -1 });

// Khalti return/verify step looks the order up by pidx
orderSchema.index({ "payment.pidx": 1 });

// PayBridgeNP return/webhook step looks the order up by session
orderSchema.index({ "payment.sessionId": 1 });

const Order = mongoose.model("Order", orderSchema);

export default Order;
