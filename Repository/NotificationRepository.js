import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class NotificationRepository {
    #ConnexionBd = new ConnexionBd();

    async MesNotifications(idUser, limit, avantId = null) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                `SELECT * FROM notification
                 WHERE id_user=$1 AND ($3::bigint IS NULL OR id_notification<$3)
                 ORDER BY id_notification DESC LIMIT $2`,
                [idUser, limit, avantId]
            );
            return rows;
        } catch (error) {
            console.error("Erreur MesNotifications:", error.message);
            throw error;
        }
    }

    async NombreNonLues(idUser) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "SELECT COUNT(*)::int AS n FROM notification WHERE id_user=$1 AND lu_le IS NULL",
                [idUser]
            );
            return rows[0].n;
        } catch (error) {
            console.error("Erreur NombreNonLues:", error.message);
            throw error;
        }
    }

    async MarquerLue(idUser, idNotification) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            await pool.query(
                `UPDATE notification SET lu_le=now()
                 WHERE id_notification=$2 AND id_user=$1 AND lu_le IS NULL`,
                [idUser, idNotification]
            );
            return true;
        } catch (error) {
            console.error("Erreur MarquerLue:", error.message);
            throw error;
        }
    }

    async ToutMarquerLu(idUser) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            await pool.query(
                "UPDATE notification SET lu_le=now() WHERE id_user=$1 AND lu_le IS NULL",
                [idUser]
            );
            return true;
        } catch (error) {
            console.error("Erreur ToutMarquerLu:", error.message);
            throw error;
        }
    }
}
