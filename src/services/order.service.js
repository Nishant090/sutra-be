import Cart from "../models/cart.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { AppError } from "../utils/appError.js";
import {
    initiateKhaltiPayment,
    lookupKhaltiPayment,
} from "./khalti.service.js";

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
const completePaidOrder = async (order, transactionId) => {

    // Step 1: "claim" the order. This update only works ONCE, so if the
    // customer refreshes the page (or two requests arrive together),
    // stock is still reduced only one time.
    const claimed = await Order.findOneAndUpdate(
        {
            _id: order._id,
            status: "pending",
            "payment.status": { $ne: "paid" },
        },
        {
            $set: {
                "payment.status": "paid",
                "payment.transactionId": transactionId,
                "payment.paidAt": new Date(),
            },
        },
        { returnDocument: "after" }
    );

    // Someone else already handled it. Just return the current order.
    if (!claimed) {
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

        return await completePaidOrder(order, lookup.transaction_id);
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
