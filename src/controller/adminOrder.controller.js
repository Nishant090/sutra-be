import mongoose from "mongoose";

import * as adminOrderServices from "../services/adminOrder.service.js";

import {
    adminOrderListSchema,
    updateOrderStatusSchema,
} from "../schemas/order.schema.js";

import { AppError } from "../utils/appError.js";


// 1. Get All Orders
export const getAllOrders = async (req, res, next) => {

    try {

        const result = adminOrderListSchema.safeParse(req.query);

        if (!result.success) {
            return next(result.error);
        }

        const { orders, pagination } = await adminOrderServices.getAllOrders(
            result.data
        );

        return res.status(200).json({
            success: true,
            message: "Orders retrieved successfully",
            orders,
            pagination,
        });

    } catch (error) {
        next(error);
    }

};


// 2. Get One Order
export const getOrderById = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const order = await adminOrderServices.getOrderByIdForAdmin(orderId);

        return res.status(200).json({
            success: true,
            message: "Order retrieved successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 3. Update Order Status
export const updateOrderStatus = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const result = updateOrderStatusSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const order = await adminOrderServices.updateOrderStatus(
            orderId,
            result.data.status
        );

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            order,
        });

    } catch (error) {
        next(error);
    }

};


// 4. Mark Order Refunded
export const markOrderRefunded = async (req, res, next) => {

    try {

        const { orderId } = req.params;

        if (!mongoose.isValidObjectId(orderId)) {
            return next(new AppError("Invalid order ID", 400));
        }

        const order = await adminOrderServices.markOrderRefunded(orderId);

        return res.status(200).json({
            success: true,
            message: "Order marked as refunded",
            order,
        });

    } catch (error) {
        next(error);
    }

};
