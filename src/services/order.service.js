import mongoose from "mongoose";

import Cart from "../models/cart.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { AppError } from "../utils/appError.js";
import {
    initiateKhaltiPayment,
    lookupKhaltiPayment,
} from "./khalti.service.js";
import {
    createCheckoutSession,
    expireCheckoutSession,
    getCheckoutSession,
    getPayment,
} from "./paybridge.service.js";

// Flat delivery charge in NPR. Change this one number to change the fee.
const SHIPPING_FEE = 100;


// Reduce stock for every item in the order.
// Each reduction is ONE atomic database update that only succeeds if
// enough stock is still there, so two customers can't buy the last item.
// If any item fails, the ones already reduced are given back.
export const deductStock = async (items) => {

    const deducted = [];

    for (const item of items) {

        const result = await Product.updateOne(
            {
                _id: item.productId,
                variants: {
                    $elemMatch: {
                        sku: item.variantSku,
                        quantity: { $gte: item.quantity },
                    },
                },
            },
            {
                $inc: { "variants.$.quantity": -item.quantity },
            }
        );

        if (result.modifiedCount === 0) {
            await restoreStock(deducted);
            throw new AppError(
                `Not enough stock for ${item.name}`,
                400
            );
        }

        deducted.push(item);
    }
};


// Give stock back (used on failure now, and when cancelling orders later)
export const restoreStock = async (items) => {

    for (const item of items) {
        await Product.updateOne(
            {
                _id: item.productId,
                "variants.sku": item.variantSku,
            },
            {
                $inc: { "variants.$.quantity": item.quantity },
            }
        );
    }
};


// 1. Create Order from the customer's cart
export const createOrder = async (userId, data) => {

    const { shippingAddress, paymentMethod } = data;

    // Get the cart
    const cart = await Cart.findOne({ userId });

    if (!cart || cart.items.length === 0) {
        throw new AppError("Your cart is empty", 400);
    }

    // Load all products in the cart with ONE query
    const productIds = cart.items.map((item) => item.productId);

    const products = await Product.find({ _id: { $in: productIds } });

    // Build the order items. Names and prices come from the DATABASE,
    // never from the frontend, so customers can't change prices.
    const orderItems = cart.items.map((cartItem) => {

        const product = products.find((p) =>
            p._id.equals(cartItem.productId)
        );

        if (!product || product.status !== "active") {
            throw new AppError(
                "A product in your cart is no longer available. Please review your cart.",
                400
            );
        }

        const variant = product.variants.find(
            (v) => v.sku === cartItem.variantSku
        );

        if (!variant) {
            throw new AppError(
                `${product.name} is no longer available in the selected option`,
                400
            );
        }

        if (variant.quantity < cartItem.quantity) {
            throw new AppError(
                `Only ${variant.quantity} of ${product.name} available`,
                400
            );
        }

        return {
            productId: product._id,
            name: product.name,
            imageUrl: product.images[0]?.imageUrl || "",
            variantSku: variant.sku,
            attributes: variant.attributes,
            price: variant.price,
            quantity: cartItem.quantity,
            lineTotal: variant.price * cartItem.quantity,
        };
    });

    // Totals
    const subtotal = orderItems.reduce(
        (sum, item) => sum + item.lineTotal,
        0
    );

    const totalAmount = subtotal + SHIPPING_FEE;

    // COD: reduce stock now. Khalti: stock is reduced after payment is verified.
    const isCod = paymentMethod === "cod";

    if (isCod) {
        await deductStock(orderItems);
    }

    // Save the order. If saving fails, give the stock back.
    let order;

    try {
        order = await Order.create({
            userId,
            items: orderItems,
            shippingAddress,
            subtotal,
            shippingFee: SHIPPING_FEE,
            totalAmount,
            stockDeducted: isCod,
            payment: {
                method: paymentMethod,
                status: "pending",
            },
        });
    } catch (error) {
        if (isCod) {
            await restoreStock(orderItems);
        }
        throw error;
    }

    // COD is final, so empty the cart.
    // Khalti keeps the cart until payment succeeds, so the customer can retry.
    if (isCod) {
        cart.items = [];
        await cart.save();
    }

    return order;
};


// 2. Get all orders of the logged-in customer (newest first)
export const getMyOrders = async (userId) => {

    return await Order.find({ userId }).sort({ createdAt: -1 });
};


// 3. Get one order (only if it belongs to this customer)
export const getMyOrderById = async (userId, orderId) => {

    const order = await Order.findOne({ _id: orderId, userId });

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    return order;
};


// Payment confirmed by Khalti: mark the order paid and take the stock.
const completePaidOrder = async (order, transactionId, provider = null) => {

    // What we save when a payment is confirmed
    const paidFields = {
        "payment.status": "paid",
        "payment.transactionId": transactionId,
        "payment.paidAt": new Date(),
        ...(provider && { "payment.provider": provider }),
    };

    // Step 1: "claim" the order. This update only works ONCE, so if the
    // customer refreshes the page (or two requests arrive together),
    // stock is still reduced only one time.
    const claimed = await Order.findOneAndUpdate(
        {
            _id: order._id,
            status: "pending",
            "payment.status": { $ne: "paid" },
        },
        { $set: paidFields },
        { returnDocument: "after" }
    );

    if (!claimed) {

        // The order was cancelled while the customer was still paying.
        // The money arrived anyway, so record it. Cancelled + paid means
        // this customer needs a REFUND (the admin will see it).
        await Order.updateOne(
            {
                _id: order._id,
                status: "cancelled",
                "payment.status": { $ne: "paid" },
            },
            { $set: paidFields }
        );

        // (If someone else already handled it, nothing changes.)
        return await Order.findById(order._id);
    }

    // Step 2: reduce stock
    try {
        await deductStock(claimed.items);
    } catch (error) {
        if (!(error instanceof AppError)) {
            throw error;
        }

        // Sold out while the customer was paying. The money is received
        // but we cannot deliver, so the order is cancelled.
        // Cancelled + payment "paid" = this customer needs a REFUND.
        claimed.status = "cancelled";
        claimed.cancelledAt = new Date();
        await claimed.save();

        return claimed;
    }

    claimed.stockDeducted = true;
    await claimed.save();

    // Step 3: payment is done, so empty the cart
    await Cart.updateOne(
        { userId: claimed.userId },
        { $set: { items: [] } }
    );

    return claimed;
};


// Ask Khalti about this order's payment and update the order to match.
const syncKhaltiPayment = async (order) => {

    // Already confirmed earlier
    if (order.payment.status === "paid") {
        return order;
    }

    const lookup = await lookupKhaltiPayment(order.payment.pidx);

    // Only "Completed" means money was received
    if (lookup.status === "Completed") {

        // The paid amount must match the order total (in paisa)
        if (Number(lookup.total_amount) !== Math.round(order.totalAmount * 100)) {
            console.error("Khalti amount mismatch", {
                orderId: order._id,
                paid: lookup.total_amount,
                expected: order.totalAmount * 100,
            });

            throw new AppError(
                "Payment amount does not match this order. Please contact support.",
                400
            );
        }

        return await completePaidOrder(order, lookup.transaction_id, "khalti");
    }

    // Customer cancelled or the link expired: payment failed.
    // The order stays open so they can try paying again.
    if (lookup.status === "User canceled" || lookup.status === "Expired") {
        await Order.updateOne(
            { _id: order._id, "payment.status": { $ne: "paid" } },
            { $set: { "payment.status": "failed" } }
        );

        return await Order.findById(order._id);
    }

    // "Pending", "Initiated" or anything else: do nothing yet.
    return order;
};


// 4. Start (or restart) Khalti payment for one of my orders
export const startKhaltiPayment = async (user, orderId) => {

    const order = await Order.findOne({ _id: orderId, userId: user._id });

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (order.payment.method !== "khalti") {
        throw new AppError("This order is not a Khalti order", 400);
    }

    if (order.status !== "pending" || order.payment.status === "paid") {
        throw new AppError("This order cannot be paid", 400);
    }

    // If an earlier payment link exists, check it first. The customer may
    // have paid and closed the tab. Starting a new payment would hide that.
    if (order.payment.pidx) {
        const updated = await syncKhaltiPayment(order);

        if (updated.payment.status === "paid") {
            return { order: updated, paymentUrl: null };
        }
    }

    const { pidx, paymentUrl } = await initiateKhaltiPayment({ order, user });

    order.payment.pidx = pidx;
    order.payment.status = "initiated";
    await order.save();

    return { order, paymentUrl };
};


// 5. Verify a Khalti payment after the customer returns to our site
export const verifyKhaltiPayment = async (userId, pidx) => {

    // Only the customer who owns the order can verify it
    const order = await Order.findOne({ "payment.pidx": pidx, userId });

    if (!order) {
        throw new AppError("Order not found for this payment", 404);
    }

    return await syncKhaltiPayment(order);
};


// Cancel an order and give its stock back.
// The first update only succeeds ONCE, so stock can never be restored twice.
// Returns null if the order was not in one of the allowed statuses.
export const cancelOrderAndRestock = async (orderId, allowedStatuses) => {

    const order = await Order.findOneAndUpdate(
        { _id: orderId, status: { $in: allowedStatuses } },
        { $set: { status: "cancelled", cancelledAt: new Date() } },
        { returnDocument: "after" }
    );

    if (!order) {
        return null;
    }

    // Close the PayBridgeNP payment page so nobody can pay for a cancelled
    // order later. Best effort: if it fails, a late payment is still
    // caught and flagged as "needs refund".
    if (
        order.payment.method === "paybridge" &&
        order.payment.sessionId &&
        order.payment.status !== "paid"
    ) {
        try {
            await expireCheckoutSession(order.payment.sessionId);
        } catch (error) {
            console.error("Could not close payment page:", error.message);
        }
    }

    // Stock was only taken for COD orders and paid online orders
    if (order.stockDeducted) {
        await restoreStock(order.items);

        order.stockDeducted = false;
        await order.save();
    }

    return order;
};


// 6. Customer cancels one of their own orders
export const cancelMyOrder = async (userId, orderId) => {

    const order = await Order.findOne({ _id: orderId, userId });

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (order.status !== "pending") {
        throw new AppError(
            "Only orders that are still pending can be cancelled",
            400
        );
    }

    // A paid order needs a refund, which only our team can do
    if (order.payment.status === "paid") {
        throw new AppError(
            "This order is already paid. Please contact support to cancel it.",
            400
        );
    }

    // Online payment: the customer may have paid and not come back yet.
    // Check first, so we never cancel an order that was just paid.
    if (
        order.payment.method !== "cod" &&
        (order.payment.pidx || order.payment.sessionId)
    ) {
        const updated = await syncOnlinePayment(order);

        if (updated.payment.status === "paid") {
            throw new AppError(
                "Your payment was just received, so this order can no longer be cancelled here. Please contact support.",
                409
            );
        }
    }

    const cancelled = await cancelOrderAndRestock(order._id, ["pending"]);

    if (!cancelled) {
        throw new AppError("This order can no longer be cancelled", 409);
    }

    return cancelled;
};


// ---------------------------------------------------------------
// PayBridgeNP: one checkout for eSewa, Khalti and Fonepay
// ---------------------------------------------------------------

// Ask PayBridgeNP about this order's payment and update the order to match.
const syncPaybridgePayment = async (order) => {

    // Already confirmed earlier, or never started
    if (order.payment.status === "paid" || !order.payment.sessionId) {
        return order;
    }

    const session = await getCheckoutSession(order.payment.sessionId);

    // Money received: check it carefully before trusting it
    if (session.status === "success") {

        // Not linked to a payment yet. Wait for the next check.
        if (!session.paymentId) {
            return order;
        }

        const payment = await getPayment(session.paymentId);

        const expectedAmount = Math.round(order.totalAmount * 100);

        const isValid =
            payment.status === "success" &&
            Number(payment.amount) === expectedAmount &&
            String(payment.currency).toUpperCase() === "NPR" &&
            session.metadata?.orderId === order._id.toString();

        if (!isValid) {
            console.error("PayBridgeNP payment does not match order", {
                orderId: order._id,
                paid: payment.amount,
                expected: expectedAmount,
                status: payment.status,
            });

            throw new AppError(
                "Payment details do not match this order. Please contact support.",
                400
            );
        }

        return await completePaidOrder(order, payment.id, payment.provider);
    }

    // Failed, cancelled or expired: the order stays open for another try
    if (["failed", "cancelled", "expired"].includes(session.status)) {
        await Order.updateOne(
            { _id: order._id, "payment.status": { $ne: "paid" } },
            { $set: { "payment.status": "failed" } }
        );

        return await Order.findById(order._id);
    }

    // "pending" or "initiated": the customer is still paying
    return order;
};


// Check any online payment (Khalti or PayBridgeNP)
const syncOnlinePayment = async (order) => {

    if (order.payment.method === "paybridge") {
        return await syncPaybridgePayment(order);
    }

    return await syncKhaltiPayment(order);
};


// 7. Start (or restart) online payment for one of my orders
export const startPaybridgePayment = async (user, orderId) => {

    const order = await Order.findOne({ _id: orderId, userId: user._id });

    if (!order) {
        throw new AppError("Order not found", 404);
    }

    if (order.payment.method !== "paybridge") {
        throw new AppError("This order is not an online payment order", 400);
    }

    if (order.status !== "pending" || order.payment.status === "paid") {
        throw new AppError("This order cannot be paid", 400);
    }

    // An earlier payment page may exist. Check it first: the customer may
    // have paid and closed the tab, and a new page would hide that payment.
    if (order.payment.sessionId) {

        const updated = await syncPaybridgePayment(order);

        if (updated.payment.status === "paid") {
            return { order: updated, paymentUrl: null };
        }

        // Close the old page, but only if nobody has started paying on it
        await expireCheckoutSession(order.payment.sessionId, {
            onlyIfUntouched: true,
        });

        const session = await getCheckoutSession(order.payment.sessionId);

        // Still open means someone is in the middle of paying on it
        if (session.status === "pending" || session.status === "initiated" || session.status === "success") {
            throw new AppError(
                "A payment for this order is already in progress. Finish it, or try again in a few minutes.",
                409
            );
        }
    }

    const { sessionId, checkoutUrl } = await createCheckoutSession({
        order,
        user,
    });

    order.payment.sessionId = sessionId;
    order.payment.status = "initiated";
    await order.save();

    return { order, paymentUrl: checkoutUrl };
};


// 8. Verify an online payment after the customer returns to our site
export const verifyPaybridgePayment = async (userId, sessionId) => {

    // Only the customer who owns the order can verify it
    const order = await Order.findOne({
        "payment.sessionId": sessionId,
        userId,
    });

    if (!order) {
        throw new AppError("Order not found for this payment", 404);
    }

    return await syncPaybridgePayment(order);
};


// 9. PayBridgeNP told us something happened (signature already checked).
// We do NOT trust the event's details. It only tells us which order to
// re-check, and the real answer is fetched from PayBridgeNP again.
export const handlePaybridgeWebhook = async (event) => {

    const watched = ["payment.succeeded", "payment.failed", "payment.cancelled"];

    if (!watched.includes(event?.type)) {
        return;
    }

    const orderId = event.data?.metadata?.orderId;

    if (!mongoose.isValidObjectId(orderId)) {
        return;
    }

    const order = await Order.findById(orderId);

    if (!order || order.payment.method !== "paybridge") {
        return;
    }

    await syncPaybridgePayment(order);
};
