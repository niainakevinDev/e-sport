import express from "express";
import { errorHandler, notFound } from "./errors.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createUsersRouter } from "./routes/users.routes.js";
import { createTournamentsRouter } from "./routes/tournaments.routes.js";
import { createDepositsRouter } from "./routes/deposits.routes.js";
import { createWithdrawalsRouter } from "./routes/withdrawals.routes.js";
import { createLedgerRouter } from "./routes/ledger.routes.js";
import { createCatalogRouter } from "./routes/catalog.routes.js";
import { createParametersRouter } from "./routes/parameters.routes.js";
import { createSubscriptionsRouter } from "./routes/subscriptions.routes.js";
import { createAdminRouter } from "./routes/admin.routes.js";
import { createFfAccountsRouter } from "./routes/ff-accounts.routes.js";
import { createTeamsRouter } from "./routes/teams.routes.js";
import { createTeamInvitationsRouter } from "./routes/team-invitations.routes.js";
import { createNotificationsRouter } from "./routes/notifications.routes.js";

export function createApp({ repositories, jwtSecret, checkDatabase }) {
    if (typeof jwtSecret !== "string" || Buffer.byteLength(jwtSecret) < 32) {
        throw new Error("JWT_SECRET doit contenir au moins 32 octets.");
    }

    const app = express();
    const allowedOrigins = new Set(
        (process.env.CORS_ORIGINS ?? "")
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean)
    );
    app.disable("x-powered-by");
    app.use((request, response, next) => {
        response.set({
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer"
        });
        const origin = request.get("origin");
        if (origin && allowedOrigins.has(origin)) {
            response.set({
                "Access-Control-Allow-Origin": origin,
                "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
                "Access-Control-Allow-Headers": "Authorization, Content-Type"
            });
            response.vary("Origin");
        }
        if (request.method === "OPTIONS") {
            return response.status(204).end();
        }
        next();
    });
    app.use(express.json({ limit: "1mb", strict: true }));

    app.get("/health", async (request, response) => {
        await checkDatabase();
        return response.json({ data: { status: "ok", database: "connected" } });
    });

    app.get("/api/v1", (request, response) => response.json({
        data: {
            name: "e-sport API",
            version: "v1",
            routes: [
                "/api/v1/auth",
                "/api/v1/users",
                "/api/v1/tournaments",
                "/api/v1/deposits",
                "/api/v1/withdrawals",
                "/api/v1/ledger",
                "/api/v1/catalog",
                "/api/v1/parameters",
                "/api/v1/subscriptions",
                "/api/v1/admin",
                "/api/v1/ff-accounts",
                "/api/v1/teams",
                "/api/v1/team-invitations",
                "/api/v1/notifications"
            ]
        }
    }));

    app.use("/api/v1/auth", createAuthRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/users", createUsersRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/tournaments", createTournamentsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/deposits", createDepositsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/withdrawals", createWithdrawalsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/ledger", createLedgerRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/catalog", createCatalogRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/parameters", createParametersRouter(repositories));
    app.use("/api/v1/subscriptions", createSubscriptionsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/admin", createAdminRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/ff-accounts", createFfAccountsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/teams", createTeamsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/team-invitations", createTeamInvitationsRouter({
        ...repositories,
        jwtSecret
    }));
    app.use("/api/v1/notifications", createNotificationsRouter({
        ...repositories,
        jwtSecret
    }));

    app.use((request, response, next) => next(notFound("Route")));
    app.use(errorHandler);
    return app;
}
