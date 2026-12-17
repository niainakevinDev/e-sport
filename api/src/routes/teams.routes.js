import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { authRequired } from "../middleware/auth.js";
import { teamDto } from "../presenters.js";
import { enumField, exactKeys, pathId, stringField } from "../validation.js";

export function createTeamsRouter({
    equipeRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", authenticated, async (request, response) => {
        const teams = await equipeRepository.EquipesUtilisateur(request.user.id);
        return response.json({ data: teams.map((team) => teamDto(team)) });
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(request.body, ["name", "mode"], ["name", "mode"]);
        const name = stringField(request.body, "name", { max: 50 });
        const mode = enumField(request.body, "mode", ["duo", "squad"]);
        const id = await equipeRepository.CreerEquipe(request.user.id, name, mode);
        const team = await equipeRepository.getEquipeById(id);
        return response.status(201).json({ data: teamDto(team) });
    });

    router.get("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "teamId");
        const team = await equipeRepository.getEquipeById(id);
        if (!team || team.dissoute_le) throw notFound("Équipe");
        const member = await equipeRepository.EstMembre(id, request.user.id);
        if (!member && request.user.role !== "admin") {
            throw new ApiError(403, "forbidden", "Accès réservé aux membres de l'équipe.");
        }
        const members = await equipeRepository.MembresEquipe(id);
        const pending = request.user.id === team.id_chef
            ? await equipeRepository.InvitationsEnAttenteEquipe(id)
            : null;
        return response.json({ data: teamDto(team, members, pending) });
    });

    router.patch("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "teamId");
        const team = await equipeRepository.getEquipeById(id);
        if (!team || team.dissoute_le) throw notFound("Équipe");
        if (team.id_chef !== request.user.id) {
            throw new ApiError(403, "forbidden", "Seul le chef peut modifier l'équipe.");
        }
        exactKeys(request.body, ["name", "mode"]);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const name = Object.hasOwn(request.body, "name")
            ? stringField(request.body, "name", { max: 50 })
            : null;
        const mode = Object.hasOwn(request.body, "mode")
            ? enumField(request.body, "mode", ["duo", "squad"])
            : null;
        await equipeRepository.ModifierEquipe(request.user.id, id, name, mode);
        const updated = await equipeRepository.getEquipeById(id);
        const members = await equipeRepository.MembresEquipe(id);
        return response.json({ data: teamDto(updated, members) });
    });

    router.delete("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "teamId");
        await equipeRepository.DissoudreEquipe(request.user.id, id);
        return response.status(204).end();
    });

    router.post("/:id/invitations", authenticated, async (request, response) => {
        const teamId = pathId(request.params.id, "teamId");
        exactKeys(request.body, ["username"], ["username"]);
        const username = stringField(request.body, "username", { min: 3, max: 50 });
        const id = await equipeRepository.Inviter(request.user.id, teamId, username);
        return response.status(201).json({ data: { id } });
    });

    router.delete("/:id/invitations/:invitationId", authenticated, async (request, response) => {
        const teamId = pathId(request.params.id, "teamId");
        const invitationId = pathId(request.params.invitationId, "invitationId");
        void teamId;
        await equipeRepository.AnnulerInvitation(request.user.id, invitationId);
        return response.status(204).end();
    });

    router.post("/:id/leave", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "teamId");
        await equipeRepository.QuitterEquipe(request.user.id, id);
        return response.status(204).end();
    });

    router.delete("/:id/members/:userId", authenticated, async (request, response) => {
        const teamId = pathId(request.params.id, "teamId");
        const userId = pathId(request.params.userId, "userId");
        await equipeRepository.RetirerMembre(request.user.id, teamId, userId);
        return response.status(204).end();
    });

    return router;
}
