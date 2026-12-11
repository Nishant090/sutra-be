import { env } from "../config/env.config.js";
import { AppError } from "../utils/appError.js";

// Send one request to Khalti.
// The secret key stays on the server and is never sent to the browser.
const callKhalti = async (path, body) => {

    if (!env.khaltiSecretKey) {
        throw new AppError("Khalti payment is not configured", 500);
    }

    let response;

    try {
        response = await fetch(`${env.khaltiBaseUrl}${path}`, {
            method: "POST",
            headers: {
                Authorization: `Key ${env.khaltiSecretKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        });
    } catch {
        throw new AppError(
            "Could not reach Khalti. Please try again.",
            502
        );
    }

    // Khalti answers with JSON even for errors
    const data = await response.json().catch(() => null);

    return { ok: response.ok, data };
};


// 1. Start a payment. Returns the Khalti page the customer must open.
export const initiateKhaltiPayment = async ({ order, user }) => {

    const { ok, data } = await callKhalti("/epayment/initiate/", {
        // Khalti sends the customer back here after paying
        return_url: `${env.clientUrl}/payment/khalti/return`,
        website_url: env.clientUrl,

        // Khalti wants the amount in PAISA (1 NPR = 100 paisa)
        amount: Math.round(order.totalAmount * 100),

        purchase_order_id: order._id.toString(),
        purchase_order_name: `Sutra Order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}`,

        customer_info: {
            name: order.shippingAddress.fullName,
            email: user.email,
            phone: order.shippingAddress.phone,
        },
    });

    if (!ok || !data?.pidx || !data?.payment_url) {
        console.error("Khalti initiate failed:", data);

        throw new AppError(
            "Could not start Khalti payment. Please try again.",
            502
        );
    }

    return {
        pidx: data.pidx,
        paymentUrl: data.payment_url,
    };
};


// 2. Ask Khalti what really happened to a payment.
// This is the ONLY thing we trust. The browser's word is never enough.
export const lookupKhaltiPayment = async (pidx) => {

    const { data } = await callKhalti("/epayment/lookup/", { pidx });

    // Khalti replies with HTTP 400 for "Expired" and "User canceled"
    // but still includes a status, so we only fail when there is none.
    if (!data?.status) {
        console.error("Khalti lookup failed:", data);

        throw new AppError(
            "Could not verify the payment with Khalti. Please try again.",
            502
        );
    }

    return data;
};