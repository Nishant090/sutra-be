import bcrypt from "bcrypt";

import RefreshToken from "../models/refreshToken.model.js";
import User from "../models/user.model.js";
import { AppError } from "../utils/appError.js";

export const MAX_ADDRESSES = 5;

// ---------------------------------------------------------------
// Saved addresses
// The three "...To / ...On / ...From" functions change a user object
// in memory only. The database calls come after them, so the rules
// are easy to read and to test.
// ---------------------------------------------------------------

// Make sure exactly ONE address is the default (when there is any).
// preferredId = the address the customer just chose as default.
export const fixDefault = (addresses, preferredId = null) => {

    if (addresses.length === 0) return;

    const preferred = preferredId
        ? addresses.find((address) => String(address._id) === String(preferredId))
        : null;

    const chosen =
        preferred ??
        addresses.find((address) => address.isDefault) ??
        addresses[0]; // the first address ever saved becomes the default

    for (const address of addresses) {
        address.isDefault = address === chosen;
    }
};

export const addAddressTo = (user, data) => {

    if (user.addresses.length >= MAX_ADDRESSES) {
        throw new AppError(
            `You can save up to ${MAX_ADDRESSES} addresses. Delete one to add another.`,
            400
        );
    }

    user.addresses.push(data);

    const added = user.addresses[user.addresses.length - 1];

    fixDefault(user.addresses, data.isDefault ? added._id : null);
};

export const updateAddressOn = (user, addressId, data) => {

    const address = user.addresses.id(addressId);

    if (!address) {
        throw new AppError("Address not found", 404);
    }

    const { isDefault, ...fields } = data;

    address.set(fields);

    // "Make default" can be turned ON here. It is turned off by making
    // another address the default, so there is always exactly one.
    fixDefault(user.addresses, isDefault === true ? address._id : null);
};

export const removeAddressFrom = (user, addressId) => {

    if (!user.addresses.id(addressId)) {
        throw new AppError("Address not found", 404);
    }

    user.addresses.pull(addressId);

    // If the default was deleted, the first remaining one takes over
    fixDefault(user.addresses);
};

// The shape we send to the browser
export const publicAddress = (address) => ({
    _id: address._id,
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    province: address.province,
    district: address.district,
    municipality: address.municipality,
    ward: address.ward,
    street: address.street,
    landmark: address.landmark,
    isDefault: address.isDefault,
});

// Default address first
const sortedList = (user) =>
    [...user.addresses]
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
        .map(publicAddress);

const loadUser = async (userId) => {
    const user = await User.findById(userId);

    if (!user) {
        throw new AppError("User not found", 404);
    }

    return user;
};

// 1. My saved addresses
export const getAddresses = async (userId) => {
    const user = await loadUser(userId);

    return sortedList(user);
};

// 2. Save a new address
export const addAddress = async (userId, data) => {
    const user = await loadUser(userId);

    addAddressTo(user, data);
    await user.save();

    return sortedList(user);
};

// 3. Change a saved address (or make it the default)
export const updateAddress = async (userId, addressId, data) => {
    const user = await loadUser(userId);

    updateAddressOn(user, addressId, data);
    await user.save();

    return sortedList(user);
};

// 4. Delete a saved address
export const deleteAddress = async (userId, addressId) => {
    const user = await loadUser(userId);

    removeAddressFrom(user, addressId);
    await user.save();

    return sortedList(user);
};

// ---------------------------------------------------------------
// Profile and password
// ---------------------------------------------------------------

const publicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
});

// 5. Change my name (the email stays, because changing it would need a new
// verification)
export const updateProfile = async (userId, { name }) => {

    const user = await User.findByIdAndUpdate(
        userId,
        { $set: { name } },
        { returnDocument: "after" }
    );

    if (!user) {
        throw new AppError("User not found", 404);
    }

    return publicUser(user);
};

// 6. Change my password
export const changePassword = async (
    userId,
    currentRefreshToken,
    { currentPassword, newPassword }
) => {

    // The password is hidden by default, so ask for it
    const user = await User.findById(userId).select("+password");

    if (!user) {
        throw new AppError("User not found", 404);
    }

    const isCorrect = await bcrypt.compare(currentPassword, user.password);

    // Status 400, NOT 401: the website treats a 401 as "your login expired"
    // and would log the customer out for a simple typo.
    if (!isCorrect) {
        throw new AppError("Current password is incorrect", 400);
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    // Sign out every OTHER device, but keep this one logged in
    const otherSessions = { userId, revokedAt: null };

    if (currentRefreshToken) {
        otherSessions.token = { $ne: currentRefreshToken };
    }

    await RefreshToken.updateMany(otherSessions, {
        $set: { revokedAt: new Date() },
    });
};