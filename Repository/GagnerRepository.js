import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Gagner } from "../Model/Gagner.js";

export class GagnerRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesGagnants() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM participe WHERE id_place IS NOT NULL ORDER BY id_tournoi, id_place"
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesGagnants:", error.message);
            throw error;
        }
    }

    async getUserGagnant(idTournoi, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM participe
                 WHERE id_tournoi = $1 AND id_place = $2`,
                [idTournoi, idPlace]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getUserGagnant:", error.message);
            throw error;
        }
    }

    async TousGagnantsDuTournois(idTournoi) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT id_user, id_tournoi, id_place, gain_aurea
                 FROM participe
                 WHERE id_tournoi = $1 AND id_place IS NOT NULL
                 ORDER BY id_place`,
                [idTournoi]
            );
            return rows;
        } catch (error) {
            console.error("Erreur GagnantsDuTournois:", error.message);
            throw error;
        }
    }

    async NouveauGagnant(gagnant) {
        return this.AttribuerPlace(
            gagnant.getIdTournois(),
            gagnant.getIdUser(),
            gagnant.getIdPlace()
        );
    }

    async AttribuerPlace(idTournoi, idUser, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(
                "SELECT attribuer_place($1, $2, $3)",
                [idTournoi, idUser, idPlace]
            );
            return true;
        } catch (error) {
            console.error("Erreur AttribuerPlace:", error.message);
            throw error;
        }
    }

    async AttribuerPlaceEquipe(idTournoi, idEquipe, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(
                "SELECT attribuer_place_equipe($1, $2, $3)",
                [idTournoi, idEquipe, idPlace]
            );
            return true;
        } catch (error) {
            console.error("Erreur AttribuerPlaceEquipe:", error.message);
            throw error;
        }
    }

    async UpdateGagnant(idTournoi, idPlace, champs) {
        if (!Object.hasOwn(champs, "id_user")) return false;
        const pool = await this.#ConnexionBd.Connect();
        const connexion = await pool.connect();
        try {
            await connexion.query("BEGIN");
            const { rowCount } = await connexion.query(
                `UPDATE participe SET id_place = NULL
                 WHERE id_tournoi = $1 AND id_place = $2`,
                [idTournoi, idPlace]
            );
            if (!rowCount) {
                await connexion.query("ROLLBACK");
                return false;
            }
            await connexion.query(
                "SELECT attribuer_place($1, $2, $3)",
                [idTournoi, champs.id_user, idPlace]
            );
            await connexion.query("COMMIT");
            return true;
        } catch (error) {
            await connexion.query("ROLLBACK");
            console.error("Erreur UpdateGagnant:", error.message);
            throw error;
        } finally {
            connexion.release();
        }
    }

    async DeleteGagnant(idTournoi, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE participe SET id_place = NULL
                 WHERE id_tournoi = $1 AND id_place = $2`,
                [idTournoi, idPlace]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteGagnant:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Gagner(
            row.id_user,
            row.id_tournoi,
            row.id_place,
            row.gain_aurea,
            row.created_at
        );
    }
}
