import { Router } from "express";
import { Utilisateur } from "../../../Model/Utilisateur.js";
import { ApiError } from "../errors.js";
import { userDto } from "../presenters.js";
import { authRequired } from "../middleware/auth.js";
import { issueToken } from "../security/token.js";
import { emailField, exactKeys, stringField } from "../validation.js";

export function createAuthRouter({ authRepository, userRepository, jwtSecret }) {
    const router = Router();

    router.post("/register", async (request, response) => {
        exactKeys(request.body, ["username", "email", "password"], [
            "username", "email", "password"
        ]);
        const username = stringField(request.body, "username", { min: 3, max: 50 });
        if (!/^[\p{L}\p{N}_.-]+$/u.test(username)) {
            throw new ApiError(
                400,
                "invalid_username",
                "Le nom d'utilisateur ne peut contenir que lettres, chiffres, '.', '_' et '-'."
            );
        }
        const email = emailField(request.body);
        const password = stringField(request.body, "password", {
            min: 10,
            max: 128,
            trim: false
        });
        const user = new Utilisateur(null, username, email, password, "joueur", "actif");
        const userId = await userRepository.NouveauUtilisateur(user);
        const createdUser = await userRepository.getUtilisateurById(userId);
        if (!createdUser) {
            throw new Error("L'utilisateur créé n'a pas été retrouvé.");
        }
        const session = issueToken(createdUser, jwtSecret);
        return response.status(201).json({
            data: {
                ...session,
                tokenType: "Bearer",
                user: userDto(createdUser)
            }
        });
    });

    router.post("/login", async (request, response) => {
        exactKeys(request.body, ["username", "password"], ["username", "password"]);
        const username = stringField(request.body, "username", { min: 1, max: 50 });
        const password = stringField(request.body, "password", {
            min: 1,
            max: 128,
            trim: false
        });
        const credentials = new Utilisateur(null, username, null, password);
        const valid = await authRepository.Authentification(credentials);
        if (!valid) {
            throw new ApiError(401, "invalid_credentials", "Identifiants invalides.");
        }

        const user = await userRepository.getUtilisateurByPseudo(username);
        if (!user || user.getStatut() !== "actif") {
            throw new ApiError(401, "invalid_credentials", "Identifiants invalides.");
        }
        const session = issueToken(user, jwtSecret);
        return response.json({
            data: {
                ...session,
                tokenType: "Bearer",
                user: userDto(user)
            }
        });
    });

    router.get(
        "/me",
        authRequired(jwtSecret, userRepository),
        async (request, response) => {
            const user = await userRepository.getUtilisateurById(request.user.id);
            if (!user) throw new ApiError(404, "not_found", "Utilisateur introuvable.");
            return response.json({ data: userDto(user) });
        }
    );

    return router;
}
