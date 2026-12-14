import { Router } from "express";
import { Place } from "../../../Model/Place.js";
import { Transacteur } from "../../../Model/Transacteur.js";
import { TypeTournois } from "../../../Model/TypeTournois.js";
import { ApiError, notFound } from "../errors.js";
import {
    placeDto,
    platformAccountDto,
    tournamentTypeDto
} from "../presenters.js";
import { authRequired, adminRequired } from "../middleware/auth.js";
import {
    exactKeys,
    moneyField,
    numberField,
    pathId,
    stringField
} from "../validation.js";

export function createCatalogRouter({
    typeRepository,
    placeRepository,
    accountRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const admin = [authRequired(jwtSecret, userRepository), adminRequired];

    router.get("/tournament-types", async (request, response) => {
        const types = await typeRepository.TousLesTypesTournois();
        return response.json({ data: types.map(tournamentTypeDto) });
    });

    router.get("/tournament-types/:id", async (request, response) => {
        const type = await typeRepository.getTypeTournoisById(pathId(request.params.id));
        if (!type) throw notFound("Type de tournoi");
        return response.json({ data: tournamentTypeDto(type) });
    });

    router.post("/tournament-types", ...admin, async (request, response) => {
        exactKeys(
            request.body,
            ["label", "creationFeeAurea", "minEntryFeeAurea", "maxEntryFeeAurea"],
            ["label", "creationFeeAurea", "minEntryFeeAurea", "maxEntryFeeAurea"]
        );
        const type = new TypeTournois(
            null,
            stringField(request.body, "label", { max: 50 }),
            moneyField(request.body, "creationFeeAurea"),
            moneyField(request.body, "minEntryFeeAurea"),
            moneyField(request.body, "maxEntryFeeAurea")
        );
        const id = await typeRepository.NouveauTypeTournois(type);
        const created = await typeRepository.getTypeTournoisById(id);
        return response.status(201).json({ data: tournamentTypeDto(created) });
    });

    router.patch("/tournament-types/:id", ...admin, async (request, response) => {
        const allowed = [
            "label", "creationFeeAurea", "minEntryFeeAurea", "maxEntryFeeAurea"
        ];
        exactKeys(request.body, allowed);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const fields = {};
        if (Object.hasOwn(request.body, "label")) {
            fields.libelle = stringField(request.body, "label", { max: 50 });
        }
        if (Object.hasOwn(request.body, "creationFeeAurea")) {
            fields.frais_creation = moneyField(request.body, "creationFeeAurea");
        }
        if (Object.hasOwn(request.body, "minEntryFeeAurea")) {
            fields.frais_part_min = moneyField(request.body, "minEntryFeeAurea");
        }
        if (Object.hasOwn(request.body, "maxEntryFeeAurea")) {
            fields.frais_part_max = moneyField(request.body, "maxEntryFeeAurea");
        }
        const id = pathId(request.params.id);
        if (!await typeRepository.UpdateTypeTournois(id, fields)) {
            throw notFound("Type de tournoi");
        }
        const updated = await typeRepository.getTypeTournoisById(id);
        return response.json({ data: tournamentTypeDto(updated) });
    });

    router.delete("/tournament-types/:id", ...admin, async (request, response) => {
        const deleted = await typeRepository.DeleteTypeTournois(pathId(request.params.id));
        if (!deleted) throw notFound("Type de tournoi");
        return response.status(204).end();
    });

    router.get("/places", async (request, response) => {
        const places = await placeRepository.ToutesLesPlaces();
        return response.json({ data: places.map(placeDto) });
    });

    router.get("/places/:id", async (request, response) => {
        const place = await placeRepository.getPlaceById(pathId(request.params.id));
        if (!place) throw notFound("Place");
        return response.json({ data: placeDto(place) });
    });

    router.post("/places", ...admin, async (request, response) => {
        exactKeys(request.body, ["label", "prizePercentage"], ["label", "prizePercentage"]);
        const percentage = numberField(request.body, "prizePercentage", { min: Number.EPSILON });
        if (percentage > 100 || !/^\d+(?:\.\d{1,2})?$/.test(String(request.body.prizePercentage))) {
            throw new ApiError(400, "invalid_percentage", "Le pourcentage doit être compris entre 0 et 100.");
        }
        const place = new Place(
            null,
            stringField(request.body, "label", { max: 30 }),
            percentage
        );
        const id = await placeRepository.NouvellePlace(place);
        const created = await placeRepository.getPlaceById(id);
        return response.status(201).json({ data: placeDto(created) });
    });

    router.patch("/places/:id", ...admin, async (request, response) => {
        const allowed = ["label", "prizePercentage"];
        exactKeys(request.body, allowed);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const fields = {};
        if (Object.hasOwn(request.body, "label")) {
            fields.libelle = stringField(request.body, "label", { max: 30 });
        }
        if (Object.hasOwn(request.body, "prizePercentage")) {
            const value = numberField(request.body, "prizePercentage", { min: Number.EPSILON });
            if (value > 100 || !/^\d+(?:\.\d{1,2})?$/.test(String(request.body.prizePercentage))) {
                throw new ApiError(400, "invalid_percentage", "Le pourcentage doit être compris entre 0 et 100.");
            }
            fields.pourcentage_gain = value;
        }
        const id = pathId(request.params.id);
        if (!await placeRepository.UpdatePlace(id, fields)) throw notFound("Place");
        const updated = await placeRepository.getPlaceById(id);
        return response.json({ data: placeDto(updated) });
    });

    router.delete("/places/:id", ...admin, async (request, response) => {
        const deleted = await placeRepository.DeletePlace(pathId(request.params.id));
        if (!deleted) throw notFound("Place");
        return response.status(204).end();
    });

    router.get("/platform-accounts", async (request, response) => {
        const accounts = (await accountRepository.TousLesTransacteurs())
            .filter((account) => account.getEstActif());
        return response.json({ data: accounts.map(platformAccountDto) });
    });

    router.get("/platform-accounts/:id", async (request, response) => {
        const account = await accountRepository.getTransacteurParId(pathId(request.params.id));
        if (!account || !account.getEstActif()) throw notFound("Compte plateforme");
        return response.json({ data: platformAccountDto(account) });
    });

    router.post("/platform-accounts", ...admin, async (request, response) => {
        exactKeys(request.body, ["telephone", "holderName", "operator"], [
            "telephone", "holderName", "operator"
        ]);
        const account = new Transacteur(
            null,
            stringField(request.body, "telephone", { max: 20 }),
            stringField(request.body, "holderName", { max: 100 }),
            stringField(request.body, "operator", { max: 20 }),
            true
        );
        const id = await accountRepository.NouveauTransacteur(account);
        const created = await accountRepository.getTransacteurParId(id);
        return response.status(201).json({ data: platformAccountDto(created) });
    });

    router.patch("/platform-accounts/:id", ...admin, async (request, response) => {
        const allowed = ["telephone", "holderName", "operator", "active"];
        exactKeys(request.body, allowed);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const id = pathId(request.params.id);
        const current = await accountRepository.getTransacteurParId(id);
        if (!current) throw notFound("Compte plateforme");
        const active = Object.hasOwn(request.body, "active")
            ? request.body.active
            : current.getEstActif();
        if (typeof active !== "boolean") {
            throw new ApiError(400, "invalid_field", "active doit être un booléen.");
        }
        const updatedAccount = new Transacteur(
            id,
            Object.hasOwn(request.body, "telephone")
                ? stringField(request.body, "telephone", { max: 20 })
                : current.getTelephone(),
            Object.hasOwn(request.body, "holderName")
                ? stringField(request.body, "holderName", { max: 100 })
                : current.getNomTitulaire(),
            Object.hasOwn(request.body, "operator")
                ? stringField(request.body, "operator", { max: 20 })
                : current.getOperateur(),
            active
        );
        await accountRepository.ModifierTransacteur(updatedAccount);
        const updated = await accountRepository.getTransacteurParId(id);
        return response.json({ data: platformAccountDto(updated) });
    });

    router.delete("/platform-accounts/:id", ...admin, async (request, response) => {
        const deactivated = await accountRepository.supprimerTransacteur(
            pathId(request.params.id)
        );
        if (!deactivated) throw notFound("Compte plateforme");
        return response.status(204).end();
    });

    return router;
}
