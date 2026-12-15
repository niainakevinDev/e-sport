import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class AdminDashboardRepository {
    #ConnexionBd = new ConnexionBd();

    async Resume() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT
                    (SELECT COUNT(*)::INT FROM utilisateur) AS users_total,
                    (SELECT COUNT(*)::INT FROM utilisateur
                     WHERE statut = 'actif') AS users_active,
                    (SELECT COUNT(*)::INT FROM utilisateur
                     WHERE statut = 'suspendu') AS users_suspended,
                    (SELECT COUNT(*)::INT FROM tournoi) AS tournaments_total,
                    (SELECT COUNT(*)::INT FROM tournoi
                     WHERE statut = 'ouvert') AS tournaments_open,
                    (SELECT COUNT(*)::INT FROM tournoi
                     WHERE statut = 'termine') AS tournaments_finished,
                    (SELECT COUNT(*)::INT FROM tournoi
                     WHERE statut = 'annule') AS tournaments_cancelled,
                    (SELECT COUNT(*)::INT FROM participe) AS participants_total,
                    (SELECT COUNT(*)::INT FROM depot
                     WHERE statut = 'en_attente') AS deposits_pending,
                    (SELECT COALESCE(SUM(montant_ar), 0) FROM depot
                     WHERE statut = 'valide') AS deposits_validated_ariary,
                    (SELECT COALESCE(SUM(qt_aurea), 0) FROM depot
                     WHERE statut = 'valide') AS deposits_validated_aurea,
                    (SELECT COUNT(*)::INT FROM retrait
                     WHERE statut = 'en_attente') AS withdrawals_pending,
                    (SELECT COALESCE(SUM(montant_aurea), 0) FROM retrait
                     WHERE statut = 'effectue') AS withdrawals_paid_aurea,
                    (SELECT COALESCE(SUM(montant_ar), 0) FROM retrait
                     WHERE statut = 'effectue') AS withdrawals_paid_ariary,
                    (SELECT COUNT(*)::INT FROM abonnement
                     WHERE statut = 'actif'
                       AND date_debut <= now() AND date_fin > now())
                        AS subscriptions_active,
                    (SELECT COUNT(*)::INT FROM abonnement
                     WHERE statut = 'actif' AND date_debut > now())
                        AS subscriptions_scheduled,
                    (SELECT COALESCE(SUM(gain_createur), 0) FROM tournoi
                     WHERE statut = 'termine') AS creator_rewards_aurea,
                    (SELECT COALESCE(SUM(commission_plateforme), 0) FROM tournoi
                     WHERE statut = 'termine') AS platform_commission_aurea,
                    (SELECT COALESCE(SUM(montant_aurea), 0) FROM livre_compte)
                        AS users_balance_total_aurea`
            );
            const row = rows[0];
            return {
                users: {
                    total: row.users_total,
                    active: row.users_active,
                    suspended: row.users_suspended
                },
                tournaments: {
                    total: row.tournaments_total,
                    open: row.tournaments_open,
                    finished: row.tournaments_finished,
                    cancelled: row.tournaments_cancelled,
                    participants: row.participants_total
                },
                deposits: {
                    pending: row.deposits_pending,
                    validatedAriary: Number(row.deposits_validated_ariary),
                    validatedAurea: Number(row.deposits_validated_aurea)
                },
                withdrawals: {
                    pending: row.withdrawals_pending,
                    paidAurea: Number(row.withdrawals_paid_aurea),
                    paidAriary: Number(row.withdrawals_paid_ariary)
                },
                subscriptions: {
                    active: row.subscriptions_active,
                    scheduled: row.subscriptions_scheduled
                },
                finance: {
                    creatorRewardsAurea: Number(row.creator_rewards_aurea),
                    platformCommissionAurea: Number(row.platform_commission_aurea),
                    usersBalanceTotalAurea: Number(row.users_balance_total_aurea)
                }
            };
        } catch (error) {
            console.error("Erreur AdminDashboardRepository.Resume:", error.message);
            throw error;
        }
    }
}
