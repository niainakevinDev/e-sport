import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { depositDto } from "../presenters.js";
import { adminRequired, authRequired } from "../middleware/auth.js";
import { exactKeys, pathId, positiveMoneyField, stringField, numberField } from "../validation.js";
import { paginatedResponse, paginationParams } from "../pagination.js";

export function createDepositsRouter({ depositRepository, userRepository, jwtSecret }) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", authenticated, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const status = request.query.status;
        if (status !== undefined && !["en_attente", "valide", "rejete"].includes(status)) {
            throw new ApiError(
                400,
                "invalid_status_filter",
                "status doit être 'en_attente', 'valide' ou 'rejete'."
            );
        }
        const result = request.user.role === "admin"
            ? await depositRepository.TousLesDepots({ page, limit, status })
            : await depositRepository.DepotsUtilisateur(
                request.user.id,
                { page, limit, status }
            );
        return response.json(paginatedResponse(
            result.items.map(depositDto),
            page,
            limit,
            result.total
        ));
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(
            request.body,
            ["reference", "amountAriary", "platformAccountId"],
            ["reference", "amountAriary", "platformAccountId"]
        );
        const id = await depositRepository.NouveauDepot({
            id_user: request.user.id,
            reference: stringField(request.body, "reference", { max: 50 }),
            montant_ar: positiveMoneyField(request.body, "amountAriary"),
            id_compte_plateforme: numberField(request.body, "platformAccountId", {
                min: 1,
                integer: true
            })
        });
        const deposit = await depositRepository.getDepotById(id);
        return response.status(201).json({ data: depositDto(deposit) });
    });

    router.post("/:id/validate", authenticated, adminRequired, async (request, response) => {
        const id = pathId(request.params.id, "depositId");
        await depositRepository.ValiderDepot(id, request.user.id);
        const deposit = await depositRepository.getDepotById(id);
        return response.json({ data: depositDto(deposit) });
    });

    router.post("/:id/reject", authenticated, adminRequired, async (request, response) => {
        const id = pathId(request.params.id, "depositId");
        await depositRepository.RejeterDepot(id, request.user.id);
        const deposit = await depositRepository.getDepotById(id);
        return response.json({ data: depositDto(deposit) });
    });

    router.get("/:id", authenticated, async (request, response) => {
        const deposit = await depositRepository.getDepotById(
            pathId(request.params.id, "depositId")
        );
        if (!deposit) throw notFound("Dépôt");
        if (request.user.role !== "admin" && deposit.id_user !== request.user.id) {
            throw new ApiError(403, "forbidden", "Ce dépôt appartient à un autre utilisateur.");
        }
        return response.json({ data: depositDto(deposit) });
    });

    return router;
}
