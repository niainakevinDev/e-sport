import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class AnnonceRepository {
    #ConnexionBd = new ConnexionBd();

    async Envoyer(idAuteur, idTournoi, { message, matchAt, roomId, roomPassword, visibleAt }) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "SELECT envoyer_annonce($1,$2,$3,$4,$5,$6,$7) AS id",
                [
                    idAuteur,
                    idTournoi,
                    message,
                    matchAt ?? null,
                    roomId ?? null,
                    roomPassword ?? null,
                    visibleAt ?? null
                ]
            );
            return rows[0].id;
        } catch (error) {
            console.error("Erreur Envoyer:", error.message);
            throw error;
        }
    }

    async AnnoncesTournoi(idUser, idTournoi) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "SELECT * FROM lire_annonces_tournoi($1,$2)",
                [idUser, idTournoi]
            );
            return rows;
        } catch (error) {
            console.error("Erreur AnnoncesTournoi:", error.message);
            throw error;
        }
    }
}
