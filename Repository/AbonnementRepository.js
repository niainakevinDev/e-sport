import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Abonnement } from "../Model/Abonnement.js";

export class AbonnementRepository {
    #ConnexionBd = new ConnexionBd();

    async Souscrire(idUser, idPlan) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT souscrire_abonnement($1, $2) AS id_abonnement",
                [idUser, idPlan]
            );
            return rows[0].id_abonnement;
        } catch (error) {
            console.error("Erreur Souscrire:", error.message);
            throw error;
        }
    }

    async HistoriqueUtilisateur(idUser, options = null) {
        return this.#lire(
            "HistoriqueUtilisateur",
            "WHERE a.id_user = $1",
            [idUser],
            options
        );
    }

    async TousLesAbonnements(options = null) {
        return this.#lire("TousLesAbonnements", "", [], options);
    }

    async getAbonnementById(idAbonnement) {
        const rows = await this.#lire(
            "getAbonnementById",
            "WHERE a.id_abonnement = $1",
            [idAbonnement]
        );
        return rows[0] ?? null;
    }

    async ResumeUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows: subscriptions } = await connexion.query(
                `SELECT a.id_abonnement, a.id_user, a.id_plan,
                        a.date_debut, a.date_fin, a.prix_paye, a.created_at,
                        p.code AS plan_code, p.libelle AS plan_libelle,
                        GREATEST(
                            0,
                            CEIL(EXTRACT(EPOCH FROM (a.date_fin - now())) / 86400)
                        )::INT AS days_remaining,
                        GREATEST(
                            0,
                            FLOOR(EXTRACT(EPOCH FROM (a.date_fin - now())))
                        )::BIGINT AS seconds_remaining
                 FROM abonnement a
                 JOIN plan_abonnement p ON p.id_plan = a.id_plan
                 WHERE a.id_user = $1
                   AND a.statut = 'actif'
                   AND a.date_debut <= now()
                   AND a.date_fin > now()
                 ORDER BY a.date_fin DESC, a.id_abonnement DESC
                 LIMIT 1`,
                [idUser]
            );

            if (!subscriptions.length) {
                return {
                    subscription: null,
                    daysRemaining: 0,
                    secondsRemaining: 0,
                    quotas: []
                };
            }

            const subscription = subscriptions[0];
            const { rows: quotas } = await connexion.query(
                `SELECT q.id_quota, q.id_plan, q.id_type, q.nbre_creation, q.periode,
                        t.libelle AS type_tournoi,
                        usage.creations_utilisees,
                        GREATEST(0, q.nbre_creation - usage.creations_utilisees)
                            AS creations_restantes
                 FROM quota_creation q
                 JOIN type_tournoi t ON t.id_type = q.id_type
                 CROSS JOIN LATERAL (
                     SELECT COUNT(*)::INT AS creations_utilisees
                     FROM tournoi tr
                     WHERE tr.id_createur = $1
                       AND tr.id_type = q.id_type
                       AND tr.statut <> 'annule'
                       AND tr.created_at >= now() - CASE q.periode
                           WHEN 'jour' THEN INTERVAL '1 day'
                           WHEN 'semaine' THEN INTERVAL '7 days'
                           WHEN 'mois' THEN INTERVAL '30 days'
                       END
                 ) usage
                 WHERE q.id_plan = $2
                 ORDER BY t.id_type`,
                [idUser, subscription.id_plan]
            );

            return {
                subscription: {
                    id: subscription.id_abonnement,
                    userId: subscription.id_user,
                    planId: subscription.id_plan,
                    planCode: subscription.plan_code,
                    planLabel: subscription.plan_libelle,
                    startsAt: subscription.date_debut,
                    expiresAt: subscription.date_fin,
                    pricePaidAurea: subscription.prix_paye,
                    status: "actif",
                    createdAt: subscription.created_at
                },
                daysRemaining: subscription.days_remaining,
                secondsRemaining: Number(subscription.seconds_remaining),
                quotas: quotas.map((quota) => ({
                    id: quota.id_quota,
                    planId: quota.id_plan,
                    tournamentTypeId: quota.id_type,
                    tournamentType: quota.type_tournoi,
                    period: quota.periode,
                    creationsAllowed: quota.nbre_creation,
                    creationsUsed: quota.creations_utilisees,
                    creationsRemaining: quota.creations_restantes
                }))
            };
        } catch (error) {
            console.error("Erreur ResumeUtilisateur:", error.message);
            throw error;
        }
    }

    async #lire(operation, where, values = [], options = null) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const baseQuery = `SELECT a.*, p.code AS plan_code, p.libelle AS plan_libelle,
                                      CASE WHEN a.statut = 'actif' AND a.date_fin <= now()
                                           THEN 'expire' ELSE a.statut END AS statut_actuel
                               FROM abonnement a
                               JOIN plan_abonnement p ON p.id_plan = a.id_plan`;
            let rows;
            if (options) {
                const { rows: countRows } = await connexion.query(
                    `SELECT COUNT(*) AS total
                     FROM abonnement a
                     JOIN plan_abonnement p ON p.id_plan = a.id_plan
                     ${where}`,
                    values
                );
                ({ rows } = await connexion.query(
                    `${baseQuery} ${where}
                     ORDER BY a.date_debut DESC, a.id_abonnement DESC
                     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                    [...values, options.limit, (options.page - 1) * options.limit]
                ));
                return {
                    items: rows.map((row) => this.#creerAbonnement(row)),
                    total: Number(countRows[0].total)
                };
            }
            ({ rows } = await connexion.query(
                `${baseQuery} ${where}
                 ORDER BY a.date_debut DESC, a.id_abonnement DESC`,
                values
            ));
            return rows.map((row) => this.#creerAbonnement(row));
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerAbonnement(row) {
        return new Abonnement(
                row.id_abonnement,
                row.id_user,
                row.id_plan,
                row.date_debut,
                row.date_fin,
                row.prix_paye,
                row.statut_actuel,
                row.created_at,
                row.plan_code,
                row.plan_libelle
        );
    }
}
