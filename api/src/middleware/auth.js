import { ApiError } from "../errors.js";
import { verifyToken } from "../security/token.js";

export function authRequired(secret, userRepository) {
    return async (request, response, next) => {
        try {
            const authorization = request.get("authorization") ?? "";
            const match = /^Bearer ([^\s]+)$/i.exec(authorization);
            if (!match) {
                throw new ApiError(401, "authentication_required", "Authentification requise.");
            }

            const tokenUser = verifyToken(match[1], secret);
            const user = await userRepository.getUtilisateurById(tokenUser.id);
            if (!user || user.getStatut() !== "actif") {
                throw new ApiError(401, "account_inactive", "Compte introuvable ou inactif.");
            }

            request.user = {
                id: user.getIdUser(),
                role: user.getRole(),
                username: user.getUsername()
            };
            return next();
        } catch (error) {
            return next(error);
        }
    };
}

export function adminRequired(request, response, next) {
    if (request.user?.role !== "admin") {
        return next(new ApiError(403, "admin_required", "Cette action est réservée aux administrateurs."));
    }
    return next();
}
