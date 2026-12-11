import mongoose from "mongoose";

import * as orderServices from "../services/order.service.js";

import {
    createOrderSchema,
    verifyKhaltiSchema,
    verifyPaybridgeSchema,
} from "../schemas/order.schema.js";

import { AppError } from "../utils/appError.js";


// 1. Create Order
export const createOrder = async (req, res, next) => {

    try {

        // Validate request body
        const result = createOrderSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const order = await orderServices.createOrder(
            req.user._id,
            result.data
        );

        return res.status(201).json({
            success: true,
            message: "Order placed successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 2. Get My Orders
export const getMyOrders = async (req, res, next) => {

    try {

        const orders = await orderServices.getMyOrders(req.user._id);

        return res.status(200).json({
            success: true,
            message: "Orders retrieved successfully",
            orders,
        });

    } catch (error) {
        next(error);
    }

};


// 3. Get One Order
export const getMyOrderById = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const order = await orderServices.getMyOrderById(
            req.user._id,
            orderId
        );

        return res.status(200).json({
            success: true,
            message: "Order retrieved successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 4. Start Khalti Payment
export const startKhaltiPayment = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const { order, paymentUrl } = await orderServices.startKhaltiPayment(
            req.user,
            orderId
        );

        return res.status(200).json({
            success: true,
            message: paymentUrl
                ? "Khalti payment started"
                : "Payment already received",
            order,
            paymentUrl,
        });

    } catch (error) {
        next(error);
    }

};


// 5. Verify Khalti Payment
export const verifyKhaltiPayment = async (req, res, next) => {

    try {

        const result = verifyKhaltiSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const order = await orderServices.verifyKhaltiPayment(
            req.user._id,
            result.data.pidx
        );

        return res.status(200).json({
            success: true,
            message: "Payment checked successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 6. Cancel My Order
export const cancelMyOrder = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const order = await orderServices.cancelMyOrder(
            req.user._id,
            orderId
        );

        return res.status(200).json({
            success: true,
            message: "Order cancelled successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 7. Start Online Payment (PayBridgeNP)
export const startPaybridgePayment = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const { order, paymentUrl } = await orderServices.startPaybridgePayment(
            req.user,
            orderId
        );

        return res.status(200).json({
            success: true,
            message: paymentUrl
                ? "Online payment started"
                : "Payment already received",
            order,
            paymentUrl,
        });

    } catch (error) {
        next(error);
       
    }

};


// 8. Verify Online Payment (PayBridgeNP)
export const verifyPaybridgePayment = async (req, res, next) => {

    try {

        const result = verifyPaybridgeSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const order = await orderServices.verifyPaybridgePayment(
            req.user._id,
            result.data.sessionId
        );

        return res.status(200).json({
            success: true,
            message: "Payment checked successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};
