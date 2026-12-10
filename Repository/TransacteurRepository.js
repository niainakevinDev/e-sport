import {Transacteur} from "../Model/index.js";
import {ConnexionBd} from "../ConnexionBd/ConnexionBd.js";

export class TransacteurRepository {
    #ConnexionBd = new ConnexionBd();

    async TousLesTransacteurs() {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const { rows } = await connexion.query("SELECT * FROM transacteur");
            return rows.map((row) => creerModele(row));
        } catch (error) {
            console.error("Erreur TousLesTransacteurs:", error.message);
            return null;
        }
    }
    async supprimerTransacteur(idTransacteur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const row = await connexion.query(
                "DELETE FROM transacteur WHERE id_transacteur = $1",
                [idTransacteur]
            );
            return row.rowCount > 0;
        } catch (error) {
            console.error("Erreur supprimerTransacteur:", error.message);
            return false;
        }
    }
    async NouveauTransacteur(transacteur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();    
        const row = await connexion.query(
            "INSERT INTO transacteur (tel_transacteur, nom_transacteur, operateur_transacteur) VALUES ($1, $2, $3)",
            [
                transacteur.getTelTransacteur(),
                transacteur.getNomTransacteur(),
                transacteur.getOperateurTransacteur()
            ]
        );
        return row.rowCount > 0;
    } catch (error) {
        console.error("Erreur NouveauTransacteur:", error.message);
        return false;
    }
}

    async ModifierTransacteur(transacteur) {
        try{
            const connexion = await this.#ConnexionBd.Connect();
            const row = await connexion.query(
                "UPDATE transacteur SET tel_transacteur = $1, nom_transacteur = $2, operateur_transacteur = $3 WHERE id_transacteur = $4",
                [
                    transacteur.getTelTransacteur(),
                    transacteur.getNomTransacteur(),
                    transacteur.getOperateurTransacteur(),
                    transacteur.getIdTransacteur()
                ]
            );
            return row.rowCount > 0;
        } catch (error) {
            console.error("Erreur ModifierTransacteur:", error.message);
            return false;
        }
    }
    async SupprimerTransacteur(idTransacteur) {
     try {
        const connexion = await this.#ConnexionBd.Connect();
        const row = await connexion.query(
            "DELETE FROM transacteur WHERE id_transacteur = $1",
            [idTransacteur]
        );
        return row.rowCount > 0;
     } catch (error) {
        console.log("Erreur SupprimerTransacteur:", error.message);
        return false;
     }
    }
    async getTransacteurParId(idTransacteur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const row = await connexion.query(
                "SELECT * FROM transacteur WHERE id_transacteur = $1",
                [idTransacteur]
            );
            return row.rows.length > 0 ? creerModele(row.rows[0]) : null;
        } catch (error) {
            console.error("Erreur getTransacteurParId:", error.message);
            return null;
        }
    }
    async RechercherTransacteur(nomTransacteur, telTransacteur, operateurTransacteur) {
        try {
            const connexion = await this.#ConnexionBd.Connect();
            const row = await connexion.query(
                "SELECT * FROM transacteur WHERE nom_transacteur ILIKE $1 AND tel_transacteur ILIKE $2 AND operateur_transacteur ILIKE $3",
                [`%${nomTransacteur}%`, `%${telTransacteur}%`, `%${operateurTransacteur}%`]
            );
            return row.rows.map(creerModele);
        } catch (error) {
            console.error("Erreur RechercherTransacteur:", error.message);
            return null;
        }
    }
}
function creerModele(row) {
    const transacteur = new Transacteur();
    transacteur.setIdTransacteur(row.id_transacteur);
    transacteur.setTelTransacteur(row.tel_transacteur);
    transacteur.setNomTransacteur(row.nom_transacteur);
    transacteur.setOperateurTransacteur(row.operateur_transacteur);
    return transacteur;
}