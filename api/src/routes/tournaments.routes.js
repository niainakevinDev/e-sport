import { Router } from "express";
import { Participe } from "../../../Model/Participe.js";
import { Tournois } from "../../../Model/Tournois.js";
import { ApiError, notFound } from "../errors.js";
import {
    participantDto,
    tournamentDto,
    winnerDto
} from "../presenters.js";
import { adminRequired, authRequired } from "../middleware/auth.js";
import {
    exactKeys,
    dateField,
    moneyField,
    numberField,
    pathId,
    stringField
} from "../validation.js";

export function createTournamentsRouter({
    tournamentRepository,
    participantRepository,
    winnerRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", async (request, response) => {
        const tournaments = await tournamentRepository.TousLesTournois();
        return response.json({ data: tournaments.map(tournamentDto) });
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(
            request.body,
            ["typeId", "startAt", "entryFeeAurea", "maxParticipants"],
            ["typeId", "startAt", "entryFeeAurea", "maxParticipants"]
        );
        const tournament = new Tournois(
            null,
            numberField(request.body, "typeId", { min: 1, integer: true }),
            request.user.id,
            dateField(request.body, "startAt"),
            moneyField(request.body, "entryFeeAurea"),
            numberField(request.body, "maxParticipants", { min: 2, integer: true })
        );
        const id = await tournamentRepository.NouveauTournois(tournament);
        const created = await tournamentRepository.getTournoisById(id);
        return response.status(201).json({ data: tournamentDto(created) });
    });

    router.get("/:id/participants", async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        const tournament = await tournamentRepository.getTournoisById(tournamentId);
        if (!tournament) throw notFound("Tournoi");
        const participants = await participantRepository.ParticipantsDuTournois(tournamentId);
        return response.json({ data: participants.map(participantDto) });
    });

    router.post("/:id/participants", authenticated, async (request, response) => {
        const tournamentId = pathId(request.params.id, "tournamentId");
        exactKeys(request.body, ["gameAccountId"], ["gameAccountId"]);
        const participant = new Participe(
            request.user.id,
            tournamentId,
            stringField(request.body, "gameAccountId", { max: 50 })
        );
        await participantRepository.NouveauParticipant(participant);
        const created = await participantRepository.getParticipationAUnTournois(
            request.user.id,
            tournamentId
        );
        return response.status(201).json({ data: participantDto(created) });
    });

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
