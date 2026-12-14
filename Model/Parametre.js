export class Parametre {
    #cle;
    #valeur;

    constructor(cle = null, valeur = null) {
        this.#cle = cle;
        this.#valeur = valeur;
    }

    getCle() { return this.#cle; }
    getValeur() { return this.#valeur; }
}
