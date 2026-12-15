import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { PlanAbonnement } from "../Model/PlanAbonnement.js";

export class PlanAbonnementRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesPlans({ actifsSeulement = false } = {}) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT p.* FROM plan_abonnement p
                 ${actifsSeulement ? "WHERE p.est_actif = TRUE" : ""}
                 ORDER BY p.prix_aurea, p.id_plan`
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesPlans:", error.message);
            throw error;
        }
    }

    async getPlanById(idPlan) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM plan_abonnement WHERE id_plan = $1",
                [idPlan]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getPlanById:", error.message);
            throw error;
        }
    }

    async NouveauPlan(plan) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `INSERT INTO plan_abonnement (code, libelle, duree_jours, prix_aurea)
                 VALUES ($1, $2, $3, $4) RETURNING id_plan`,
                [
                    plan.getCode(),
                    plan.getLibelle(),
                    plan.getDureeJours(),
                    plan.getPrixAurea()
                ]
            );
            return rows[0].id_plan;
        } catch (error) {
            console.error("Erreur NouveauPlan:", error.message);
            throw error;
        }
    }

    async ModifierPlan(idPlan, fields) {
        const columns = {
            code: "code",
            libelle: "libelle",
            duree_jours: "duree_jours",
            prix_aurea: "prix_aurea",
            est_actif: "est_actif"
        };
        const changes = Object.entries(columns)
            .filter(([key]) => Object.hasOwn(fields, key));
        if (!changes.length) return false;

        try {
            const connexion = await this.#ConnexionBd.Connect();
            const assignments = changes
                .map(([, column], index) => `${column} = $${index + 1}`)
                .join(", ");
            const values = changes.map(([key]) => fields[key]);
            const { rowCount } = await connexion.query(
                `UPDATE plan_abonnement SET ${assignments}
                 WHERE id_plan = $${values.length + 1}`,
                [...values, idPlan]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ModifierPlan:", error.message);
            throw error;
        }
    }

    async SupprimerPlan(idPlan) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM plan_abonnement WHERE id_plan = $1",
                [idPlan]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur SupprimerPlan:", error.message);
            throw error;
        }
    }

    async QuotasPlan(idPlan) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT q.id_quota, q.id_plan, q.id_type, q.nbre_creation, q.periode,
                        t.libelle AS type_tournoi
                 FROM quota_creation q
                 JOIN type_tournoi t ON t.id_type = q.id_type
                 WHERE q.id_plan = $1
                 ORDER BY t.id_type`,
                [idPlan]
            );
            return rows;
        } catch (error) {
            console.error("Erreur QuotasPlan:", error.message);
            throw error;
        }
    }

    async getQuota(idPlan, idType) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT q.id_quota, q.id_plan, q.id_type, q.nbre_creation, q.periode,
                        t.libelle AS type_tournoi
                 FROM quota_creation q
                 JOIN type_tournoi t ON t.id_type = q.id_type
                 WHERE q.id_plan = $1 AND q.id_type = $2`,
                [idPlan, idType]
            );
            return rows[0] ?? null;
        } catch (error) {
            console.error("Erreur getQuota:", error.message);
            throw error;
        }
    }

    async EnregistrerQuota(idPlan, idType, nombre, periode) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `INSERT INTO quota_creation (id_plan, id_type, nbre_creation, periode)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (id_plan, id_type)
                 DO UPDATE SET nbre_creation = EXCLUDED.nbre_creation,
                               periode = EXCLUDED.periode
                 RETURNING id_quota`,
                [idPlan, idType, nombre, periode]
            );
            return rows[0].id_quota;
        } catch (error) {
            console.error("Erreur EnregistrerQuota:", error.message);
            throw error;
        }
    }

    async SupprimerQuota(idPlan, idType) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM quota_creation WHERE id_plan = $1 AND id_type = $2",
                [idPlan, idType]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur SupprimerQuota:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new PlanAbonnement(
            row.id_plan,
            row.code,
            row.libelle,
            row.duree_jours,
            row.prix_aurea,
            row.est_actif
        );
    }
}
