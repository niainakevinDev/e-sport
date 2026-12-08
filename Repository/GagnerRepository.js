import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Gagner } from "../Model/Gagner.js";

export class GagnerRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesGagnants() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM gagner");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesGagnants:", error.message);
            throw error;
        }
    }

    async getGain(idTournois, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT * FROM gagner
                 WHERE id_tournois = $1 AND id_place = $2`,
                [idTournois, idPlace]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getGain:", error.message);
            throw error;
        }
    }

    async GagnantsDuTournois(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT g.*, u.nom_user, p.libelle_place
                 FROM gagner g
                 JOIN utilisateur u ON u.id_user = g.id_user
                 JOIN place p ON p.id_place = g.id_place
                 WHERE g.id_tournois = $1`,
                [idTournois]
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur GagnantsDuTournois:", error.message);
            throw error;
        }
    }

    async NouveauGagnant(gagnant) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "INSERT INTO gagner (id_user, id_tournois, id_place) VALUES ($1, $2, $3)",
                [
                    gagnant.getIdUser(),
                    gagnant.getIdTournois(),
                    gagnant.getIdPlace()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauGagnant:", error.message);
            throw error;
        }
    }

    async UpdateGagnant(idTournois, idPlace, champs) {
        try {
            if (!Object.hasOwn(champs, "id_user")) return false;
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `UPDATE gagner SET id_user = $1
                 WHERE id_tournois = $2 AND id_place = $3`,
                [champs.id_user, idTournois, idPlace]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateGagnant:", error.message);
            throw error;
        }
    }

    async DeleteGagnant(idTournois, idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM gagner WHERE id_tournois = $1 AND id_place = $2",
                [idTournois, idPlace]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteGagnant:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Gagner(row.id_user, row.id_tournois, row.id_place);
    }
}
