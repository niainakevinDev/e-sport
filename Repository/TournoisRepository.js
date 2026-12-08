import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Tournois } from "../Model/Tournois.js";

export class TournoisRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTournois() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT t.*, tt.libelle_type
                 FROM tournois t
                 JOIN type_tournois tt ON tt.id_type = t.id_type`
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTournois:", error.message);
            throw error;
        }
    }

    async getTournoisById(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM tournois WHERE id_tournois = $1",
                [idTournois]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTournoisById:", error.message);
            throw error;
        }
    }

    async NouveauTournois(tournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `INSERT INTO tournois (date_et_heure, frais_participation, id_type)
                 VALUES ($1, $2, $3)`,
                [
                    tournois.getDateEtHeure(),
                    tournois.getFraisParticipation(),
                    tournois.getIdType()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauTournois:", error.message);
            throw error;
        }
    }

    async UpdateTournois(idTournois, champs) {
        try {
            const colonnes = {
                date_et_heure: "date_et_heure",
                frais_participation: "frais_participation",
                id_type: "id_type"
            };
            const modifications = Object.entries(colonnes)
                .filter(([cle]) => Object.hasOwn(champs, cle));
            if (!modifications.length) return false;

            const connexion = await this.#ConnexionBd.Connect();
            const affectations = modifications
                .map(([, colonne], index) => `${colonne} = $${index + 1}`)
                .join(", ");
            const valeurs = modifications.map(([cle]) => champs[cle]);
            const { rowCount } = await connexion.query(
                `UPDATE tournois SET ${affectations} WHERE id_tournois = $${valeurs.length + 1}`,
                [...valeurs, idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateTournois:", error.message);
            throw error;
        }
    }

    async DeleteTournois(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM tournois WHERE id_tournois = $1",
                [idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteTournois:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Tournois(
            row.id_tournois,
            row.date_et_heure,
            row.frais_participation,
            row.id_type
        );
    }
}
