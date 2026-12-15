import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Retrait } from "../Model/Retrait.js";

export class RetraitRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesRetraits(options = null) {
        if (options) {
            return this.#lireRetraitsPagines("TousLesRetraits", "", [], options);
        }
        return this.#lireRetraits(
            "TousLesRetraits",
            "SELECT * FROM retrait ORDER BY created_at DESC"
        );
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

    async RetraitsUtilisateur(idUser, options = null) {
        if (options) {
            return this.#lireRetraitsPagines(
                "RetraitsUtilisateur",
                "WHERE id_user = $1",
                [idUser],
                options
            );
        }
        return this.#lireRetraits(
            "RetraitsUtilisateur",
            "SELECT * FROM retrait WHERE id_user = $1 ORDER BY created_at DESC",
            [idUser]
        );
    }

    async NouveauRetrait(retrait) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT demander_retrait($1, $2, $3, $4) AS id_retrait",
                [
                    retrait.id_user,
                    retrait.montant_aurea,
                    retrait.telephone_destinataire,
                    retrait.operateur_destinataire
                ]
            );
            return rows[0].id_retrait;
        } catch (error) {
            console.error("Erreur NouveauRetrait:", error.message);
            throw error;
        }
    }

    async ValiderRetrait(idRetrait, idValideur, idCompte, referencePaiement) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(
                "SELECT confirmer_retrait($1, $2, $3, $4)",
                [idRetrait, idValideur, idCompte, referencePaiement]
            );
            return true;
        } catch (error) {
            console.error("Erreur ValiderRetrait:", error.message);
            throw error;
        }
    }

    async RejeterRetrait(idRetrait, idValideur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(
                "SELECT rejeter_retrait($1, $2)",
                [idRetrait, idValideur]
            );
            return true;
        } catch (error) {
            console.error("Erreur RejeterRetrait:", error.message);
            throw error;
        }
    }

    async DeleteRetrait() {
        throw new Error("Un retrait est une pièce d'historique et ne peut pas être supprimé.");
    }

    async rechercheRetraitParPseudoUtilisateur(username) {
        return this.#lireRetraits(
            "rechercheRetraitParPseudoUtilisateur",
            `SELECT r.* FROM retrait r
             JOIN utilisateur u ON r.id_user = u.id_user
             WHERE u.username = $1
             ORDER BY r.created_at DESC`,
            [username]
        );
    }

    async #lireRetraits(operation, sql, values = []) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(sql, values);
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async #lireRetraitsPagines(operation, where, values, options) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const filters = where ? [where.replace(/^WHERE\s+/i, "")] : [];
            const queryValues = [...values];
            if (options.status) {
                filters.push(`statut = $${queryValues.push(options.status)}`);
            }
            const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
            const { rows: countRows } = await connexion.query(
                `SELECT COUNT(*) AS total FROM retrait ${whereClause}`,
                queryValues
            );
            const { rows } = await connexion.query(
                `SELECT * FROM retrait ${whereClause}
                 ORDER BY created_at DESC, id_retrait DESC
                 LIMIT $${queryValues.length + 1} OFFSET $${queryValues.length + 2}`,
                [...queryValues, options.limit, (options.page - 1) * options.limit]
            );
            return {
                items: rows.map((row) => this.#creerModele(row)),
                total: Number(countRows[0].total)
            };
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Retrait(
            row.id_retrait,
            row.id_user,
            row.montant_aurea,
            row.taux_ar_par_aurea,
            row.montant_ar,
            row.telephone_destinataire,
            row.operateur_destinataire,
            row.id_compte_plateforme,
            row.reference_paiement,
            row.id_valideur,
            row.statut,
            row.created_at,
            row.processed_at
        );
    }
}
