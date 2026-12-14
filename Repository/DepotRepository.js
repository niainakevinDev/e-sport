import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Depot } from "../Model/Depot.js";

export class DepotRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesDepots() {
        return this.#lireDepots("TousLesDepots", "SELECT * FROM depot ORDER BY created_at DESC");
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
        return this.#lireDepots(
            "DepotsUtilisateur",
            "SELECT * FROM depot WHERE id_user = $1 ORDER BY created_at DESC",
            [idUser]
        );
    }

    async NouveauDepot(depot) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT creer_depot($1, $2, $3, $4) AS id_depot",
                [
                    depot.id_user,
                    depot.reference,
                    depot.montant_ar,
                    depot.id_compte_plateforme
                ]
            );
            return rows[0].id_depot;
        } catch (error) {
            console.error("Erreur NouveauDepot:", error.message);
            throw error;
        }
    }

    async ValideUnDepot(idDepot, idValideur) {
        return this.ValiderDepot(idDepot, idValideur);
    }

    async ValiderDepot(idDepot, idValideur) {
        return this.#executer("valider_depot", [idDepot, idValideur], "ValiderDepot");
    }

    async RejeterDepot(idDepot, idValideur) {
        return this.#executer("rejeter_depot", [idDepot, idValideur], "RejeterDepot");
    }

    async DeleteDepot() {
        throw new Error("Un dépôt est une pièce d'historique et ne peut pas être supprimé.");
    }

    async #lireDepots(operation, sql, values = []) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(sql, values);
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async #executer(fonction, values, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(
                `SELECT ${fonction}(${values.map((_, index) => `$${index + 1}`).join(", ")})`,
                values
            );
            return true;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Depot(
            row.id_depot,
            row.reference,
            row.montant_ar,
            row.taux_ar_par_aurea,
            row.qt_aurea,
            row.id_user,
            row.id_valideur,
            row.id_compte_plateforme,
            row.statut,
            row.created_at,
            row.validated_at
        );
    }
}
