import { Router } from "express";
import { ApiError, notFound } from "../errors.js";
import { userDto } from "../presenters.js";
import { authRequired, adminRequired } from "../middleware/auth.js";
import { exactKeys, pathId, stringField } from "../validation.js";

export function createUsersRouter({ userRepository, jwtSecret }) {
    const router = Router();
    const authenticated = authRequired(jwtSecret, userRepository);

    router.get("/me", authenticated, async (request, response) => {
        const user = await userRepository.getUtilisateurById(request.user.id);
        if (!user) throw notFound("Utilisateur");
        return response.json({ data: userDto(user) });
    });

    router.get("/", authenticated, adminRequired, async (request, response) => {
        const users = await userRepository.TousLesUtilisateurs();
        return response.json({ data: users.map(userDto) });
    });

    router.get("/:id", authenticated, adminRequired, async (request, response) => {
        const user = await userRepository.getUtilisateurById(pathId(request.params.id));
        if (!user) throw notFound("Utilisateur");
        return response.json({ data: userDto(user) });
    });

    router.patch(
        "/:id/role",
        authenticated,
        adminRequired,
        async (request, response) => {
            exactKeys(request.body, ["role"], ["role"]);
            const role = stringField(request.body, "role", { max: 20 });
            if (!["joueur", "admin"].includes(role)) {
                throw new ApiError(400, "invalid_role", "Le rôle doit être 'joueur' ou 'admin'.");
            }
            const id = pathId(request.params.id);
            const updated = await userRepository.UpdateRoleUtilisateur(id, role);
            if (!updated) throw notFound("Utilisateur");
            const user = await userRepository.getUtilisateurById(id);
            return response.json({ data: userDto(user) });
        }
    );

    router.patch(
        "/:id/status",
        authenticated,
        adminRequired,
        async (request, response) => {
            exactKeys(request.body, ["status"], ["status"]);
            const status = stringField(request.body, "status", { max: 20 });
            if (!["actif", "suspendu"].includes(status)) {
                throw new ApiError(
                    400,
                    "invalid_status",
                    "Le statut doit être 'actif' ou 'suspendu'."
                );
            }
            const id = pathId(request.params.id);
            const updated = status === "actif"
                ? await userRepository.ReprendreUtilisateur(id)
                : await userRepository.MettreEnPauseUtilisateur(id);
            if (!updated) throw notFound("Utilisateur");
            const user = await userRepository.getUtilisateurById(id);
            return response.json({ data: userDto(user) });
        }
    );

    return router;
}
