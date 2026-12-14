export class Transacteur {
    #id_compte;
    #telephone;
    #nom_titulaire;
    #operateur;
    #est_actif;

    constructor(
        id_compte = null,
        telephone = null,
        nom_titulaire = null,
        operateur = null,
        est_actif = true
    ) {
        this.#id_compte = id_compte;
        this.#telephone = telephone;
        this.#nom_titulaire = nom_titulaire;
        this.#operateur = operateur;
        this.#est_actif = est_actif;
    }

    getIdCompte() { return this.#id_compte; }
    setIdCompte(value) { this.#id_compte = value; }
    getTelephone() { return this.#telephone; }
    setTelephone(value) { this.#telephone = value; }
    getNomTitulaire() { return this.#nom_titulaire; }
    setNomTitulaire(value) { this.#nom_titulaire = value; }
    getOperateur() { return this.#operateur; }
    setOperateur(value) { this.#operateur = value; }
    getEstActif() { return this.#est_actif; }
    setEstActif(value) { this.#est_actif = value; }

    getIdTransacteur() { return this.#id_compte; }
    setIdTransacteur(value) { this.#id_compte = value; }
    getTelTransacteur() { return this.#telephone; }
    setTelTransacteur(value) { this.#telephone = value; }
    getNomTransacteur() { return this.#nom_titulaire; }
    setNomTransacteur(value) { this.#nom_titulaire = value; }
    getOperateurTransacteur() { return this.#operateur; }
    setOperateurTransacteur(value) { this.#operateur = value; }
}

export { Transacteur as ComptePlateforme };
