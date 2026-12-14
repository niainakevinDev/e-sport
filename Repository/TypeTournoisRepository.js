import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { TypeTournois } from "../Model/TypeTournois.js";

export class TypeTournoisRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTypesTournois() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM type_tournoi");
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
                "SELECT * FROM type_tournoi WHERE id_type = $1",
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
            const { rows } = await connexion.query(
                `INSERT INTO type_tournoi
                    (libelle, frais_creation, frais_part_min, frais_part_max)
                 VALUES ($1, $2, $3, $4) RETURNING id_type`,
                [
                    type.getLibelleType(),
                    type.getFraisCreation(),
                    type.getFraisPartMin(),
                    type.getFraisPartMax()
                ]
            );
            return rows[0].id_type;
        } catch (error) {
            console.error("Erreur NouveauTypeTournois:", error.message);
            throw error;
        }
    }

    async UpdateTypeTournois(idType, champs) {
        try {
            const colonnes = {
                libelle: "libelle",
                frais_creation: "frais_creation",
                frais_part_min: "frais_part_min",
                frais_part_max: "frais_part_max"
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
                `UPDATE type_tournoi SET ${affectations} WHERE id_type = $${valeurs.length + 1}`,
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
                "DELETE FROM type_tournoi WHERE id_type = $1",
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
            row.libelle,
            row.frais_creation,
            row.frais_part_min,
            row.frais_part_max
        );
    }
}
