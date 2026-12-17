import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import User from "../models/user.model.js";

// ---------------------------------------------------------------
// Settings you may want to change
// ---------------------------------------------------------------
export const LOW_STOCK_LIMIT = 5; // a variant with this many (or fewer) is "low"
export const CHART_DAYS = 14; // days shown in the sales chart
export const TOP_PRODUCT_DAYS = 30; // top sellers look at the last 30 days

// ---------------------------------------------------------------
// Nepal time
// The server runs in UTC, but "today" must mean today in Nepal
// (UTC+5:45, no daylight saving). Otherwise an order paid at 8am in
// Kathmandu would count as "yesterday".
// ---------------------------------------------------------------
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
const NEPAL_TIMEZONE = "+05:45";
const DAY_MS = 24 * 60 * 60 * 1000;

// The moment today began in Nepal, e.g. 00:00 Nepal = 18:15 UTC yesterday
export const startOfNepalDay = (date) => {
    const nepalTime = new Date(date.getTime() + NEPAL_OFFSET_MS);
    nepalTime.setUTCHours(0, 0, 0, 0);

    return new Date(nepalTime.getTime() - NEPAL_OFFSET_MS);
};

// The moment this month began in Nepal
export const startOfNepalMonth = (date) => {
    const nepalTime = new Date(date.getTime() + NEPAL_OFFSET_MS);
    nepalTime.setUTCDate(1);
    nepalTime.setUTCHours(0, 0, 0, 0);

    return new Date(nepalTime.getTime() - NEPAL_OFFSET_MS);
};

// "2026-12-11" (the date in Nepal)
const nepalDateString = (date) =>
    new Date(date.getTime() + NEPAL_OFFSET_MS).toISOString().slice(0, 10);

// ---------------------------------------------------------------
// What counts as revenue: the money was received and the order was
// not cancelled. A COD order counts once it is delivered and paid.
// ---------------------------------------------------------------
const PAID = { "payment.status": "paid", status: { $ne: "cancelled" } };

// ---------------------------------------------------------------
// Database questions ("pipelines"). They are plain functions so they
// are easy to read and to test.
// ---------------------------------------------------------------

// Total money and number of paid orders since a date
export const revenuePipeline = (from) => [
    { $match: { ...PAID, "payment.paidAt": { $gte: from } } },
    {
        $group: {
            _id: null,
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
        },
    },
];

// Money per day (the day the payment arrived, in Nepal time)
export const salesByDayPipeline = (from) => [
    { $match: { ...PAID, "payment.paidAt": { $gte: from } } },
    {
        $group: {
            _id: {
                $dateToString: {
                    format: "%Y-%m-%d",
                    date: "$payment.paidAt",
                    timezone: NEPAL_TIMEZONE,
                },
            },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
        },
    },
];

// Best sellers by units sold (cancelled orders ignored)
export const topProductsPipeline = (since) => [
    { $match: { status: { $ne: "cancelled" }, createdAt: { $gte: since } } },
    { $unwind: "$items" },
    {
        $group: {
            _id: "$items.productId",
            name: { $first: "$items.name" },
            imageUrl: { $first: "$items.imageUrl" },
            units: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.lineTotal" },
        },
    },
    { $sort: { units: -1, revenue: -1 } },
    { $limit: 5 },
];

// Every active product variant that is low or out of stock
export const lowStockPipeline = () => [
    { $match: { status: "active" } },
    { $unwind: "$variants" },
    { $match: { "variants.quantity": { $lte: LOW_STOCK_LIMIT } } },
    {
        $project: {
            _id: 0,
            productId: "$_id",
            name: 1,
            sku: "$variants.sku",
            attributes: "$variants.attributes",
            quantity: "$variants.quantity",
        },
    },
    { $sort: { quantity: 1, name: 1 } },
];

// The database only returns days that had sales. This adds the empty
// days (as 0) so the chart always shows the last CHART_DAYS days.
export const fillMissingDays = (rows, todayStart) => {
    const byDate = new Map(rows.map((row) => [row._id, row]));
    const days = [];

    for (let i = CHART_DAYS - 1; i >= 0; i--) {
        const date = nepalDateString(new Date(todayStart.getTime() - i * DAY_MS));
        const row = byDate.get(date);

        days.push({
            date,
            revenue: row?.revenue ?? 0,
            orders: row?.orders ?? 0,
        });
    }

    return days;
};

// ---------------------------------------------------------------
// The dashboard
// ---------------------------------------------------------------
export const getDashboard = async () => {

    const now = new Date();
    const todayStart = startOfNepalDay(now);
    const monthStart = startOfNepalMonth(now);
    const chartStart = new Date(todayStart.getTime() - (CHART_DAYS - 1) * DAY_MS);
    const topSince = new Date(now.getTime() - TOP_PRODUCT_DAYS * DAY_MS);

    // Orders that need the admin to act
    const readyToProcess = {
        status: "pending",
        $or: [{ "payment.method": "cod" }, { "payment.status": "paid" }],
    };

    const awaitingPayment = {
        status: "pending",
        "payment.method": { $ne: "cod" },
        "payment.status": { $ne: "paid" },
    };

    const needsRefund = {
        status: "cancelled",
        "payment.method": { $ne: "cod" },
        "payment.status": "paid",
    };

    const [
        [revenueToday],
        [revenueMonth],
        ordersToday,
        ordersMonth,
        customers,
        statusRows,
        salesRows,
        recentOrders,
        topProducts,
        stockRows,
        readyCount,
        awaitingCount,
        refundCount,
    ] = await Promise.all([
        Order.aggregate(revenuePipeline(todayStart)),
        Order.aggregate(revenuePipeline(monthStart)),
        Order.countDocuments({ createdAt: { $gte: todayStart }, status: { $ne: "cancelled" } }),
        Order.countDocuments({ createdAt: { $gte: monthStart }, status: { $ne: "cancelled" } }),
        User.countDocuments({ role: "user" }),
        Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        Order.aggregate(salesByDayPipeline(chartStart)),
        Order.find().sort({ createdAt: -1 }).limit(5).populate("userId", "name"),
        Order.aggregate(topProductsPipeline(topSince)),
        Product.aggregate(lowStockPipeline()),
        Order.countDocuments(readyToProcess),
        Order.countDocuments(awaitingPayment),
        Order.countDocuments(needsRefund),
    ]);

    // Orders per status (0 when there are none)
    const statusCounts = {
        pending: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0,
    };

    for (const row of statusRows) {
        statusCounts[row._id] = row.count;
    }

    const monthRevenue = revenueMonth?.revenue ?? 0;
    const monthPaidOrders = revenueMonth?.orders ?? 0;

    return {
        generatedAt: now,

        revenue: {
            today: revenueToday?.revenue ?? 0,
            month: monthRevenue,
            averageOrderValue: monthPaidOrders
                ? Math.round(monthRevenue / monthPaidOrders)
                : 0,
        },

        orders: {
            today: ordersToday,
            month: ordersMonth,
        },

        customers,

        statusCounts,

        // Things that need attention right now
        attention: {
            readyToProcess: readyCount,
            awaitingPayment: awaitingCount,
            toShip: statusCounts.processing,
            inTransit: statusCounts.shipped,
            needsRefund: refundCount,
            outOfStock: stockRows.filter((row) => row.quantity === 0).length,
            lowStock: stockRows.filter((row) => row.quantity > 0).length,
        },

        salesByDay: fillMissingDays(salesRows, todayStart),

        recentOrders: recentOrders.map((order) => ({
            _id: order._id,
            customerName: order.userId?.name ?? "Deleted user",
            totalAmount: order.totalAmount,
            status: order.status,
            paymentMethod: order.payment.method,
            paymentStatus: order.payment.status,
            createdAt: order.createdAt,
        })),

        topProducts,

        // Show the 8 most urgent variants
        lowStock: stockRows.slice(0, 8),
    };
};