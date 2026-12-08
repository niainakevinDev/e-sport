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

    async getParticipationAUnTournois(idUser, idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM participe
                 WHERE id_user = $1 AND id_tournois = $2`,
                [idUser, idTournois]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getParticipationAUnTournois:", error.message);
            throw error;
        }
    }

    async ParticipantsDuTournois(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT p.*, u.nom_user
                 FROM participe p
                 JOIN utilisateur u ON u.id_user = p.id_user
                 WHERE p.id_tournois = $1`,
                [idTournois]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur ParticipantsDuTournois:", error.message);
            throw error;
        }
    }

    async NouveauParticipant(participation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `INSERT INTO participe (id_user, id_tournois, id_jeux_ff)
                 VALUES ($1, $2, $3)`,
                [
                    participation.getIdUser(),
                    participation.getIdTournois(),
                    participation.getIdJeuxFf()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauParticipant:", error.message);
            throw error;
        }
    }

    async UpdateParticipant(idUser, idTournois, champs) {
        try {
            if (!Object.hasOwn(champs, "id_jeux_ff")) return false;
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE participe SET id_jeux_ff = $1
                 WHERE id_user = $2 AND id_tournois = $3`,
                [champs.id_jeux_ff, idUser, idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateParticipant:", error.message);
            throw error;
        }
    }

    async DeleteParticipant(idUser, idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM participe WHERE id_user = $1 AND id_tournois = $2",
                [idUser, idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteParticipant:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Participe(row.id_user, row.id_tournois, row.id_jeux_ff);
    }
}
