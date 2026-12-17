import { Router } from "express";
import { authRequired } from "../middleware/auth.js";
import { notificationDto } from "../presenters.js";
import { pathId } from "../validation.js";
import { ApiError } from "../errors.js";

export function createNotificationsRouter({
    notificationRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/unread-count", authenticated, async (request, response) => {
        const count = await notificationRepository.NombreNonLues(request.user.id);
        return response.json({ data: { count: Number(count) } });
    });

    router.post("/read-all", authenticated, async (request, response) => {
        await notificationRepository.ToutMarquerLu(request.user.id);
        return response.status(204).end();
    });

    router.get("/", authenticated, async (request, response) => {
        let limit = 20;
        if (request.query.limit !== undefined) {
            if (!/^[1-9]\d*$/.test(request.query.limit)) {
                throw new ApiError(400, "invalid_limit", "limit doit être un entier entre 1 et 50.");
            }
            limit = Number(request.query.limit);
            if (!Number.isSafeInteger(limit) || limit > 50) {
                throw new ApiError(400, "invalid_limit", "limit doit être un entier entre 1 et 50.");
            }
        }
        const before = request.query.before === undefined
            ? null
            : pathId(request.query.before, "before");
        const notifications = await notificationRepository.MesNotifications(
            request.user.id,
            limit,
            before
        );
        return response.json({ data: notifications.map(notificationDto) });
    });

    router.post("/:id/read", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "notificationId");
        await notificationRepository.MarquerLue(request.user.id, id);
        return response.status(204).end();
    });

    return router;
}
