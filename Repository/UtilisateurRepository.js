import { Utilisateur } from "../Model/Utilisateur.js";
import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { hashPassword, isPasswordHash } from "./PasswordUtils.js";

export class UtilisateurRepository {
    #ConnexionBd = new ConnexionBd();

    async getUtilisateurById(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM utilisateur WHERE id_user = $1",
                [idUser]
            );
            return rows.length ? this.#creerUtilisateur(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getUtilisateurById:", error.message);
            throw error;
        }
    }

    async NouveauUtilisateur(utilisateur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const motDePasse = await hashPassword(utilisateur.getMdpUser());
            const { rowCount } = await connexion.query(
                `INSERT INTO utilisateur
                    (nom_user, mdp_user, role_user, email_user, est_inscrit, solde_user)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    utilisateur.getNomUser(),
                    motDePasse,
                    utilisateur.getRoleUser(),
                    utilisateur.getEmailUser(),
                    utilisateur.getEstInscrit(),
                    utilisateur.getSoldeUser()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauUtilisateur:", error.message);
            throw error;
        }
    }

    async NombreUtilisateur() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT COUNT(*) AS count FROM utilisateur"
            );
            return Number(rows[0].count);
        } catch (error) {
            console.error("Erreur NombreUtilisateur:", error.message);
            throw error;
        }
    }

    async DeleteUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM utilisateur WHERE id_user = $1",
                [idUser]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteUtilisateur:", error.message);
            throw error;
        }
    }

    async UpdateUtilisateur(utilisateur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const motDePasse = isPasswordHash(utilisateur.getMdpUser())
                ? utilisateur.getMdpUser()
                : await hashPassword(utilisateur.getMdpUser());
            const { rowCount } = await connexion.query(
                `UPDATE utilisateur
                 SET nom_user = $1, mdp_user = $2, role_user = $3, email_user = $4,
                     est_inscrit = $5, solde_user = $6
                 WHERE id_user = $7`,
                [
                    utilisateur.getNomUser(),
                    motDePasse,
                    utilisateur.getRoleUser(),
                    utilisateur.getEmailUser(),
                    utilisateur.getEstInscrit(),
                    utilisateur.getSoldeUser(),
                    utilisateur.getIdUser()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateUtilisateur:", error.message);
            throw error;
        }
    }

    async MettreEnPauseUtilisateur(idUser) {
        return this.#modifierChamp(
            "est_inscrit",
            false,
            idUser,
            "MettreEnPauseUtilisateur"
        );
    }

    async ReprendreUtilisateur(idUser) {
        return this.#modifierChamp(
            "est_inscrit",
            true,
            idUser,
            "ReprendreUtilisateur"
        );
    }

    async TousLesUtilisateurs() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM utilisateur");
            return rows.map((row) => this.#creerUtilisateur(row));
        } catch (error) {
            console.error("Erreur TousLesUtilisateurs:", error.message);
            throw error;
        }
    }

    async getUtilisateurByEmail(email) {
        return this.#getUtilisateur("email_user", email, "getUtilisateurByEmail");
    }

    async getUtilisateurByPseudo(nom) {
        return this.#getUtilisateur("nom_user", nom, "getUtilisateurByPseudo");
    }

    async DeleteUtilisateurByEmail(email) {
        return this.#supprimerParChamp("email_user", email, "DeleteUtilisateurByEmail");
    }

    async DeleteUtilisateurByPseudo(nom) {
        return this.#supprimerParChamp("nom_user", nom, "DeleteUtilisateurByPseudo");
    }

    async DeleteUtilisateurById(idUser) {
        return this.DeleteUtilisateur(idUser);
    }

    async RechercheUtilisateur(nom = "", email = "") {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM utilisateur
                 WHERE nom_user ILIKE $1 OR email_user ILIKE $2`,
                [`%${nom}%`, `%${email}%`]
            );
            return rows.map((row) => this.#creerUtilisateur(row));
        } catch (error) {
            console.error("Erreur RechercheUtilisateur:", error.message);
            throw error;
        }
    }

    async RechercheUtilsateur(nom, email) {
        return this.RechercheUtilisateur(nom, email);
    }

    async UpdateSoldeUtilisateur(idUser, solde) {
        return this.#modifierChamp("solde_user", solde, idUser, "UpdateSoldeUtilisateur");
    }

    async UpdateRoleUtilisateur(idUser, role) {
        return this.#modifierChamp("role_user", role, idUser, "UpdateRoleUtilisateur");
    }

    async UpdateMotDePasseUtilisateur(idUser, motDePasseHash) {
        return this.#modifierChamp(
            "mdp_user",
            motDePasseHash,
            idUser,
            "UpdateMotDePasseUtilisateur"
        );
    }

    async #getUtilisateur(column, value, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM utilisateur WHERE ${column} = $1`,
                [value]
            );
            return rows.length ? this.#creerUtilisateur(rows[0]) : null;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async #supprimerParChamp(column, value, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `DELETE FROM utilisateur WHERE ${column} = $1`,
                [value]
            );
            return rowCount > 0;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async #modifierChamp(column, value, idUser, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE utilisateur SET ${column} = $1 WHERE id_user = $2`,
                [value, idUser]
            );
            return rowCount > 0;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerUtilisateur(row) {
        return new Utilisateur(
            row.id_user,
            row.nom_user,
            row.mdp_user,
            row.role_user,
            row.email_user,
            row.est_inscrit,
            row.solde_user
        );
    }
}
