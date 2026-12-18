import mongoose from "mongoose";

// A saved delivery address (see the account centre)
const addressSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 30, default: "" }, // "Home", "Office"
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  province: { type: String, required: true, trim: true },
  district: { type: String, required: true, trim: true },
  municipality: { type: String, required: true, trim: true },
  ward: { type: String, required: true, trim: true },
  street: { type: String, required: true, trim: true },
  landmark: { type: String, trim: true, default: "" },
  isDefault: { type: Boolean, default: false },
});

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    verificationToken: {
      type: String,
      default: null,
      select: false,
    },

    verificationTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    // Forgot password: we save a HASH of the emailed token (never the token)
    passwordResetToken: {
      type: String,
      default: null,
      select: false,
    },

    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    // At most 5 (see account.service.js)
    addresses: {
      type: [addressSchema],
      default: [],
    },
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

export default User;