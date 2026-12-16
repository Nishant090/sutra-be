import * as authServices from "../services/user.services.js";
import RefreshToken from "../models/refreshToken.model.js";
import { AppError } from "../utils/appError.js";
import {
  forgotpasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
} from "../schemas/auth.schemas.js";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});

export const register = async (req, res, next) => {
  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    const { user, emailSent } = await authServices.register(result.data);

    // No login cookies here: the user must verify their email first.
    res.status(201).json({
      success: true,
      message: "User created successfully",
      emailSent,
      user,
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    const { user, accessToken, refreshToken } = await authServices.login(
      result.data,
    );
    await RefreshToken.create({
      userId: user.id,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    });

    const cookieOptions = getCookieOptions();

    res.cookie("accessToken", accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie("refreshToken", refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      message: "Login successfully",
      user,
    });
  } catch (err) {
    next(err);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.params;

    const user = await authServices.verifyEmail(token);

    res.status(200).json({
      success: true,
      message: "Email verified successfully",
    });
  } catch (err) {
    next(err);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const result = resendVerificationSchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    await authServices.resendVerification(result.data.email);

    // Same reply whether or not the email has an account
    res.status(200).json({
      success: true,
      message:
        "If this email needs verification, a new link has been sent.",
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = req.user;

    if (!user) {
      throw new AppError("User not authenticated", 401);
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;

    const { userId, accessToken, refreshToken } =
      await authServices.refresh(token);

    await RefreshToken.create({
      userId,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const cookieOptions = getCookieOptions();

    res.cookie("accessToken", accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie("refreshToken", refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Tokens refreshed successfully",
    });
  } catch (err) {
    next(err);
  }
};
export const logout = async (req, res, next) => {
  const refreshToken = req.cookies?.refreshToken;

  // Use the same cookie options used when setting the tokens.
  const cookieOptions = getCookieOptions();

  try {
    await authServices.logout(refreshToken);

    res.clearCookie("accessToken", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    // Clear browser cookies even if token revocation fails.
    res.clearCookie("accessToken", cookieOptions);
    res.clearCookie("refreshToken", cookieOptions);

    return next(error);
  }
};


export const forgotPassword = async (req, res, next) => {
  try {
    const result = forgotpasswordSchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    await authServices.forgotPassword(result.data.email);

    // Same reply whether or not the email has an account
    res.status(200).json({
      success: true,
      message:
        "If an account exists for this email, a password reset link has been sent.",
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;

    const result = resetPasswordSchema.safeParse(req.body);

    if (!result.success) {
      return next(result.error);
    }

    await authServices.resetPassword(token, result.data.password);

    res.status(200).json({
      success: true,
      message: "Password reset successfully. You can log in now.",
    });
  } catch (err) {
    next(err);
  }
};