import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { userDto } from "../presenters.js";
import { authRequired, adminRequired } from "../middleware/auth.js";
import { exactKeys, pathId, stringField } from "../validation.js";
import { paginatedResponse, paginationParams } from "../pagination.js";

export function createUsersRouter({ userRepository, jwtSecret }) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/me", authenticated, async (request, response) => {
        const user = await userRepository.getUtilisateurById(request.user.id);
        if (!user) throw notFound("Utilisateur");
        return response.json({ data: userDto(user) });
    });

    router.get("/me/stats", authenticated, async (request, response) => {
        const stats = await userRepository.StatistiquesUtilisateur(request.user.id);
        return response.json({ data: stats });
    });

    router.get("/me/tournaments", authenticated, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const role = request.query.role ?? "all";
        if (!["all", "created", "joined"].includes(role)) {
            throw new ApiError(
                400,
                "invalid_role_filter",
                "role doit être 'all', 'created' ou 'joined'."
            );
        }
        const status = request.query.status ?? null;
        if (status !== null && !["ouvert", "termine", "annule"].includes(status)) {
            throw new ApiError(
                400,
                "invalid_status_filter",
                "status doit être 'ouvert', 'termine' ou 'annule'."
            );
        }
        const result = await userRepository.HistoriqueTournoisUtilisateur(
            request.user.id,
            { role, status, page, limit }
        );
        const data = result.items.map((tournament) => ({
            id: tournament.id_tournoi,
            typeId: tournament.id_type,
            typeLabel: tournament.type_libelle,
            creatorId: tournament.id_createur,
            startAt: tournament.date_debut,
            entryFeeAurea: Number(tournament.frais_participation),
            maxParticipants: tournament.max_participants,
            participantCount: tournament.participant_count,
            status: tournament.statut,
            relationship: tournament.relationship,
            placeId: tournament.id_place,
            prizeAurea: tournament.gain_aurea == null
                ? null
                : Number(tournament.gain_aurea),
            creatorGainAurea: Number(tournament.gain_createur),
            platformCommissionAurea: Number(tournament.commission_plateforme),
            createdAt: tournament.created_at
        }));
        return response.json(paginatedResponse(data, page, limit, result.total));
    });

    router.get("/", authenticated, adminRequired, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const result = await userRepository.TousLesUtilisateurs({ page, limit });
        return response.json(paginatedResponse(
            result.items.map(userDto),
            page,
            limit,
            result.total
        ));
    });

    router.get("/:id", authenticated, adminRequired, async (request, response) => {
        const user = await userRepository.getUtilisateurById(pathId(request.params.id));
        if (!user) throw notFound("Utilisateur");
        return response.json({ data: userDto(user) });
    });

    router.patch(
        "/:id/role",
        authenticated,
        adminRequired,
        async (request, response) => {
            exactKeys(request.body, ["role"], ["role"]);
            const role = stringField(request.body, "role", { max: 20 });
            if (!["joueur", "admin"].includes(role)) {
                throw new ApiError(400, "invalid_role", "Le rôle doit être 'joueur' ou 'admin'.");
            }
            const id = pathId(request.params.id);
            const updated = await userRepository.UpdateRoleUtilisateur(id, role);
            if (!updated) throw notFound("Utilisateur");
            const user = await userRepository.getUtilisateurById(id);
            return response.json({ data: userDto(user) });
        }
    );

    router.patch(
        "/:id/status",
        authenticated,
        adminRequired,
        async (request, response) => {
            exactKeys(request.body, ["status"], ["status"]);
            const status = stringField(request.body, "status", { max: 20 });
            if (!["actif", "suspendu"].includes(status)) {
                throw new ApiError(
                    400,
                    "invalid_status",
                    "Le statut doit être 'actif' ou 'suspendu'."
                );
            }
            const id = pathId(request.params.id);
            const updated = status === "actif"
                ? await userRepository.ReprendreUtilisateur(id)
                : await userRepository.MettreEnPauseUtilisateur(id);
            if (!updated) throw notFound("Utilisateur");
            const user = await userRepository.getUtilisateurById(id);
            return response.json({ data: userDto(user) });
        }
    );

    return router;
}
