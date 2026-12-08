export class TypeTournois {
    #id_type;
    #libelle_type;
    #frais_creation;
    #minimum_frais_participation;
    #maximum_frais_participation;

    constructor(
        id_type = null,
        libelle_type = null,
        frais_creation = null,
        minimum_frais_participation = null,
        maximum_frais_participation = null
    ) {
        this.#id_type = id_type;
        this.#libelle_type = libelle_type;
        this.#frais_creation = frais_creation;
        this.#minimum_frais_participation = minimum_frais_participation;
        this.#maximum_frais_participation = maximum_frais_participation;
    }

    getIdType() {
        return this.#id_type;
    }

    setIdType(value) {
        this.#id_type = value;
    }

    getLibelleType() {
        return this.#libelle_type;
    }

    setLibelleType(value) {
        this.#libelle_type = value;
    }

    getFraisCreation() {
        return this.#frais_creation;
    }

    setFraisCreation(value) {
        this.#frais_creation = value;
    }

    getMinimumFraisParticipation() {
        return this.#minimum_frais_participation;
    }

    setMinimumFraisParticipation(value) {
        this.#minimum_frais_participation = value;
    }

    getMaximumFraisParticipation() {
        return this.#maximum_frais_participation;
    }

    setMaximumFraisParticipation(value) {
        this.#maximum_frais_participation = value;
    }
}
