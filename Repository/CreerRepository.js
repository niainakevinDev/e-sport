import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Creer } from "../Model/Creer.js";

export class CreerRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTournoisCreer() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT id_tournoi, id_createur, created_at FROM tournoi ORDER BY created_at DESC"
            );
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTournoisCreer:", error.message);
            throw error;
        }
    }

    async getTournoisCreer(idTournoi) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT id_tournoi, id_createur, created_at
                 FROM tournoi WHERE id_tournoi = $1`,
                [idTournoi]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTournoisCreer:", error.message);
            throw error;
        }
    }

    async NouveauTournois() {
        throw new Error(
            "La création passe par TournoisRepository.NouveauTournois et creer_tournoi()."
        );
    }

    async UpdateTournoisCreer() {
        throw new Error("Le créateur et la date de création d'un tournoi sont immuables.");
    }

    async DeleteTournoisCreer() {
        throw new Error("La relation créateur-tournoi ne peut pas être supprimée séparément.");
    }

    #creerModele(row) {
        return new Creer(row.id_tournoi, row.id_createur, row.created_at);
    }
}
