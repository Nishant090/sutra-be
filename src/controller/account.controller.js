import mongoose from "mongoose";

import * as accountServices from "../services/account.service.js";

import {
    addAddressSchema,
    changePasswordSchema,
    updateAddressSchema,
    updateProfileSchema,
} from "../schemas/account.schema.js";

import { AppError } from "../utils/appError.js";


// 1. Update my profile (name)
export const updateProfile = async (req, res, next) => {

    try {

        const result = updateProfileSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const user = await accountServices.updateProfile(
            req.user._id,
            result.data
        );

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user,
        });

    } catch (error) {
        next(error);
    }

};


// 2. Change my password
export const changePassword = async (req, res, next) => {

    try {

        const result = changePasswordSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        await accountServices.changePassword(
            req.user._id,
            req.cookies?.refreshToken,
            result.data
        );

        return res.status(200).json({
            success: true,
            message: "Password changed successfully",
        });

    } catch (error) {
        next(error);
    }

};


// 3. My saved addresses
export const getAddresses = async (req, res, next) => {

    try {

        const addresses = await accountServices.getAddresses(req.user._id);

        return res.status(200).json({
            success: true,
            message: "Addresses retrieved successfully",
            addresses,
        });

    } catch (error) {
        next(error);
    }

};


// 4. Save a new address
export const addAddress = async (req, res, next) => {

    try {

        const result = addAddressSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const addresses = await accountServices.addAddress(
            req.user._id,
            result.data
        );

        return res.status(201).json({
            success: true,
            message: "Address saved successfully",
            addresses,
        });

    } catch (error) {
        next(error);
    }

};


// 5. Change an address
export const updateAddress = async (req, res, next) => {

    try {

        const { addressId } = req.params;

        if (!mongoose.isValidObjectId(addressId)) {
            return next(new AppError("Invalid address ID", 400));
        }

        const result = updateAddressSchema.safeParse(req.body);

        if (!result.success) {
            return next(result.error);
        }

        const addresses = await accountServices.updateAddress(
            req.user._id,
            addressId,
            result.data
        );

        return res.status(200).json({
            success: true,
            message: "Address updated successfully",
            addresses,
        });

    } catch (error) {
        next(error);
    }

};


// 6. Delete an address
export const deleteAddress = async (req, res, next) => {

    try {

        const { addressId } = req.params;

        if (!mongoose.isValidObjectId(addressId)) {
            return next(new AppError("Invalid address ID", 400));
        }

        const addresses = await accountServices.deleteAddress(
            req.user._id,
            addressId
        );

        return res.status(200).json({
            success: true,
            message: "Address deleted successfully",
            addresses,
        });

    } catch (error) {
        next(error);
    }

};