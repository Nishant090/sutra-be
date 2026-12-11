import Order from "../models/order.model.js";
import { AppError } from "../utils/appError.js";
import { cancelOrderAndRestock } from "./order.service.js";

// Which status can an order move to next?
// This is the whole lifecycle in one place.
const NEXT_STATUSES = {
    pending: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: [],
};


// 1. List orders (newest first) with filters and pages
export const getAllOrders = async ({ status, needsRefund, page, limit }) => {

    const filter = {};

    if (needsRefund) {
        // Paid online orders that were cancelled: money must go back
        filter.status = "cancelled";
        filter["payment.method"] = { $ne: "cod" };
        filter["payment.status"] = "paid";
    } else if (status) {
        filter.status = status;
    }

    const [orders, total] = await Promise.all([
        Order.find(filter)
            .populate("userId", "name email")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit),
        Order.countDocuments(filter),
    ]);

    return {
        orders,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
};


// 2. Get one order (any customer's)
export const getOrderByIdForAdmin = async (orderId) => {

    const order = await Order.findById(orderId).populate(
        "userId",
        "name email"
    );

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    return order;
};


// 3. Move an order to its next status
export const updateOrderStatus = async (orderId, nextStatus) => {

    const order = await Order.findById(orderId);

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (!NEXT_STATUSES[order.status].includes(nextStatus)) {
        throw new AppError(
            `An order that is ${order.status} cannot be changed to ${nextStatus}`,
            400
        );
    }

    // Cancelling gives the stock back (once)
    if (nextStatus === "cancelled") {
        const cancelled = await cancelOrderAndRestock(order._id, [order.status]);

        if (!cancelled) {
            throw new AppError(
                "This order was just changed by someone else. Refresh and try again.",
                409
            );
        }

        return cancelled.populate("userId", "name email");
    }

    // Never prepare an order whose online payment has not arrived
    if (
        nextStatus === "processing" &&
        order.payment.method !== "cod" &&
        order.payment.status !== "paid"
    ) {
        throw new AppError(
            "The online payment for this order has not been received yet",
            400
        );
    }

    const changes = { status: nextStatus };

    if (nextStatus === "delivered") {
        changes.deliveredAt = new Date();

        // Cash on delivery: the driver collected the cash, so it is paid now
        if (order.payment.method === "cod") {
            changes["payment.status"] = "paid";
            changes["payment.paidAt"] = new Date();
        }
    }

    // Only apply if the status is still what we just read
    const updated = await Order.findOneAndUpdate(
        { _id: order._id, status: order.status },
        { $set: changes },
        { returnDocument: "after" }
    ).populate("userId", "name email");

    if (!updated) {
        throw new AppError(
            "This order was just changed by someone else. Refresh and try again.",
            409
        );
    }

    return updated;
};


// 4. After the admin sent the money back (Khalti, eSewa or PayBridgeNP),
// record it here so the order leaves the "needs refund" list.
export const markOrderRefunded = async (orderId) => {

    const updated = await Order.findOneAndUpdate(
        {
            _id: orderId,
            status: "cancelled",
            "payment.method": { $ne: "cod" },
            "payment.status": "paid",
        },
        {
            $set: {
                "payment.status": "refunded",
                "payment.refundedAt": new Date(),
            },
        },
        { returnDocument: "after" }
    ).populate("userId", "name email");

    if (!updated) {
        throw new AppError("This order does not need a refund", 400);
    }

    return updated;
};
