export class TypeTournois {
    #id_type;
    #libelle;
    #frais_creation;
    #frais_part_min;
    #frais_part_max;

    constructor(
        id_type = null,
        libelle = null,
        frais_creation = null,
        frais_part_min = null,
        frais_part_max = null
    ) {
        this.#id_type = id_type;
        this.#libelle = libelle;
        this.#frais_creation = frais_creation;
        this.#frais_part_min = frais_part_min;
        this.#frais_part_max = frais_part_max;
    }

    getIdType() {
        return this.#id_type;
    }

    setIdType(value) {
        this.#id_type = value;
    }

    getLibelleType() {
        return this.#libelle;
    }

    setLibelleType(value) {
        this.#libelle = value;
    }

    getFraisCreation() {
        return this.#frais_creation;
    }

    setFraisCreation(value) {
        this.#frais_creation = value;
    }

    getMinimumFraisParticipation() {
        return this.#frais_part_min;
    }

    setMinimumFraisParticipation(value) {
        this.#frais_part_min = value;
    }

    getMaximumFraisParticipation() {
        return this.#frais_part_max;
    }

    setMaximumFraisParticipation(value) {
        this.#frais_part_max = value;
    }

    getFraisPartMin() { return this.#frais_part_min; }
    setFraisPartMin(value) { this.#frais_part_min = value; }
    getFraisPartMax() { return this.#frais_part_max; }
    setFraisPartMax(value) { this.#frais_part_max = value; }
    getLibelle() { return this.#libelle; }
    setLibelle(value) { this.#libelle = value; }
}
