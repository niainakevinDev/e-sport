import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Retrait } from "../Model/Retrait.js";

export class RetraitRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesRetraits() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM retrait");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesRetraits:", error.message);
            throw error;
        }
    }

    async getRetraitById(idRetrait) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM retrait WHERE id_retrait = $1",
                [idRetrait]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getRetraitById:", error.message);
            throw error;
        }
    }

    async RetraitsUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM retrait
                 WHERE id_user = $1
                 ORDER BY date_retrait DESC, heure_retrait DESC`,
                [idUser]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur RetraitsUtilisateur:", error.message);
            throw error;
        }
    }

    async NouveauRetrait(retrait) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "INSERT INTO retrait (solde_retrait, id_user) VALUES ($1, $2)",
                [retrait.getSoldeRetrait(), retrait.getIdUser()]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauRetrait:", error.message);
            throw error;
        }
    }

    async ValiderRetrait(idRetrait) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "UPDATE retrait SET est_effectue = TRUE WHERE id_retrait = $1",
                [idRetrait]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ValiderRetrait:", error.message);
            throw error;
        }
    }

    async DeleteRetrait(idRetrait) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM retrait WHERE id_retrait = $1",
                [idRetrait]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteRetrait:", error.message);
            throw error;
        }
    }
    async rechercheRetraitParPseudoUtilisateur (pseudo) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT r.* FROM retrait r
                 JOIN utilisateur u ON r.id_user = u.id_user
                 WHERE u.pseudo = $1
                 ORDER BY r.date_retrait DESC, r.heure_retrait DESC`,
                [pseudo]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur rechercheRetraitParPseudoUtilisateur:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Retrait(
            row.id_retrait,
            row.date_retrait,
            row.heure_retrait,
            row.solde_retrait,
            row.est_effectue,
            row.id_user
        );
    }
}
