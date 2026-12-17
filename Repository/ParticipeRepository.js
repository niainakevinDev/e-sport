import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Participe } from "../Model/Participe.js";

export class ParticipeRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesParticipation() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM participe");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesParticipation:", error.message);
            throw error;
        }
    }

    async getParticipationAUnTournois(idUser, idTournoi) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM participe WHERE id_user = $1 AND id_tournoi = $2",
                [idUser, idTournoi]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getParticipationAUnTournois:", error.message);
            throw error;
        }
    }

    async ParticipantsDuTournois(idTournoi, options = null) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            let rows;
            if (options) {
                const { rows: countRows } = await connexion.query(
                    "SELECT COUNT(*) AS total FROM participe WHERE id_tournoi = $1",
                    [idTournoi]
                );
                ({ rows } = await connexion.query(
                    `SELECT * FROM participe WHERE id_tournoi = $1
                     ORDER BY created_at, id_user
                     LIMIT $2 OFFSET $3`,
                    [idTournoi, options.limit, (options.page - 1) * options.limit]
                ));
                return {
                    items: rows.map((row) => this.#creerModele(row)),
                    total: Number(countRows[0].total)
                };
            }
            ({ rows } = await connexion.query(
                "SELECT * FROM participe WHERE id_tournoi = $1 ORDER BY created_at, id_user",
                [idTournoi]
            ));
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur ParticipantsDuTournois:", error.message);
            throw error;
        }
    }

    async NouveauParticipant(participant, idTournoi = null) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const idUser = idTournoi === null
                ? participant.getIdUser()
                : participant;
            const tournamentId = idTournoi === null
                ? participant.getIdTournoi()
                : idTournoi;
            await connexion.query(
                "SELECT inscrire_tournoi($1, $2)",
                [idUser, tournamentId]
            );
            return true;
        } catch (error) {
            console.error("Erreur NouveauParticipant:", error.message);
            throw error;
        }
    }

    async InscrireEquipe(idChef, idTournoi, idEquipe) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT inscrire_equipe_tournoi($1, $2, $3) AS nb",
                [idChef, idTournoi, idEquipe]
            );
            return rows[0].nb;
        } catch (error) {
            console.error("Erreur InscrireEquipe:", error.message);
            throw error;
        }
    }

    async UpdateParticipant(idUser, idTournoi, idJeuFf) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE participe SET id_jeu_ff = $1
                 WHERE id_user = $2 AND id_tournoi = $3`,
                [idJeuFf, idUser, idTournoi]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateParticipant:", error.message);
            throw error;
        }
    }

    async DeleteParticipant() {
        throw new Error(
            "Le schéma ne définit pas de retrait individuel avec remboursement; l'inscription ne peut pas être supprimée directement."
        );
    }

    #creerModele(row) {
        return new Participe(
            row.id_user,
            row.id_tournoi,
            row.id_jeu_ff,
            row.id_place,
            row.gain_aurea,
            row.created_at,
            row.id_equipe
        );
    }
}
