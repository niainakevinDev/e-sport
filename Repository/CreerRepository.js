import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Creer } from "../Model/Creer.js";

export class CreerRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTournoisCreer() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM creer");
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTournoisCreer:", error.message);
            throw error;
        }
    }

    async getTournoisCreer(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM creer WHERE id_tournois = $1",
                [idTournois]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTournoisCreer:", error.message);
            throw error;
        }
    }

    async NouveauTournois(creer) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "INSERT INTO creer (id_tournois, id_user) VALUES ($1, $2)",
                [creer.getIdTournois(), creer.getIdUser()]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur NouveauTournois:", error.message);
            throw error;
        }
    }

    async UpdateTournoisCreer(idTournois, champs) {
        try {
            const colonnes = {
                date_creation: "date_creation",
                heure_creation: "heure_creation",
                id_user: "id_user"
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
                `UPDATE creer SET ${affectations} WHERE id_tournois = $${valeurs.length + 1}`,
                [...valeurs, idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateTournoisCreer:", error.message);
            throw error;
        }
    }

    async DeleteTournoisCreer(idTournois) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rowCount } = await connexion.query(
                "DELETE FROM creer WHERE id_tournois = $1",
                [idTournois]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur DeleteTournoisCreer:", error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Creer(
            row.id_tournois,
            row.date_creation,
            row.heure_creation,
            row.id_user
        );
    }
}
