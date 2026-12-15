import { Router } from "express";
import { authRequired, adminRequired } from "../middleware/auth.js";
import { ledgerEntryDto } from "../presenters.js";
import { paginatedResponse, paginationMeta, paginationParams } from "../pagination.js";

export function createLedgerRouter({ ledgerRepository, userRepository, jwtSecret }) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/me", authenticated, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const [balanceAurea, result] = await Promise.all([
            ledgerRepository.SoldeUtilisateur(request.user.id),
            ledgerRepository.OperationsUtilisateur(request.user.id, { page, limit })
        ]);
        return response.json({
            data: {
                balanceAurea: Number(balanceAurea),
                operations: result.items.map(ledgerEntryDto),
                pagination: paginationMeta(page, limit, result.total)
            }
        });
    });

    router.get("/", authenticated, adminRequired, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const result = await ledgerRepository.TousLesMouvements({ page, limit });
        return response.json(paginatedResponse(
            result.items.map(ledgerEntryDto),
            page,
            limit,
            result.total
        ));
    });

    return router;
}
