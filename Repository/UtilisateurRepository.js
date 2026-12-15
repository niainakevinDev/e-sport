import { Utilisateur } from "../Model/Utilisateur.js";
import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { hashPassword, isPasswordHash } from "./PasswordUtils.js";

export class UtilisateurRepository {
    #ConnexionBd = new ConnexionBd();

    async getUtilisateurById(idUser) {
        return this.#getUtilisateur("id_user", idUser, "getUtilisateurById");
    }

    async getUtilisateurByEmail(email) {
        return this.#getUtilisateur("email", email, "getUtilisateurByEmail");
    }

    async getUtilisateurByPseudo(username) {
        return this.#getUtilisateur("username", username, "getUtilisateurByPseudo");
    }

    async NouveauUtilisateur(utilisateur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const password = this.#password(utilisateur);
            const hash = isPasswordHash(password) ? password : await hashPassword(password);
            const { rows } = await connexion.query(
                `INSERT INTO utilisateur (username, email, password_hash, role, statut)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id_user`,
                [
                    this.#username(utilisateur),
                    this.#email(utilisateur),
                    hash,
                    this.#role(utilisateur),
                    this.#statut(utilisateur)
                ]
            );
            return rows[0].id_user;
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
        return this.#supprimer("id_user", idUser, "DeleteUtilisateur");
    }

    async DeleteUtilisateurByEmail(email) {
        return this.#supprimer("email", email, "DeleteUtilisateurByEmail");
    }

    async DeleteUtilisateurByPseudo(username) {
        return this.#supprimer("username", username, "DeleteUtilisateurByPseudo");
    }

    async DeleteUtilisateurById(idUser) {
        return this.DeleteUtilisateur(idUser);
    }

    async UpdateUtilisateur(utilisateur) {
        try {
            const password = this.#password(utilisateur);
            const passwordHash = isPasswordHash(password)
                ? password
                : await hashPassword(password);
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE utilisateur
                 SET username = $1, email = $2, password_hash = $3, role = $4, statut = $5
                 WHERE id_user = $6`,
                [
                    this.#username(utilisateur),
                    this.#email(utilisateur),
                    passwordHash,
                    this.#role(utilisateur),
                    this.#statut(utilisateur),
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
        return this.#modifierChamp("statut", "suspendu", idUser, "MettreEnPauseUtilisateur");
    }

    async ReprendreUtilisateur(idUser) {
        return this.#modifierChamp("statut", "actif", idUser, "ReprendreUtilisateur");
    }

    async TousLesUtilisateurs(options = null) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const baseQuery = `SELECT u.*, solde_user(u.id_user) AS solde_aurea
                               FROM utilisateur u`;
            let rows;
            if (options) {
                const { rows: countRows } = await connexion.query(
                    "SELECT COUNT(*) AS total FROM utilisateur"
                );
                ({ rows } = await connexion.query(
                    `${baseQuery} ORDER BY u.id_user LIMIT $1 OFFSET $2`,
                    [options.limit, (options.page - 1) * options.limit]
                ));
                return {
                    items: rows.map((row) => this.#creerUtilisateur(row)),
                    total: Number(countRows[0].total)
                };
            }
            ({ rows } = await connexion.query(`${baseQuery} ORDER BY u.id_user`));
            return rows.map((row) => this.#creerUtilisateur(row));
        } catch (error) {
            console.error("Erreur TousLesUtilisateurs:", error.message);
            throw error;
        }
    }

    async HistoriqueTournoisUtilisateur(idUser, { role = "all", status = null, page = 1, limit = 20 } = {}) {
        const branches = [];
        const values = [idUser];

        if (role === "all" || role === "created") {
            branches.push(
                `SELECT t.id_tournoi, t.id_type, tt.libelle AS type_libelle,
                        t.id_createur, t.date_debut, t.frais_participation,
                        t.max_participants, t.statut AS status, t.created_at,
                        t.gain_createur, t.commission_plateforme,
                        'created'::TEXT AS relationship,
                        NULL::INT AS id_place, NULL::NUMERIC AS gain_aurea
                 FROM tournoi t
                 JOIN type_tournoi tt ON tt.id_type = t.id_type
                 WHERE t.id_createur = $1`
            );
        }
        if (role === "all" || role === "joined") {
            branches.push(
                `SELECT t.id_tournoi, t.id_type, tt.libelle AS type_libelle,
                        t.id_createur, t.date_debut, t.frais_participation,
                        t.max_participants, t.statut AS status, t.created_at,
                        t.gain_createur, t.commission_plateforme,
                        'joined'::TEXT AS relationship,
                        p.id_place, p.gain_aurea
                 FROM participe p
                 JOIN tournoi t ON t.id_tournoi = p.id_tournoi
                 JOIN type_tournoi tt ON tt.id_type = t.id_type
                 WHERE p.id_user = $1`
            );
        }

        const statusFilter = status
            ? `WHERE status = $${values.push(status)}`
            : "";
        const cte = `WITH user_tournaments AS (${branches.join(" UNION ALL ")})`;
        const offset = (page - 1) * limit;

        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows: countRows } = await connexion.query(
                `${cte} SELECT COUNT(*) AS total FROM user_tournaments ${statusFilter}`,
                values
            );
            const { rows } = await connexion.query(
                `${cte}
                 SELECT user_tournaments.*,
                        (SELECT COUNT(*)::INT FROM participe p
                         WHERE p.id_tournoi = user_tournaments.id_tournoi) AS participant_count
                 FROM user_tournaments
                 ${statusFilter}
                 ORDER BY created_at DESC, id_tournoi DESC
                 LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                [...values, limit, offset]
            );
            return { items: rows, total: Number(countRows[0].total) };
        } catch (error) {
            console.error("Erreur HistoriqueTournoisUtilisateur:", error.message);
            throw error;
        }
    }

    async StatistiquesUtilisateur(idUser) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT
                    (SELECT COUNT(*)::INT FROM tournoi
                     WHERE id_createur = $1) AS tournaments_created,
                    (SELECT COUNT(*)::INT FROM participe
                     WHERE id_user = $1) AS tournaments_joined,
                    (SELECT COUNT(*)::INT FROM participe
                     WHERE id_user = $1 AND id_place IS NOT NULL) AS podium_finishes,
                    (SELECT COALESCE(SUM(montant_aurea), 0)
                     FROM livre_compte
                     WHERE id_user = $1 AND type = 'gain' AND montant_aurea > 0)
                        AS total_earned_aurea,
                    solde_user($1) AS balance_aurea,
                    (SELECT COUNT(*)::INT FROM tournoi
                     WHERE id_createur = $1 AND statut = 'ouvert') AS open_tournaments_created,
                    (SELECT COUNT(*)::INT FROM abonnement
                     WHERE id_user = $1 AND statut = 'actif'
                       AND date_debut <= now() AND date_fin > now())
                        AS active_subscriptions`,
                [idUser]
            );
            const row = rows[0];
            return {
                tournamentsCreated: row.tournaments_created,
                tournamentsJoined: row.tournaments_joined,
                podiumFinishes: row.podium_finishes,
                totalEarnedAurea: Number(row.total_earned_aurea),
                balanceAurea: Number(row.balance_aurea),
                openTournamentsCreated: row.open_tournaments_created,
                hasActiveSubscription: row.active_subscriptions > 0
            };
        } catch (error) {
            console.error("Erreur StatistiquesUtilisateur:", error.message);
            throw error;
        }
    }

    async RechercheUtilisateur(username = "", email = "") {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT u.*, solde_user(u.id_user) AS solde_aurea
                 FROM utilisateur u
                 WHERE u.username ILIKE $1 OR u.email ILIKE $2
                 ORDER BY u.id_user`,
                [`%${username}%`, `%${email}%`]
            );
            return rows.map((row) => this.#creerUtilisateur(row));
        } catch (error) {
            console.error("Erreur RechercheUtilisateur:", error.message);
            throw error;
        }
    }

    async RechercheUtilsateur(username, email) {
        return this.RechercheUtilisateur(username, email);
    }

    async UpdateSoldeUtilisateur() {
        throw new Error(
            "Le solde est calculé depuis livre_compte et ne peut pas être modifié directement."
        );
    }

    async UpdateRoleUtilisateur(idUser, role) {
        return this.#modifierChamp("role", role, idUser, "UpdateRoleUtilisateur");
    }

    async UpdateMotDePasseUtilisateur(idUser, password) {
        const passwordHash = isPasswordHash(password) ? password : await hashPassword(password);
        return this.#modifierChamp(
            "password_hash",
            passwordHash,
            idUser,
            "UpdateMotDePasseUtilisateur"
        );
    }

    async #getUtilisateur(column, value, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT u.*, solde_user(u.id_user) AS solde_aurea
                 FROM utilisateur u WHERE u.${column} = $1`,
                [value]
            );
            return rows.length ? this.#creerUtilisateur(rows[0]) : null;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async #supprimer(column, value, operation) {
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
            row.username,
            row.email,
            row.password_hash,
            row.role,
            row.statut,
            row.created_at,
            row.solde_aurea
        );
    }

    #username(utilisateur) {
        return typeof utilisateur.getUsername === "function"
            ? utilisateur.getUsername()
            : utilisateur.getNomUser();
    }

    #email(utilisateur) {
        return typeof utilisateur.getEmail === "function"
            ? utilisateur.getEmail()
            : utilisateur.getEmailUser();
    }

    #password(utilisateur) {
        return typeof utilisateur.getPasswordHash === "function"
            ? utilisateur.getPasswordHash()
            : utilisateur.getMdpUser();
    }

    #role(utilisateur) {
        return typeof utilisateur.getRole === "function"
            ? utilisateur.getRole()
            : utilisateur.getRoleUser();
    }

    #statut(utilisateur) {
        return typeof utilisateur.getStatut === "function"
            ? utilisateur.getStatut()
            : (utilisateur.getEstInscrit() ? "actif" : "suspendu");
    }
}
