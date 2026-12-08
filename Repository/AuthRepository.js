import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { verifyPassword, hashPassword } from "./PasswordUtils.js";

export class AuthRepository {
    #ConnexionBd = new ConnexionBd();

    async Authentification(utilisateur) {
        try {
            if (
                !utilisateur ||
                typeof utilisateur.getNomUser !== "function" ||
                typeof utilisateur.getMdpUser !== "function"
            ) {
                throw new TypeError(
                    "Un modèle Utilisateur avec nom et mot de passe est requis."
                );
            }

            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM utilisateur WHERE nom_user = $1",
                [utilisateur.getNomUser()]
            );
            if (!rows.length || !rows[0].est_inscrit) {
                return false;
            }

            const result = await verifyPassword(
                utilisateur.getMdpUser(),
                rows[0].mdp_user
            );
            if (!result.valid) {
                return false;
            }

            if (result.needsRehash) {
                const hash = await hashPassword(utilisateur.getMdpUser());
                await connexion.query(
                    "UPDATE utilisateur SET mdp_user = $1 WHERE id_user = $2",
                    [hash, rows[0].id_user]
                );
            }

            return true;
        } catch (error) {
            console.error("Erreur Authentification:", error.message);
            throw error;
        }
    }
}
