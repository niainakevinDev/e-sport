import { Router } from "express";
import { adminRequired, authRequired } from "../middleware/auth.js";

export function createAdminRouter({
    adminDashboardRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    router.get(
        "/dashboard",
        authRequired(jwtSecret, userRepository),
        adminRequired,
        async (request, response) => {
            const dashboard = await adminDashboardRepository.Resume();
            return response.json({ data: dashboard });
        }
    );
    return router;
}
