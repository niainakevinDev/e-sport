import { Router } from "express";
import { parameterDto } from "../presenters.js";

export function createParametersRouter({ parameterRepository }) {
    const router = Router();

    router.get("/", async (request, response) => {
        const parameters = await parameterRepository.TousLesParametres();
        return response.json({ data: parameters.map(parameterDto) });
    });

    router.get("/exchange-rate", async (request, response) => {
        const rate = await parameterRepository.getTauxActuel();
        return response.json({
            data: {
                currencyFrom: "AUREA",
                currencyTo: "ARIARY",
                ariaryPerAurea: Number(rate)
            }
        });
    });

    return router;
}
