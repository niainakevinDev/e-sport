export class Place {
    #id_place;
    #libelle;
    #pourcentage_gain;

    constructor(id_place = null, libelle = null, pourcentage_gain = null) {
        this.#id_place = id_place;
        this.#libelle = libelle;
        this.#pourcentage_gain = pourcentage_gain;
    }

    getIdPlace() {
        return this.#id_place;
    }

    setIdPlace(value) {
        this.#id_place = value;
    }

    getLibellePlace() {
        return this.#libelle;
    }

    setLibellePlace(value) {
        this.#libelle = value;
    }

    getPourcentageGain() {
        return this.#pourcentage_gain;
    }

    setPourcentageGain(value) {
        this.#pourcentage_gain = value;
    }

    getLibelle() {
        return this.#libelle;
    }

    setLibelle(value) {
        this.#libelle = value;
    }
}
