import { Router } from "express";
import { authRequired, adminRequired } from "../middleware/auth.js";
import { ledgerEntryDto } from "../presenters.js";

export function createLedgerRouter({ ledgerRepository, userRepository, jwtSecret }) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/me", authenticated, async (request, response) => {
        const [balanceAurea, operations] = await Promise.all([
            ledgerRepository.SoldeUtilisateur(request.user.id),
            ledgerRepository.OperationsUtilisateur(request.user.id)
        ]);
        return response.json({
            data: {
                balanceAurea: Number(balanceAurea),
                operations: operations.map(ledgerEntryDto)
            }
        });
    });

    router.get("/", authenticated, adminRequired, async (request, response) => {
        const operations = await ledgerRepository.TousLesMouvements();
        return response.json({ data: operations.map(ledgerEntryDto) });
    });

    return router;
}
