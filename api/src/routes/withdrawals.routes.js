import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { withdrawalDto } from "../presenters.js";
import { adminRequired, authRequired } from "../middleware/auth.js";
import { paginatedResponse, paginationParams } from "../pagination.js";
import {
    exactKeys,
    numberField,
    pathId,
    positiveMoneyField,
    stringField
} from "../validation.js";

export function createWithdrawalsRouter({
    withdrawalRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/", authenticated, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const status = request.query.status;
        if (status !== undefined && !["en_attente", "effectue", "rejete"].includes(status)) {
            throw new ApiError(
                400,
                "invalid_status_filter",
                "status doit être 'en_attente', 'effectue' ou 'rejete'."
            );
        }
        const result = request.user.role === "admin"
            ? await withdrawalRepository.TousLesRetraits({ page, limit, status })
            : await withdrawalRepository.RetraitsUtilisateur(
                request.user.id,
                { page, limit, status }
            );
        return response.json(paginatedResponse(
            result.items.map(withdrawalDto),
            page,
            limit,
            result.total
        ));
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(
            request.body,
            ["amountAurea", "recipientPhone", "recipientOperator"],
            ["amountAurea", "recipientPhone", "recipientOperator"]
        );
        const id = await withdrawalRepository.NouveauRetrait({
            id_user: request.user.id,
            montant_aurea: positiveMoneyField(request.body, "amountAurea"),
            telephone_destinataire: stringField(request.body, "recipientPhone", { max: 20 }),
            operateur_destinataire: stringField(request.body, "recipientOperator", { max: 20 })
        });
        const withdrawal = await withdrawalRepository.getRetraitById(id);
        return response.status(201).json({ data: withdrawalDto(withdrawal) });
    });

    router.post("/:id/confirm", authenticated, adminRequired, async (request, response) => {
        exactKeys(
            request.body,
            ["platformAccountId", "paymentReference"],
            ["platformAccountId", "paymentReference"]
        );
        const id = pathId(request.params.id, "withdrawalId");
        await withdrawalRepository.ValiderRetrait(
            id,
            request.user.id,
            numberField(request.body, "platformAccountId", { min: 1, integer: true }),
            stringField(request.body, "paymentReference", { max: 50 })
        );
        const withdrawal = await withdrawalRepository.getRetraitById(id);
        return response.json({ data: withdrawalDto(withdrawal) });
    });

    router.post("/:id/reject", authenticated, adminRequired, async (request, response) => {
        const id = pathId(request.params.id, "withdrawalId");
        await withdrawalRepository.RejeterRetrait(id, request.user.id);
        const withdrawal = await withdrawalRepository.getRetraitById(id);
        return response.json({ data: withdrawalDto(withdrawal) });
    });

    router.get("/:id", authenticated, async (request, response) => {
        const withdrawal = await withdrawalRepository.getRetraitById(
            pathId(request.params.id, "withdrawalId")
        );
        if (!withdrawal) throw notFound("Retrait");
        if (request.user.role !== "admin" && withdrawal.id_user !== request.user.id) {
            throw new ApiError(403, "forbidden", "Ce retrait appartient à un autre utilisateur.");
        }
        return response.json({ data: withdrawalDto(withdrawal) });
    });

    return router;
}
