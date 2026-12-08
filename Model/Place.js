export class Place {
    #id_place;
    #libelle_place;
    #pourcentage_gain;

    constructor(id_place = null, libelle_place = null, pourcentage_gain = null) {
        this.#id_place = id_place;
        this.#libelle_place = libelle_place;
        this.#pourcentage_gain = pourcentage_gain;
    }

    getIdPlace() {
        return this.#id_place;
    }

    setIdPlace(value) {
        this.#id_place = value;
    }

    getLibellePlace() {
        return this.#libelle_place;
    }

    setLibellePlace(value) {
        this.#libelle_place = value;
    }

    getPourcentageGain() {
        return this.#pourcentage_gain;
    }

    setPourcentageGain(value) {
        this.#pourcentage_gain = value;
    }
}
