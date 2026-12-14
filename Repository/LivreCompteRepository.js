import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { LivreCompte } from "../Model/LivreCompte.js";

export class LivreCompteRepository {
    #ConnexionBd = new ConnexionBd();

    async OperationsUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM livre_compte
                 WHERE id_user = $1 ORDER BY created_at DESC, id_operation DESC`,
                [idUser]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur OperationsUtilisateur:", error.message);
            throw error;
        }
    }

    async SoldeUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT solde_user($1) AS solde_aurea",
                [idUser]
            );
            return rows[0].solde_aurea;
        } catch (error) {
            console.error("Erreur SoldeUtilisateur:", error.message);
            throw error;
        }
    }

    async TousLesMouvements() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM livre_compte ORDER BY created_at DESC, id_operation DESC"
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesMouvements:", error.message);
            throw error;
        }
    }

    async AjouterMouvement() {
        throw new Error(
            "Les mouvements du livre sont créés uniquement par les fonctions métier du schéma."
        );
    }

    async ModifierMouvement() {
        throw new Error("Le livre_compte est immuable : les mouvements ne peuvent pas être modifiés.");
    }

    async SupprimerMouvement() {
        throw new Error("Le livre_compte est immuable : les mouvements ne peuvent pas être supprimés.");
    }

    #creerModele(row) {
        return new LivreCompte(
            row.id_operation,
            row.id_user,
            row.type,
            row.montant_aurea,
            row.id_depot,
            row.id_retrait,
            row.id_tournoi,
            row.created_at
        );
    }
}
