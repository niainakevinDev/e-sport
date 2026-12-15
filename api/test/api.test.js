import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { Depot } from "../../Model/Depot.js";
import { Abonnement } from "../../Model/Abonnement.js";
import { Utilisateur } from "../../Model/Utilisateur.js";
import { createApp } from "../src/app.js";
import { hashPassword, verifyPassword } from "../../Repository/PasswordUtils.js";

const JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";

function createTestApp() {
    const users = new Map();
    let nextUserId = 1;
    let nextDepositId = 1;
    let lastDepositInput;

    const userRepository = {
        async NouveauUtilisateur(input) {
            const passwordHash = await hashPassword(input.getPasswordHash());
            const user = new Utilisateur(
                nextUserId++,
                input.getUsername(),
                input.getEmail(),
                passwordHash,
                input.getUsername() === "admin-player" ? "admin" : "joueur",
                "actif",
                new Date(),
                0
            );
            users.set(user.getIdUser(), user);
            return user.getIdUser();
        },
        async getUtilisateurById(id) {
            return users.get(Number(id)) ?? null;
        },
        async getUtilisateurByPseudo(username) {
            return [...users.values()].find((user) => user.getUsername() === username) ?? null;
        },
        async TousLesUtilisateurs() {
            return { items: [...users.values()], total: users.size };
        },
        async StatistiquesUtilisateur() {
            return {
                tournamentsCreated: 2,
                tournamentsJoined: 4,
                podiumFinishes: 1,
                totalEarnedAurea: 25,
                balanceAurea: 40,
                openTournamentsCreated: 1,
                hasActiveSubscription: true
            };
        },
        async HistoriqueTournoisUtilisateur() {
            return { items: [], total: 23 };
        },
        async UpdateRoleUtilisateur() { return true; },
        async ReprendreUtilisateur() { return true; },
        async MettreEnPauseUtilisateur() { return true; }
    };

    const authRepository = {
        async Authentification(credentials) {
            const user = await userRepository.getUtilisateurByPseudo(
                credentials.getUsername()
            );
            if (!user) return false;
            return (await verifyPassword(
                credentials.getPasswordHash(),
                user.getPasswordHash()
            )).valid;
        }
    };

    const depositRepository = {
        async NouveauDepot(input) {
            lastDepositInput = input;
            return nextDepositId++;
        },
        async getDepotById(id) {
            return new Depot(
                Number(id),
                lastDepositInput.reference,
                lastDepositInput.montant_ar,
                1000,
                lastDepositInput.montant_ar / 1000,
                lastDepositInput.id_user,
                null,
                lastDepositInput.id_compte_plateforme,
                "en_attente",
                new Date(),
                null
            );
        },
        async DepotsUtilisateur() { return []; },
        async TousLesDepots() { return []; },
        async ValiderDepot() {},
        async RejeterDepot() {}
    };

    let nextSubscriptionId = 1;
    const subscriptions = new Map();
    const subscriptionRepository = {
        async Souscrire(userId, planId) {
            const id = nextSubscriptionId++;
            subscriptions.set(id, new Abonnement(
                id,
                userId,
                planId,
                new Date(),
                new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                5,
                "actif",
                new Date(),
                "standard",
                "Standard"
            ));
            return id;
        },
        async getAbonnementById(id) { return subscriptions.get(Number(id)) ?? null; },
        async HistoriqueUtilisateur(userId) {
            return [...subscriptions.values()].filter((item) => item.getIdUser() === userId);
        },
        async ResumeUtilisateur() {
            return {
                subscription: {
                    id: 1,
                    planCode: "standard",
                    planLabel: "Standard",
                    startsAt: "2025-01-01T00:00:00.000Z",
                    expiresAt: "2025-02-01T00:00:00.000Z",
                    status: "actif"
                },
                daysRemaining: 3,
                secondsRemaining: 259200,
                quotas: [{
                    tournamentTypeId: 1,
                    period: "semaine",
                    creationsAllowed: 5,
                    creationsUsed: 2,
                    creationsRemaining: 3
                }]
            };
        },
        async TousLesAbonnements() { return [...subscriptions.values()]; }
    };

    const adminDashboardRepository = {
        async Resume() {
            return {
                users: { total: 10, active: 9, suspended: 1 },
                tournaments: {
                    total: 8,
                    open: 2,
                    finished: 5,
                    cancelled: 1,
                    participants: 30
                },
                deposits: { pending: 1, validatedAriary: 1000, validatedAurea: 10 },
                withdrawals: { pending: 2, paidAurea: 5, paidAriary: 500 },
                subscriptions: { active: 4, scheduled: 1 },
                finance: {
                    creatorRewardsAurea: 20,
                    platformCommissionAurea: 10,
                    usersBalanceTotalAurea: 100
                }
            };
        }
    };

    const emptyRepository = new Proxy({}, {
        get: () => async () => []
    });

    const app = createApp({
        jwtSecret: JWT_SECRET,
        checkDatabase: async () => {},
        repositories: {
            userRepository,
            authRepository,
            subscriptionRepository,
            adminDashboardRepository,
            planRepository: emptyRepository,
            depositRepository,
            tournamentRepository: emptyRepository,
            participantRepository: emptyRepository,
            winnerRepository: emptyRepository,
            withdrawalRepository: emptyRepository,
            ledgerRepository: emptyRepository,
            typeRepository: emptyRepository,
            placeRepository: emptyRepository,
            accountRepository: emptyRepository,
            parameterRepository: emptyRepository
        }
    });
    return app;
}

async function withServer(app, run) {
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    try {
        await run(`http://127.0.0.1:${address.port}`);
    } finally {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
}

async function registerAndGetToken(baseUrl, username = "test-player") {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            username,
            email: `${username}@example.test`,
            password: "a-secure-test-password"
        })
    });
    assert.equal(response.status, 201);
    const { data } = await response.json();
    assert.equal(data.user.username, username);
    assert.equal(Object.hasOwn(data.user, "passwordHash"), false);
    return data.token;
}

test("register, login and authenticate without exposing a password", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const token = await registerAndGetToken(baseUrl);
        const profileResponse = await fetch(`${baseUrl}/api/v1/users/me`, {
            headers: { authorization: `Bearer ${token}` }
        });

        test("returns the authenticated player's subscription summary, stats and paginated history", async () => {
            await withServer(createTestApp(), async (baseUrl) => {
                const token = await registerAndGetToken(baseUrl);
                const headers = { authorization: `Bearer ${token}` };

                const summaryResponse = await fetch(
                    `${baseUrl}/api/v1/subscriptions/me/summary`,
                    { headers }
                );
                assert.equal(summaryResponse.status, 200);
                const summary = (await summaryResponse.json()).data;
                assert.equal(summary.daysRemaining, 3);
                assert.equal(summary.quotas[0].creationsRemaining, 3);

                const statsResponse = await fetch(`${baseUrl}/api/v1/users/me/stats`, { headers });
                assert.equal(statsResponse.status, 200);
                assert.equal((await statsResponse.json()).data.tournamentsJoined, 4);

                const historyResponse = await fetch(
                    `${baseUrl}/api/v1/users/me/tournaments?page=2&limit=10&role=joined`,
                    { headers }
                );
                assert.equal(historyResponse.status, 200);
                const history = await historyResponse.json();
                assert.deepEqual(history.data, []);
                assert.deepEqual(history.pagination, {
                    page: 2,
                    limit: 10,
                    total: 23,
                    totalPages: 3,
                    hasPrevious: true,
                    hasNext: true
                });
            });
        });

        test("validates pagination and protects the admin dashboard", async () => {
            await withServer(createTestApp(), async (baseUrl) => {
                const token = await registerAndGetToken(baseUrl);
                const invalidPage = await fetch(
                    `${baseUrl}/api/v1/tournaments?page=0`,
                    { headers: { authorization: `Bearer ${token}` } }
                );
                assert.equal(invalidPage.status, 400);
                const invalidLimit = await fetch(`${baseUrl}/api/v1/tournaments?limit=101`);
                assert.equal(invalidLimit.status, 400);

                const forbidden = await fetch(
                    `${baseUrl}/api/v1/admin/dashboard`,
                    { headers: { authorization: `Bearer ${token}` } }
                );
                assert.equal(forbidden.status, 403);

                const adminToken = await registerAndGetToken(baseUrl, "admin-player");
                const dashboardResponse = await fetch(
                    `${baseUrl}/api/v1/admin/dashboard`,
                    { headers: { authorization: `Bearer ${adminToken}` } }
                );
                assert.equal(dashboardResponse.status, 200);
                assert.equal(
                    (await dashboardResponse.json()).data.finance.platformCommissionAurea,
                    10
                );
            });
        });
        assert.equal(profileResponse.status, 200);
        const profile = await profileResponse.json();
        assert.equal(profile.data.username, "test-player");
        assert.equal(Object.hasOwn(profile.data, "passwordHash"), false);

        const loginResponse = await fetch(`${baseUrl}/api/v1/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                username: "test-player",
                password: "a-secure-test-password"
            })
        });
        assert.equal(loginResponse.status, 200);
        assert.ok((await loginResponse.json()).data.token);
    });
});

test("protects private routes and rejects non-admin access", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const anonymous = await fetch(`${baseUrl}/api/v1/users/me`);
        assert.equal(anonymous.status, 401);

        const token = await registerAndGetToken(baseUrl);
        const adminRoute = await fetch(`${baseUrl}/api/v1/users`, {
            headers: { authorization: `Bearer ${token}` }
        });
        assert.equal(adminRoute.status, 403);
    });
});

test("creates a deposit for the authenticated user through the repository", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const token = await registerAndGetToken(baseUrl);
        const response = await fetch(`${baseUrl}/api/v1/deposits`, {
            method: "POST",
            headers: {
                authorization: `Bearer ${token}`,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                reference: "PAY-TEST-1",
                amountAriary: 10000,
                platformAccountId: 1
            })
        });
        assert.equal(response.status, 201);
        const { data } = await response.json();
        assert.equal(data.reference, "PAY-TEST-1");
        assert.equal(data.userId, 1);
    });
});

test("subscribes the authenticated user using the subscription repository", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const token = await registerAndGetToken(baseUrl);
        const response = await fetch(`${baseUrl}/api/v1/subscriptions`, {
            method: "POST",
            headers: {
                authorization: `Bearer ${token}`,
                "content-type": "application/json"
            },
            body: JSON.stringify({ planId: 2 })
        });
        assert.equal(response.status, 201);
        const { data } = await response.json();
        assert.equal(data.userId, 1);
        assert.equal(data.planId, 2);
        assert.equal(data.planCode, "standard");
    });
});

test("rejects malformed JSON and unknown registration fields", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const malformed = await fetch(`${baseUrl}/api/v1/auth/register`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{"
        });
        assert.equal(malformed.status, 400);

        const unknownField = await fetch(`${baseUrl}/api/v1/auth/register`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                username: "test-player",
                email: "player@example.test",
                password: "a-secure-test-password",
                role: "admin"
            })
        });
        assert.equal(unknownField.status, 400);
    });
});
