import { Router } from "express";
import { PlanAbonnement } from "../../../Model/PlanAbonnement.js";
import { ApiError, notFound } from "../errors.js";
import {
    quotaDto,
    subscriptionDto,
    subscriptionPlanDto
} from "../presenters.js";
import { adminRequired, authRequired } from "../middleware/auth.js";
import { paginatedResponse, paginationParams } from "../pagination.js";
import {
    exactKeys,
    moneyField,
    numberField,
    pathId,
    stringField
} from "../validation.js";

const QUOTA_PERIODS = ["jour", "semaine", "mois"];

export function createSubscriptionsRouter({
    planRepository,
    subscriptionRepository,
    userRepository,
    jwtSecret
}) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);
    const admin = [authenticated, adminRequired];

    router.get("/plans", async (request, response) => {
        const plans = await planRepository.TousLesPlans({ actifsSeulement: true });
        const data = await Promise.all(plans.map(async (plan) => (
            subscriptionPlanDto(
                plan,
                await planRepository.QuotasPlan(plan.getIdPlan())
            )
        )));
        return response.json({ data });
    });

    router.get("/plans/:id", async (request, response) => {
        const id = pathId(request.params.id, "planId");
        const plan = await planRepository.getPlanById(id);
        if (!plan || !plan.getEstActif()) throw notFound("Plan d'abonnement");
        const quotas = await planRepository.QuotasPlan(id);
        return response.json({ data: subscriptionPlanDto(plan, quotas) });
    });

    router.post("/plans", ...admin, async (request, response) => {
        exactKeys(
            request.body,
            ["code", "label", "durationDays", "priceAurea"],
            ["code", "label", "durationDays", "priceAurea"]
        );
        const code = stringField(request.body, "code", { max: 30 });
        if (!/^[a-zA-Z0-9_-]+$/.test(code)) {
            throw new ApiError(
                400,
                "invalid_plan_code",
                "Le code du plan ne doit contenir que lettres, chiffres, '_' ou '-'."
            );
        }
        const plan = new PlanAbonnement(
            null,
            code,
            stringField(request.body, "label", { max: 100 }),
            numberField(request.body, "durationDays", { min: 1, integer: true }),
            moneyField(request.body, "priceAurea"),
            true
        );
        const id = await planRepository.NouveauPlan(plan);
        const created = await planRepository.getPlanById(id);
        return response.status(201).json({
            data: subscriptionPlanDto(created, [])
        });
    });

    router.patch("/plans/:id", ...admin, async (request, response) => {
        const id = pathId(request.params.id, "planId");
        const plan = await planRepository.getPlanById(id);
        if (!plan) throw notFound("Plan d'abonnement");

        const allowed = ["code", "label", "durationDays", "priceAurea", "active"];
        exactKeys(request.body, allowed);
        if (!Object.keys(request.body).length) {
            throw new ApiError(400, "empty_update", "Au moins un champ est requis.");
        }
        const fields = {};
        if (Object.hasOwn(request.body, "code")) {
            fields.code = stringField(request.body, "code", { max: 30 });
            if (!/^[a-zA-Z0-9_-]+$/.test(fields.code)) {
                throw new ApiError(400, "invalid_plan_code", "Code de plan invalide.");
            }
        }
        if (Object.hasOwn(request.body, "label")) {
            fields.libelle = stringField(request.body, "label", { max: 100 });
        }
        if (Object.hasOwn(request.body, "durationDays")) {
            fields.duree_jours = numberField(request.body, "durationDays", {
                min: 1,
                integer: true
            });
        }
        if (Object.hasOwn(request.body, "priceAurea")) {
            fields.prix_aurea = moneyField(request.body, "priceAurea");
        }
        if (Object.hasOwn(request.body, "active")) {
            if (typeof request.body.active !== "boolean") {
                throw new ApiError(400, "invalid_field", "active doit être un booléen.");
            }
            fields.est_actif = request.body.active;
        }

        if (!await planRepository.ModifierPlan(id, fields)) throw notFound("Plan d'abonnement");
        const updated = await planRepository.getPlanById(id);
        const quotas = await planRepository.QuotasPlan(id);
        return response.json({ data: subscriptionPlanDto(updated, quotas) });
    });

    router.put("/plans/:id/quotas/:typeId", ...admin, async (request, response) => {
        exactKeys(request.body, ["creations", "period"], ["creations", "period"]);
        const planId = pathId(request.params.id, "planId");
        const typeId = pathId(request.params.typeId, "tournamentTypeId");
        const creations = numberField(request.body, "creations", { min: 0, integer: true });
        const period = stringField(request.body, "period", { max: 15 });
        if (!QUOTA_PERIODS.includes(period)) {
            throw new ApiError(
                400,
                "invalid_period",
                "La période doit être 'jour', 'semaine' ou 'mois'."
            );
        }
        if (!await planRepository.getPlanById(planId)) throw notFound("Plan d'abonnement");
        await planRepository.EnregistrerQuota(planId, typeId, creations, period);
        const quota = await planRepository.getQuota(planId, typeId);
        return response.json({ data: quotaDto(quota) });
    });

    router.delete(
        "/plans/:id/quotas/:typeId",
        ...admin,
        async (request, response) => {
            const planId = pathId(request.params.id, "planId");
            const typeId = pathId(request.params.typeId, "tournamentTypeId");
            const deleted = await planRepository.SupprimerQuota(planId, typeId);
            if (!deleted) throw notFound("Quota");
            return response.status(204).end();
        }
    );

    router.get("/me", authenticated, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const result = await subscriptionRepository.HistoriqueUtilisateur(
            request.user.id,
            { page, limit }
        );
        return response.json(paginatedResponse(
            result.items.map(subscriptionDto),
            page,
            limit,
            result.total
        ));
    });

    router.get("/me/summary", authenticated, async (request, response) => {
        const summary = await subscriptionRepository.ResumeUtilisateur(request.user.id);
        return response.json({ data: summary });
    });

    router.get("/", ...admin, async (request, response) => {
        const { page, limit } = paginationParams(request.query);
        const result = await subscriptionRepository.TousLesAbonnements({ page, limit });
        return response.json(paginatedResponse(
            result.items.map(subscriptionDto),
            page,
            limit,
            result.total
        ));
    });

    router.post("/", authenticated, async (request, response) => {
        exactKeys(request.body, ["planId"], ["planId"]);
        const planId = numberField(request.body, "planId", { min: 1, integer: true });
        const id = await subscriptionRepository.Souscrire(request.user.id, planId);
        const subscription = await subscriptionRepository.getAbonnementById(id);
        if (!subscription) {
            throw new Error("L'abonnement créé n'a pas été retrouvé.");
        }
        return response.status(201).json({
            data: subscriptionDto(subscription)
        });
    });

    return router;
}
