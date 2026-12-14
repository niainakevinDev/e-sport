import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { Depot } from "../../Model/Depot.js";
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
                "joueur",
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
            return [...users.values()];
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

    const emptyRepository = new Proxy({}, {
        get: () => async () => []
    });

    const app = createApp({
        jwtSecret: JWT_SECRET,
        checkDatabase: async () => {},
        repositories: {
            userRepository,
            authRepository,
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

async function registerAndGetToken(baseUrl) {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            username: "test-player",
            email: "player@example.test",
            password: "a-secure-test-password"
        })
    });
    assert.equal(response.status, 201);
    const { data } = await response.json();
    assert.equal(data.user.username, "test-player");
    assert.equal(Object.hasOwn(data.user, "passwordHash"), false);
    return data.token;
}

test("register, login and authenticate without exposing a password", async () => {
    await withServer(createTestApp(), async (baseUrl) => {
        const token = await registerAndGetToken(baseUrl);
        const profileResponse = await fetch(`${baseUrl}/api/v1/users/me`, {
            headers: { authorization: `Bearer ${token}` }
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
