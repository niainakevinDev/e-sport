import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Tournois } from "../Model/Tournois.js";

export class TournoisRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTournois(options = null) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const baseQuery = `SELECT t.*, tt.libelle
                               FROM tournoi t
                               JOIN type_tournoi tt ON tt.id_type = t.id_type`;
            let rows;
            if (options) {
                const filters = [];
                const values = [];
                if (options.status) {
                    filters.push(`t.statut = $${values.push(options.status)}`);
                }
                if (options.typeId) {
                    filters.push(`t.id_type = $${values.push(options.typeId)}`);
                }
                const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
                const { rows: countRows } = await connexion.query(
                    `SELECT COUNT(*) AS total FROM tournoi t ${where}`,
                    values
                );
                ({ rows } = await connexion.query(
                    `${baseQuery} ${where}
                     ORDER BY t.date_debut, t.id_tournoi
                     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                    [...values, options.limit, (options.page - 1) * options.limit]
                ));
                return {
                    items: rows.map((row) => this.#creerModele(row)),
                    total: Number(countRows[0].total)
                };
            }
            ({ rows } = await connexion.query(
                `${baseQuery} ORDER BY t.date_debut, t.id_tournoi`
            ));
            return rows.map((row) => this.#creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTournois:", error.message);
            throw error;
        }
    }

    async getTournoisById(idTournoi) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT * FROM tournoi WHERE id_tournoi = $1",
                [idTournoi]
            );
            return rows.length ? this.#creerModele(rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTournoisById:", error.message);
            throw error;
        }
    }

    async NouveauTournois(tournoi, mode = "solo") {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                `SELECT creer_tournoi($1, $2, $3, $4, $5, $6) AS id_tournoi`,
                [
                    tournoi.getIdCreateur(),
                    tournoi.getIdType(),
                    tournoi.getDateDebut(),
                    tournoi.getFraisParticipation(),
                    tournoi.getMaxParticipants(),
                    mode
                ]
            );
            return rows[0].id_tournoi;
        } catch (error) {
            console.error("Erreur NouveauTournois:", error.message);
            throw error;
        }
    }

    async UpdateTournois(idTournoi, champs) {
        try {
            const colonnes = {
                id_type: "id_type",
                date_debut: "date_debut",
                frais_participation: "frais_participation",
                max_participants: "max_participants"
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
                `UPDATE tournoi SET ${affectations} WHERE id_tournoi = $${valeurs.length + 1}`,
                [...valeurs, idTournoi]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur UpdateTournois:", error.message);
            throw error;
        }
    }

    async DeleteTournois() {
        throw new Error(
            "Un tournoi est conservé dans l'historique; utilisez AnnulerTournois pour le clôturer et rembourser les participants."
        );
    }

    async TerminerTournois(idTournoi) {
        return this.#executerFonction("terminer_tournoi", [idTournoi], "TerminerTournois");
    }

    async AnnulerTournois(idTournoi) {
        return this.#executerFonction("annuler_tournoi", [idTournoi], "AnnulerTournois");
    }

    async #executerFonction(fonction, valeurs, operation) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            await connexion.query(`SELECT ${fonction}(${valeurs.map((_, i) => `$${i + 1}`).join(", ")})`, valeurs);
            return true;
        } catch (error) {
            console.error(`Erreur ${operation}:`, error.message);
            throw error;
        }
    }

    #creerModele(row) {
        return new Tournois(
            row.id_tournoi,
            row.id_type,
            row.id_createur,
            row.date_debut,
            row.frais_participation,
            row.max_participants,
            row.statut,
            row.created_at,
            row.gain_createur,
            row.commission_plateforme,
            row.mode
        );
    }
}
