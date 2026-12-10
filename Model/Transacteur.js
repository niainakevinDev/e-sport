export class Transacteur{
    #id_transacteur;
    #telTransacteur;
    #nomTransacteur;
    #operateurTransacteur;

    constructor() {

    }

    getIdTransacteur() {
        return this.#id_transacteur;
    }
    getTelTransacteur() {
        return this.#telTransacteur;
    }
    getNomTransacteur() {
        return this.#nomTransacteur;
    }
    getOperateurTransacteur() {
        return this.#operateurTransacteur;
    }
    setIdTransacteur(id_transacteur) { 
        return this.#id_transacteur = id_transacteur;
    }
    setTelTransacteur(telTransacteur) {
        return this.#telTransacteur = telTransacteur;
    }
    setNomTransacteur(nomTransacteur) {
        return this.#nomTransacteur = nomTransacteur;
    }   
    setOperateurTransacteur(operateurTransacteur) {
        return this.#operateurTransacteur = operateurTransacteur;
    }
}