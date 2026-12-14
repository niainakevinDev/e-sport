import { ConnexionBd } from "../ConnexionBd/ConnexionBd.js";
import { Parametre } from "../Model/Parametre.js";

export class ParametreRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesParametres() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT cle, valeur FROM parametre ORDER BY cle"
            );
            return rows.map((row) => new Parametre(row.cle, row.valeur));
        } catch (error) {
            console.error("Erreur TousLesParametres:", error.message);
            throw error;
        }
    }

    async getTauxActuel() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT taux_actuel() AS taux_ar_par_aurea");
            return rows[0].taux_ar_par_aurea;
        } catch (error) {
            console.error("Erreur getTauxActuel:", error.message);
            throw error;
        }
    }

    async getParametre(cle) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query(
                "SELECT cle, valeur FROM parametre WHERE cle = $1",
                [cle]
            );
            return rows.length ? new Parametre(rows[0].cle, rows[0].valeur) : null;
        } catch (error) {
            console.error("Erreur getParametre:", error.message);
            throw error;
        }
    }
}
