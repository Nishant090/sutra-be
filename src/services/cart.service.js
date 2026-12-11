
import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import { AppError } from "../utils/appError.js";

// Find a customer's cart
const findOrCreateCart = async (userId) => {
    let cart = await Cart.findOne({ userId });

    if (!cart) {
        cart = await Cart.create({
            userId,
            items: [],
        });
    }

    return cart;
};


// Prepare cart response with current product information
const formatCart = async (cart) => {

    const populatedCart = await cart.populate({
        path: "items.productId",
        select: "name images status variants",
    });

    let subtotal = 0;
    let totalItems = 0;

    const items = populatedCart.items.map((item) => {

        const product = item.productId;

        if (!product) {
            return null;
        }

        const variant = product.variants.find(
            (v) => v.sku === item.variantSku
        );

        if (!variant) {
            return null;
        }

        const lineTotal = variant.price * item.quantity;

        subtotal += lineTotal;
        totalItems += item.quantity;

        return {
            productId: product._id,
            name: product.name,
            images: product.images,
            variantSku: variant.sku,
            attributes: variant.attributes,
            price: variant.price,
            quantity: item.quantity,
            availableStock: variant.quantity,
            lineTotal,
        };
    }).filter(Boolean);

    return {
        _id: cart._id,
        items,
        totalItems,
        subtotal,
        currency: "NPR",
        updatedAt: cart.updatedAt,
    };
};


// 1. Get Cart
export const getCart = async (userId) => {

    const cart = await findOrCreateCart(userId);

    return await formatCart(cart);
};


// 2. Add Item to Cart
export const addCartItem = async (userId, data) => {

    const { productId, variantSku, quantity } = data;

    // Find product
    const product = await Product.findById(productId);

    if (!product || product.status !== "active") {
        throw new AppError("Product not found or unavailable", 404);
    }

    // Find selected variant
    const variant = product.variants.find(
        (v) => v.sku === variantSku
    );

    if (!variant) {
        throw new AppError("Product variant not found", 404);
    }

    // Check stock
    if (variant.quantity < quantity) {
        throw new AppError(
            `Only ${variant.quantity} items available`,
            400
        );
    }

    // Find or create cart
    const cart = await findOrCreateCart(userId);

    // Check whether this variant already exists
    const existingItem = cart.items.find(
        (item) =>
            item.productId.toString() === productId &&
            item.variantSku === variantSku
    );

    if (existingItem) {

        const newQuantity = existingItem.quantity + quantity;

        if (newQuantity > variant.quantity) {
            throw new AppError(
                `Only ${variant.quantity} items available`,
                400
            );
        }

        existingItem.quantity = newQuantity;

    } else {

        cart.items.push({
            productId,
            variantSku,
            quantity,
        });

    }

    await cart.save();

    return await formatCart(cart);
};


// 3. Update Item Quantity
export const updateCartItem = async (
    userId,
    productId,
    variantSku,
    quantity
) => {

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        throw new AppError("Cart not found", 404);
    }

    const item = cart.items.find(
        (item) =>
            item.productId.toString() === productId &&
            item.variantSku === variantSku
    );

    if (!item) {
        throw new AppError("Cart item not found", 404);
    }

    const product = await Product.findById(productId);

    if (!product || product.status !== "active") {
        throw new AppError("Product is unavailable", 404);
    }

    const variant = product.variants.find(
        (v) => v.sku === variantSku
    );

    if (!variant) {
        throw new AppError("Product variant not found", 404);
    }

    if (quantity > variant.quantity) {
        throw new AppError(
            `Only ${variant.quantity} items available`,
            400
        );
    }

    item.quantity = quantity;

    await cart.save();

    return await formatCart(cart);
};


// 4. Remove Item from Cart
export const removeCartItem = async (
    userId,
    productId,
    variantSku
) => {

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        throw new AppError("Cart not found", 404);
    }

    const initialLength = cart.items.length;

    cart.items = cart.items.filter(
        (item) =>
            !(
                item.productId.toString() === productId &&
                item.variantSku === variantSku
            )
    );

    if (cart.items.length === initialLength) {
        throw new AppError("Cart item not found", 404);
    }

    await cart.save();

    return await formatCart(cart);
};


// 5. Clear Cart
export const clearCart = async (userId) => {

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        throw new AppError("Cart not found", 404);
    }

    cart.items = [];

    await cart.save();

    return await formatCart(cart);
};
