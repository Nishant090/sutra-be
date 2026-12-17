import * as dashboardServices from "../services/dashboard.service.js";

// Get Dashboard
export const getDashboard = async (req, res, next) => {

    try {

        const dashboard = await dashboardServices.getDashboard();

        return res.status(200).json({
            success: true,
            message: "Dashboard retrieved successfully",
            dashboard,
        });

    } catch (error) {
        next(error);
    }

};