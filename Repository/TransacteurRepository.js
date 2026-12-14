import { Transacteur } from "../Model/Transacteur.js";
import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class TransacteurRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTransacteurs() {
        return this.#lire(
            "TousLesTransacteurs",
            "SELECT * FROM compte_plateforme ORDER BY id_compte"
        );
    }

    async getTransacteurParId(idCompte) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM compte_plateforme WHERE id_compte = $1",
                [idCompte]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTransacteurParId:", error.message);
            throw error;
        }
    }

    async NouveauTransacteur(compte) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `INSERT INTO compte_plateforme (telephone, nom_titulaire, operateur, est_actif)
                 VALUES ($1, $2, $3, $4) RETURNING id_compte`,
                [
                    compte.getTelephone(),
                    compte.getNomTitulaire(),
                    compte.getOperateur(),
                    compte.getEstActif()
                ]
            );
            return rows[0].id_compte;
        } catch (error) {
            console.error("Erreur NouveauTransacteur:", error.message);
            throw error;
        }
    }

    async ModifierTransacteur(compte) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE compte_plateforme
                 SET telephone = $1, nom_titulaire = $2, operateur = $3, est_actif = $4
                 WHERE id_compte = $5`,
                [
                    compte.getTelephone(),
                    compte.getNomTitulaire(),
                    compte.getOperateur(),
                    compte.getEstActif(),
                    compte.getIdCompte()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ModifierTransacteur:", error.message);
            throw error;
        }
    }

    async RechercherTransacteur(nomTitulaire = "", telephone = "", operateur = "") {
        return this.#lire(
            "RechercherTransacteur",
            `SELECT * FROM compte_plateforme
             WHERE nom_titulaire ILIKE $1
               AND telephone ILIKE $2
               AND operateur ILIKE $3
             ORDER BY id_compte`,
            [`%${nomTitulaire}%`, `%${telephone}%`, `%${operateur}%`]
        );
    }

    async supprimerTransacteur(idCompte) {
        return this.#modifierActif(idCompte, false);
    }

    async SupprimerTransacteur(idCompte) {
        return this.supprimerTransacteur(idCompte);
    }

    async #modifierActif(idCompte, estActif) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "UPDATE compte_plateforme SET est_actif = $1 WHERE id_compte = $2",
                [estActif, idCompte]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur modification compte plateforme:", error.message);
            throw error;
        }
    }

    async #lire(operation, sql, values = []) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(sql, values);
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Transacteur(
            row.id_compte,
            row.telephone,
            row.nom_titulaire,
            row.operateur,
            row.est_actif
        );
    }
}

export { TransacteurRepository as ComptePlateformeRepository };
