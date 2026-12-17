import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { authRequired } from "../middleware/auth.js";
import { ffAccountDto } from "../presenters.js";
import { exactKeys, pathId, stringField } from "../validation.js";

export function createFfAccountsRouter({
    compteFfRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", authenticated, async (request, response) => {
        const accounts = await compteFfRepository.ComptesUtilisateur(request.user.id);
        return response.json({ data: accounts.map(ffAccountDto) });
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(request.body, ["gameId", "nickname"], ["gameId"]);
        const gameId = stringField(request.body, "gameId", { max: 50 });
        const nickname = Object.hasOwn(request.body, "nickname")
            ? stringField(request.body, "nickname", { max: 50 })
            : null;
        const id = await compteFfRepository.NouveauCompte(request.user.id, gameId, nickname);
        const created = await compteFfRepository.getCompteById(id);
        return response.status(201).json({ data: ffAccountDto(created) });
    });

    router.patch("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "accountId");
        exactKeys(request.body, ["gameId", "nickname"]);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const fields = {};
        if (Object.hasOwn(request.body, "gameId")) {
            fields.identifiant_ff = stringField(request.body, "gameId", { max: 50 });
        }
        if (Object.hasOwn(request.body, "nickname")) {
            fields.pseudo = stringField(request.body, "nickname", { max: 50 });
        }
        const updated = await compteFfRepository.ModifierCompte(id, request.user.id, fields);
        if (!updated) throw notFound("Compte Free Fire");
        const account = await compteFfRepository.getCompteById(id);
        return response.json({ data: ffAccountDto(account) });
    });

    router.delete("/:id", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "accountId");
        const deleted = await compteFfRepository.SupprimerCompte(id, request.user.id);
        if (!deleted) throw notFound("Compte Free Fire");
        return response.status(204).end();
    });

    router.post("/:id/primary", authenticated, async (request, response) => {
        const id = pathId(request.params.id, "accountId");
        await compteFfRepository.DefinirPrincipal(request.user.id, id);
        const account = await compteFfRepository.getCompteById(id);
        if (!account || account.id_user !== request.user.id) {
            throw notFound("Compte Free Fire");
        }
        return response.json({ data: ffAccountDto(account) });
    });

    return router;
}
