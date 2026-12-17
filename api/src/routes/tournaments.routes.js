import { Router } from "express";
import { Participe } from "../../../Model/Participe.js";
import { Tournois } from "../../../Model/Tournois.js";
import { ApiError, notFound } from "../errors.js";
import {
    participantDto,
    tournamentDto,
    winnerDto,
    announcementDto
} from "../presenters.js";
import { adminRequired, authRequired } from "../middleware/auth.js";
import { paginatedResponse, paginationParams } from "../pagination.js";
import {
    exactKeys,
    dateField,
    enumField,
    moneyField,
    numberField,
    pathId,
    stringField
} from "../validation.js";

export function createTournamentsRouter({
    tournamentRepository,
    participantRepository,
    winnerRepository,
    announcementRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const status = request.query.status;
        if (status !== undefined && !["ouvert", "termine", "annule"].includes(status)) {
            throw new ApiError(
                400,
                "invalid_status_filter",
                "status doit être 'ouvert', 'termine' ou 'annule'."
            );
        }
        const typeId = request.query.typeId === undefined
            ? undefined
            : pathId(request.query.typeId, "typeId");
        const result = await tournamentRepository.TousLesTournois({
            page,
            limit,
            status,
            typeId
        });
        return response.json(paginatedResponse(
            result.items.map(tournamentDto),
            page,
            limit,
            result.total
        ));
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(
            request.body,
            ["typeId", "startAt", "entryFeeAurea", "maxParticipants", "mode"],
            ["typeId", "startAt", "entryFeeAurea", "maxParticipants"]
        );
        const mode = Object.hasOwn(request.body, "mode")
            ? enumField(request.body, "mode", ["solo", "duo", "squad"])
            : "solo";
        const tournament = new Tournois(
            null,
            numberField(request.body, "typeId", { min: 1, integer: true }),
            request.user.id,
            dateField(request.body, "startAt"),
            moneyField(request.body, "entryFeeAurea"),
            numberField(request.body, "maxParticipants", { min: 2, integer: true })
        );
        const id = await tournamentRepository.NouveauTournois(tournament, mode);
        const created = await tournamentRepository.getTournoisById(id);
        return response.status(201).json({ data: tournamentDto(created) });
    });

    router.get("/:id/participants", async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        const tournament = await tournamentRepository.getTournoisById(tournamentId);
        if (!tournament) throw notFound("Tournoi");
        const { page, limit } = paginationParams(request.query);
        const result = await participantRepository.ParticipantsDuTournois(
            tournamentId,
            { page, limit }
        );
        return response.json(paginatedResponse(
            result.items.map(participantDto),
            page,
            limit,
            result.total
        ));
    });

    router.post("/:id/participants", authenticated, async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        await participantRepository.NouveauParticipant(request.user.id, tournamentId);
        const created = await participantRepository.getParticipationAUnTournois(
            request.user.id,
            tournamentId
        );
        return response.status(201).json({ data: participantDto(created) });
    });

    router.post("/:id/teams", authenticated, async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        exactKeys(request.body, ["teamId"], ["teamId"]);
        const teamId = numberField(request.body, "teamId", { min: 1, integer: true });
        const players = await participantRepository.InscrireEquipe(
            request.user.id,
            tournamentId,
            teamId
        );
        return response.status(201).json({
            data: { teamId, players: Number(players) }
        });
    });

    router.put(
        "/:id/results/teams/:teamId",
        authenticated,
        adminRequired,
        async (request, response) => {
            const tournamentId = pathId(request.params.id, "tournamentId");
            const teamId = pathId(request.params.teamId, "teamId");
            exactKeys(request.body, ["placeId"], ["placeId"]);
            const placeId = numberField(request.body, "placeId", { min: 1, integer: true });
            await winnerRepository.AttribuerPlaceEquipe(tournamentId, teamId, placeId);
            return response.status(204).end();
        }
    );

    router.get("/:id/winners", async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        const tournament = await tournamentRepository.getTournoisById(tournamentId);
        if (!tournament) throw notFound("Tournoi");
        const winners = await winnerRepository.TousGagnantsDuTournois(tournamentId);
        return response.json({
            data: winners.map((winner) => ({
                userId: winner.id_user,
                tournamentId: winner.id_tournoi,
                placeId: winner.id_place,
                prizeAurea: winner.gain_aurea == null ? null : Number(winner.gain_aurea)
            }))
        });
    });

    router.put(
        "/:id/results/:userId",
        authenticated,
        adminRequired,
        async (request, response) => {
            const tournamentId = pathId(request.params.id, "tournamentId");
            const userId = pathId(request.params.userId, "userId");
            exactKeys(request.body, ["placeId"], ["placeId"]);
            const placeId = numberField(request.body, "placeId", { min: 1, integer: true });
            await winnerRepository.AttribuerPlace(tournamentId, userId, placeId);
            return response.status(204).end();
        }
    );

    router.post(
        "/:id/finish",
        authenticated,
        adminRequired,
        async (request, response) => {
            const id = pathId(request.params.id, "tournamentId");
            await tournamentRepository.TerminerTournois(id);
            return response.json({ data: { id, status: "termine" } });
        }
    );

    router.post(
        "/:id/cancel",
        authenticated,
        adminRequired,
        async (request, response) => {
            const id = pathId(request.params.id, "tournamentId");
            await tournamentRepository.AnnulerTournois(id);
            return response.json({ data: { id, status: "annule" } });
        }
    );

    router.post("/:id/announcements", authenticated, async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        exactKeys(
            request.body,
            ["message", "matchAt", "roomId", "roomPassword", "visibleAt"],
            ["message"]
        );
        const message = stringField(request.body, "message", { max: 500 });
        const matchAt = Object.hasOwn(request.body, "matchAt")
            ? dateField(request.body, "matchAt")
            : null;
        const roomId = Object.hasOwn(request.body, "roomId")
            ? stringField(request.body, "roomId", { max: 30 })
            : null;
        const roomPassword = Object.hasOwn(request.body, "roomPassword")
            ? stringField(request.body, "roomPassword", { max: 30 })
            : null;
        const visibleAt = Object.hasOwn(request.body, "visibleAt")
            ? dateField(request.body, "visibleAt")
            : null;
        const id = await announcementRepository.Envoyer(
            request.user.id,
            tournamentId,
            { message, matchAt, roomId, roomPassword, visibleAt }
        );
        return response.status(201).json({ data: { id } });
    });

    router.get("/:id/announcements", authenticated, async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        const tournament = await tournamentRepository.getTournoisById(tournamentId);
        if (!tournament) throw notFound("Tournoi");
        if (
            request.user.role !== "admin" &&
            tournament.getIdCreateur() !== request.user.id
        ) {
            const participation =
                await participantRepository.getParticipationAUnTournois(
                    request.user.id,
                    tournamentId
                );
            if (!participation) {
                throw new ApiError(
                    403,
                    "forbidden",
                    "Les annonces sont réservées aux participants."
                );
            }
        }
        const announcements = await announcementRepository.AnnoncesTournoi(
            request.user.id,
            tournamentId
        );
        return response.json({ data: announcements.map(announcementDto) });
    });

    router.patch("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "tournamentId");
        const tournament = await tournamentRepository.getTournoisById(id);
        if (!tournament) throw notFound("Tournoi");
        if (
            request.user.role !== "admin" &&
            tournament.getIdCreateur() !== request.user.id
        ) {
            throw new ApiError(403, "forbidden", "Seul le créateur du tournoi peut le modifier.");
        }
        if (tournament.getStatut() !== "ouvert") {
            throw new ApiError(409, "tournament_closed", "Le tournoi n'est plus modifiable.");
        }

        const allowed = ["typeId", "startAt", "entryFeeAurea", "maxParticipants"];
        exactKeys(request.body, allowed);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const fields = {};
        if (Object.hasOwn(request.body, "typeId")) {
            fields.id_type = numberField(request.body, "typeId", { min: 1, integer: true });
        }
        if (Object.hasOwn(request.body, "startAt")) {
            fields.date_debut = dateField(request.body, "startAt");
        }
        if (Object.hasOwn(request.body, "entryFeeAurea")) {
            fields.frais_participation = moneyField(request.body, "entryFeeAurea");
        }
        if (Object.hasOwn(request.body, "maxParticipants")) {
            fields.max_participants = numberField(request.body, "maxParticipants", {
                min: 2,
                integer: true
            });
        }

        // Règles liées aux inscriptions déjà enregistrées :
        //  - le type et les frais sont figés dès le premier participant
        //    (les joueurs ont payé le montant en vigueur à leur inscription,
        //    et la cagnotte / les remboursements utilisent les frais actuels) ;
        //  - le nombre maximum ne peut pas descendre sous le nombre d'inscrits.
        // Le trigger SQL applique les mêmes règles (filet de sécurité).
        const touchesFees =
            Object.hasOwn(fields, "id_type") ||
            Object.hasOwn(fields, "frais_participation");
        const touchesMax = Object.hasOwn(fields, "max_participants");
        if (touchesFees || touchesMax) {
            const participants = await participantRepository.ParticipantsDuTournois(id);
            if (touchesFees && participants.length > 0) {
                throw new ApiError(
                    409,
                    "tournament_has_participants",
                    "Le type et les frais ne sont plus modifiables : des joueurs sont déjà inscrits."
                );
            }
            if (touchesMax && fields.max_participants < participants.length) {
                throw new ApiError(
                    409,
                    "max_participants_too_low",
                    `Le nombre maximum ne peut pas être inférieur au nombre d'inscrits (${participants.length}).`
                );
            }
        }

        await tournamentRepository.UpdateTournois(id, fields);
        const updated = await tournamentRepository.getTournoisById(id);
        return response.json({ data: tournamentDto(updated) });
    });

    router.get("/:id", async (request, response) => {
        const tournament = await tournamentRepository.getTournoisById(
            pathId(request.params.id, "tournamentId")
        );
        if (!tournament) throw notFound("Tournoi");
        return response.json({ data: tournamentDto(tournament) });
    });

    return router;
}