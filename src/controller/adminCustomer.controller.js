import User from "../models/user.model.js";
import { AppError } from "../utils/appError.js";

export const getAllCustomers = async (req, res, next) => {
  try {
    const customers = await User.find({ role: "user" })
      .select("name email isVerified createdAt")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      customers,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyCustomer = async (req, res, next) => {
  try {
    const { customerId } = req.params;

    const customer = await User.findOneAndUpdate(
      { _id: customerId, role: "user" },
      {
        isVerified: true,
        verificationToken: null,
        verificationTokenExpiresAt: null,
      },
      { returnDocument: "after" },
    ).select("name email isVerified createdAt");

    if (!customer) {
      return next(new AppError("Customer not found", 404));
    }

    res.status(200).json({
      success: true,
      customer,
    });
  } catch (error) {
    next(error);
  }
};

export const unverifyCustomer = async (req, res, next) => {
  try {
    const { customerId } = req.params;

    const customer = await User.findOneAndUpdate(
      { _id: customerId, role: "user" },
      { isVerified: false },
      { returnDocument: "after" },
    ).select("name email isVerified createdAt");

    if (!customer) {
      return next(new AppError("Customer not found", 404));
    }

    res.status(200).json({
      success: true,
      customer,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  try {
    const { customerId } = req.params;

    const customer = await User.findOneAndDelete({
      _id: customerId,
      role: "user",
    });

    if (!customer) {
      return next(new AppError("Customer not found", 404));
    }

    res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
