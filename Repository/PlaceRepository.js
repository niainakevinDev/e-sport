import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Place } from "../Model/Place.js";

export class PlaceRepository {
    #ConnexionBd = new ConnexionBd();

    async ToutesLesPlaces() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM place");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur ToutesLesPlaces:", error.message);
            throw error;
        }
    }

    async getPlaceById(idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM place WHERE id_place = $1",
                [idPlace]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getPlaceById:", error.message);
            throw error;
        }
    }

    async NouvellePlace(place) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "INSERT INTO place (libelle_place, pourcentage_gain) VALUES ($1, $2)",
                [place.getLibellePlace(), place.getPourcentageGain()]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouvellePlace:", error.message);
            throw error;
        }
    }

    async UpdatePlace(idPlace, champs) {
        try {
            const colonnes = {
                libelle_place: "libelle_place",
                pourcentage_gain: "pourcentage_gain"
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
                `UPDATE place SET ${affectations} WHERE id_place = $${valeurs.length + 1}`,
                [...valeurs, idPlace]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdatePlace:", error.message);
            throw error;
        }
    }

    async DeletePlace(idPlace) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM place WHERE id_place = $1",
                [idPlace]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeletePlace:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Place(row.id_place, row.libelle_place, row.pourcentage_gain);
    }
}
