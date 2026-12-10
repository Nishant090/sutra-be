import User from "../models/user.model.js";
import RefreshToken from "../models/refreshToken.model.js";
import bcrypt from "bcrypt";
import {
  generateAccessToken,
  generateRefreshToken,
} from "../utils/generateToken.js";
import { sendVerificationMail } from "./mail.services.js";
import { generateVerificationToken } from "../utils/generateVerificationToken.js";
import { AppError } from "../utils/appError.js";

//@POST /api/vi/auth/register
export const register = async ({ name, email, password }) => {
  if (!name || !email || !password) {
    throw new AppError("All fields are required", 400);
  }

  const existingEmail = await User.findOne({ email });

  if (existingEmail) {
    throw new AppError("User already exists", 409);
  }

  const verificationToken = generateVerificationToken();
  const verificationTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const hashedPassword = bcrypt.hashSync(password, 12);
  const user = await User.create({
    name: name,
    email: email,
    password: hashedPassword,
    verificationToken,
    verificationTokenExpiresAt,
    isVerified: false,
  });
  // If the email fails we still keep the account.
  // The user can ask for a new email on the verify page.
  let emailSent = true;

  try {
    await sendVerificationMail(user);
  } catch (error) {
    emailSent = false;
    console.error("Could not send verification email:", error.message);
  }

  // Only send back what the frontend needs.
  // (Never return the whole user: it contains the password hash and token.)
  return {
    user: { id: user._id, name: user.name, email: user.email },
    emailSent,
  };
};

//@POST /api/vi/auth/login
export const login = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError("All fields are required", 400);
  }

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  if (user.isVerified === false) {
    throw new AppError("Email not verified", 401);
  }

  const isPasswordVlaid = await bcrypt.compare(password, user.password);

  if (!isPasswordVlaid) {
    throw new AppError("Invalid email or password", 401);
  }

  const accessToken = await generateAccessToken(user._id);
  const refreshToken = await generateRefreshToken(user._id);

  return {
    user: {
      id:user._id,
      name: user.name,
      email: user.email,
      role:user.role
    },
    accessToken,
    refreshToken,
  };
};

//@POST /api/v1/auth/resend-verification
export const resendVerification = async (email) => {
  const user = await User.findOne({ email });

  // Do nothing for unknown or already verified emails.
  // The controller replies the same way either way, so nobody can
  // use this route to find out which emails have accounts.
  if (!user || user.isVerified) return;

  user.verificationToken = generateVerificationToken();
  user.verificationTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  try {
    await sendVerificationMail(user);
  } catch (error) {
    console.error("Could not send verification email:", error.message);
    throw new AppError(
      "We could not send the email. Please try again in a few minutes.",
      502,
    );
  }
};

//@POST /api/v1/auth/verifyemail/:token
export const verifyEmail = async (token) => {
  if (!token) {
    throw new AppError("Token is required", 400);
  }

  const user = await User.findOne({
    verificationToken: token,
  }).select("+verificationToken +verificationTokenExpiresAt");

  if (!user) {
    throw new AppError("Invalid Verification token", 401);
  }
  if (
    !user.verificationTokenExpiresAt ||
    Date.now() > user.verificationTokenExpiresAt.getTime()
  ) {
    throw new AppError("Token Expired. Please send new one.", 400);
  }

  user.isVerified = true;
  user.verificationToken = null;
  user.verificationTokenExpiresAt = null;

  await user.save();

  return user;
};

export const refresh = async (token) => {
  if (!token) {
    throw new AppError("Refresh token is required", 401);
  }

  const storedToken = await RefreshToken.findOne({ token });

  if (!storedToken) {
    throw new AppError("Invalid refresh token", 401);
  }

  if (storedToken.revokedAt) {
    throw new AppError("Refresh token has already been revoked", 401);
  }

  const now = new Date();

  if (storedToken.expiresAt <= now) {
    throw new AppError("Refresh token has expired", 401);
  }

  // Atomically revoke the old token to prevent concurrent reuse.
  const revokedToken = await RefreshToken.updateOne(
    {
      _id: storedToken._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: { revokedAt: now },
    },
  );

  if (revokedToken.modifiedCount !== 1) {
    throw new AppError("Refresh token is no longer valid", 401);
  }

  const userId = storedToken.userId;

  const accessToken = await generateAccessToken(userId);
  const refreshToken = await generateRefreshToken(userId);

  return {
    userId,
    accessToken,
    refreshToken,
  };
};

export const logout = async (refreshToken) => {
  if (!refreshToken) {
    return;
  }

  await RefreshToken.updateOne(
    {
      token: refreshToken,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );
};

// export const forgotpassword = async ({ email }) => {

//   const user = await User.findOne({ email });

//   if (!user) {
//     throw new AppError("User not found", 409);
//   }

//   const verificationToken = generateVerificationToken();
//   const verificationTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
 
//   try {
//     await sendVerificationMail(user);
//   } catch (error) {
//     console.error("Could not send verification email:", error.message);
//   }

//   // Only send back what the frontend needs.
//   // (Never return the whole user: it contains the password hash and token.)
//   return {
//     message:"Email sent sucessfully"
//   };
// };