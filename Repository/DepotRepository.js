import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Depot } from "../Model/Depot.js";

export class DepotRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesDepots() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM depot");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesDepots:", error.message);
            throw error;
        }
    }
    async ValideUnDepot(idDepot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "UPDATE depot SET est_valide = TRUE WHERE id_depot = $1",
                [idDepot]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ValideUnDepot:", error.message);
            throw error;
        }
    }
    async getDepotById(idDepot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM depot WHERE id_depot = $1",
                [idDepot]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getDepotById:", error.message);
            throw error;
        }
    }

    async DepotsUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM depot
                 WHERE id_user = $1
                 ORDER BY date_depot DESC, heure_depot DESC`,
                [idUser]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur DepotsUtilisateur:", error.message);
            throw error;
        }
    }

    async NouveauDepot(depot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `INSERT INTO depot (reference_depot, montant_depot, id_user)
                 VALUES ($1, $2, $3)`,
                [
                    depot.getReferenceDepot(),
                    depot.getMontantDepot(),
                    depot.getIdUser()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauDepot:", error.message);
            throw error;
        }
    }

    async ValiderDepot(idDepot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "UPDATE depot SET est_valide = TRUE WHERE id_depot = $1",
                [idDepot]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ValiderDepot:", error.message);
            throw error;
        }
    }

    async DeleteDepot(idDepot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM depot WHERE id_depot = $1",
                [idDepot]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteDepot:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Depot(
            row.id_depot,
            row.reference_depot,
            row.montant_depot,
            row.date_depot,
            row.heure_depot,
            row.est_valide,
            row.id_user
        );
    }
}
