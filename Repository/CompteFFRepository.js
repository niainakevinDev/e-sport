import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";

export class CompteFFRepository {
    #ConnexionBd = new ConnexionBd();

    async ComptesUtilisateur(idUser) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "SELECT * FROM compte_ff WHERE id_user=$1 ORDER BY est_principal DESC, created_at",
                [idUser]
            );
            return rows;
        } catch (error) {
            console.error("Erreur ComptesUtilisateur:", error.message);
            throw error;
        }
    }

    async getCompteById(idCompte) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "SELECT * FROM compte_ff WHERE id_compteff=$1",
                [idCompte]
            );
            return rows[0] ?? null;
        } catch (error) {
            console.error("Erreur getCompteById:", error.message);
            throw error;
        }
    }

    async NouveauCompte(idUser, identifiant, pseudo) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rows } = await pool.query(
                "INSERT INTO compte_ff (id_user, identifiant_ff, pseudo) VALUES ($1,$2,$3) RETURNING id_compteff",
                [idUser, identifiant, pseudo ?? null]
            );
            return rows[0].id_compteff;
        } catch (error) {
            console.error("Erreur NouveauCompte:", error.message);
            throw error;
        }
    }

    async ModifierCompte(idCompte, idUser, champs) {
        try {
            const allowed = { identifiant_ff: "identifiant_ff", pseudo: "pseudo" };
            const modifications = Object.entries(allowed)
                .filter(([key]) => Object.hasOwn(champs, key));
            if (!modifications.length) return false;
            const pool = await this.#ConnexionBd.Connect();
            const sets = modifications.map(([, column], index) => `${column}=$${index + 1}`);
            const values = modifications.map(([key]) => champs[key]);
            const { rowCount } = await pool.query(
                `UPDATE compte_ff SET ${sets.join(", ")}
                 WHERE id_compteff=$${values.length + 1} AND id_user=$${values.length + 2}`,
                [...values, idCompte, idUser]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur ModifierCompte:", error.message);
            throw error;
        }
    }

    async SupprimerCompte(idCompte, idUser) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            const { rowCount } = await pool.query(
                "DELETE FROM compte_ff WHERE id_compteff=$1 AND id_user=$2",
                [idCompte, idUser]
            );
            return rowCount > 0;
        } catch (error) {
            console.error("Erreur SupprimerCompte:", error.message);
            throw error;
        }
    }

    async DefinirPrincipal(idUser, idCompte) {
        try {
            const pool = await this.#ConnexionBd.Connect();
            await pool.query("SELECT definir_compte_principal($1,$2)", [idUser, idCompte]);
            return true;
        } catch (error) {
            console.error("Erreur DefinirPrincipal:", error.message);
            throw error;
        }
    }
}
