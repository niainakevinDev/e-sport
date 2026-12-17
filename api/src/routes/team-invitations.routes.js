import { Router } from "express";
import { authRequired } from "../middleware/auth.js";
import { invitationDto } from "../presenters.js";
import { pathId } from "../validation.js";

export function createTeamInvitationsRouter({
    equipeRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", authenticated, async (request, response) => {
        const invitations = await equipeRepository.InvitationsRecues(request.user.id);
        return response.json({ data: invitations.map(invitationDto) });
    });

    router.post("/:id/accept", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "invitationId");
        await equipeRepository.RepondreInvitation(request.user.id, id, true);
        return response.status(204).end();
    });

    router.post("/:id/decline", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "invitationId");
        await equipeRepository.RepondreInvitation(request.user.id, id, false);
        return response.status(204).end();
    });

    return router;
}
