import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { TypeTournois } from "../Model/TypeTournois.js";

export class TypeTournoisRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTypesTournois() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM type_tournois");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTypesTournois:", error.message);
            throw error;
        }
    }

    async getTypeTournoisById(idType) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM type_tournois WHERE id_type = $1",
                [idType]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTypeTournoisById:", error.message);
            throw error;
        }
    }

    async NouveauTypeTournois(type) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                `INSERT INTO type_tournois
                    (libelle_type, frais_creation, minimum_frais_participation,
                     maximum_frais_participation)
                 VALUES ($1, $2, $3, $4)`,
                [
                    type.getLibelleType(),
                    type.getFraisCreation(),
                    type.getMinimumFraisParticipation(),
                    type.getMaximumFraisParticipation()
                ]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauTypeTournois:", error.message);
            throw error;
        }
    }

    async UpdateTypeTournois(idType, champs) {
        try {
            const colonnes = {
                libelle_type: "libelle_type",
                frais_creation: "frais_creation",
                minimum_frais_participation: "minimum_frais_participation",
                maximum_frais_participation: "maximum_frais_participation"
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
                `UPDATE type_tournois SET ${affectations} WHERE id_type = $${valeurs.length + 1}`,
                [...valeurs, idType]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateTypeTournois:", error.message);
            throw error;
        }
    }

    async DeleteTypeTournois(idType) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM type_tournois WHERE id_type = $1",
                [idType]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteTypeTournois:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new TypeTournois(
            row.id_type,
            row.libelle_type,
            row.frais_creation,
            row.minimum_frais_participation,
            row.maximum_frais_participation
        );
    }
}
