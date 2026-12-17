import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class EquipeRepository {
    #ConnexionBd = new ConnexionBd();

    async #query(operation, sql, values) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const result = await pool.query(sql, values);
            return result;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    async CreerEquipe(idChef, nom, mode) {
        const { rows } = await this.#query(
            "CreerEquipe",
            "SELECT creer_equipe($1,$2,$3) AS id_equipe",
            [idChef, nom, mode]
        );
        return rows[0].id_equipe;
    }
    async ModifierEquipe(idChef, idEquipe, nom, mode) {
        await this.#query("ModifierEquipe", "SELECT modifier_equipe($1,$2,$3,$4)", [idChef, idEquipe, nom, mode]);
        return true;
    }
    async DissoudreEquipe(idChef, idEquipe) {
        await this.#query("DissoudreEquipe", "SELECT dissoudre_equipe($1,$2)", [idChef, idEquipe]);
        return true;
    }
    async Inviter(idChef, idEquipe, username) {
        const { rows } = await this.#query("Inviter", "SELECT inviter_equipe($1,$2,$3) AS id", [idChef, idEquipe, username]);
        return rows[0].id;
    }
    async AnnulerInvitation(idChef, idInvitation) {
        await this.#query("AnnulerInvitation", "SELECT annuler_invitation($1,$2)", [idChef, idInvitation]);
        return true;
    }
    async RepondreInvitation(idUser, idInvitation, accepter) {
        await this.#query("RepondreInvitation", "SELECT repondre_invitation($1,$2,$3)", [idUser, idInvitation, accepter]);
        return true;
    }
    async QuitterEquipe(idUser, idEquipe) {
        await this.#query("QuitterEquipe", "SELECT quitter_equipe($1,$2)", [idUser, idEquipe]);
        return true;
    }
    async RetirerMembre(idChef, idEquipe, idMembre) {
        await this.#query("RetirerMembre", "SELECT retirer_membre($1,$2,$3)", [idChef, idEquipe, idMembre]);
        return true;
    }
    async EquipesUtilisateur(idUser) {
        const { rows } = await this.#query("EquipesUtilisateur", `SELECT e.* FROM equipe e
            JOIN equipe_membre em ON em.id_equipe = e.id_equipe
            WHERE em.id_user = $1 AND e.dissoute_le IS NULL
            ORDER BY e.created_at DESC`, [idUser]);
        return rows;
    }
    async getEquipeById(idEquipe) {
        const { rows } = await this.#query("getEquipeById", "SELECT * FROM equipe WHERE id_equipe=$1", [idEquipe]);
        return rows[0] ?? null;
    }
    async MembresEquipe(idEquipe) {
        const { rows } = await this.#query("MembresEquipe", `SELECT em.id_user, u.username, em.created_at AS joined_at,
            c.identifiant_ff AS principal_ff
            FROM equipe_membre em JOIN utilisateur u ON u.id_user=em.id_user
            LEFT JOIN compte_ff c ON c.id_user=em.id_user AND c.est_principal
            WHERE em.id_equipe=$1 ORDER BY em.created_at`, [idEquipe]);
        return rows;
    }
    async InvitationsEnAttenteEquipe(idEquipe) {
        const { rows } = await this.#query("InvitationsEnAttenteEquipe", `SELECT i.id_invitation, i.id_invite, u.username, i.created_at
            FROM equipe_invitation i JOIN utilisateur u ON u.id_user=i.id_invite
            WHERE i.id_equipe=$1 AND i.statut='en_attente' ORDER BY i.created_at`, [idEquipe]);
        return rows;
    }
    async InvitationsRecues(idUser) {
        const { rows } = await this.#query("InvitationsRecues", `SELECT i.id_invitation, i.id_equipe, e.nom, e.mode,
            chef.username AS chef_username, i.created_at
            FROM equipe_invitation i JOIN equipe e ON e.id_equipe=i.id_equipe
            JOIN utilisateur chef ON chef.id_user=e.id_chef
            WHERE i.id_invite=$1 AND i.statut='en_attente' AND e.dissoute_le IS NULL
            ORDER BY i.created_at DESC`, [idUser]);
        return rows;
    }
    async EstMembre(idEquipe, idUser) {
        const { rows } = await this.#query("EstMembre", "SELECT 1 FROM equipe_membre WHERE id_equipe=$1 AND id_user=$2", [idEquipe, idUser]);
        return rows.length > 0;
    }
}
