
import mongoose from "mongoose";

import * as cartServices from "../services/cart.service.js";

import {
    addCartItemSchema,
    updateCartItemSchema,
} from "../schemas/cart.schema.js";

import { AppError } from "../utils/appError.js";


// 1. Get Customer Cart
export const getCart = async (req, res, next) => {

    try {

        const cart = await cartServices.getCart(req.user._id);

        return res.status(200).json({
            success: true,
            message: "Cart retrieved successfully",
            cart,
        });

    } catch (error) {
        next(error);
    }

};


// 2. Add Item to Cart
export const addCartItem = async (req, res, next) => {

    try {

        // Validate request body
        const result = addCartItemSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const cart = await cartServices.addCartItem(
            req.user._id,
            result.data
        );

        return res.status(200).json({
            success: true,
            message: "Item added to cart successfully",
            cart,
        });

    } catch (error) {
        next(error);
    }

};


// 3. Update Cart Item Quantity
export const updateCartItem = async (req, res, next) => {

    try {

        const { productId, variantSku } = req.params;

        if (!mongoose.isValidObjectId(productId)) {
            return next(new AppError("Invalid product ID", 400));
        }

        const result = updateCartItemSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const cart = await cartServices.updateCartItem(
            req.user._id,
            productId,
            variantSku,
            result.data.quantity
        );

        return res.status(200).json({
            success: true,
            message: "Cart quantity updated successfully",
            cart,
        });

    } catch (error) {
        next(error);
    }

};


// 4. Remove Item from Cart
export const removeCartItem = async (req, res, next) => {

    try {

        const { productId, variantSku } = req.params;

        if (!mongoose.isValidObjectId(productId)) {
            return next(new AppError("Invalid product ID", 400));
        }

        const cart = await cartServices.removeCartItem(
            req.user._id,
            productId,
            variantSku
        );

        return res.status(200).json({
            success: true,
            message: "Item removed from cart successfully",
            cart,
        });

    } catch (error) {
        next(error);
    }

};


// 5. Clear Cart
export const clearCart = async (req, res, next) => {

    try {

        const cart = await cartServices.clearCart(req.user._id);

        return res.status(200).json({
            success: true,
            message: "Cart cleared successfully",
            cart,
        });

    } catch (error) {
        next(error);
    }

};
