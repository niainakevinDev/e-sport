export class Tournois {
    #id_tournois;
    #date_et_heure;
    #frais_participation;
    #id_type;

    constructor(
        id_tournois = null,
        date_et_heure = null,
        frais_participation = null,
        id_type = null
    ) {
        this.#id_tournois = id_tournois;
        this.#date_et_heure = date_et_heure;
        this.#frais_participation = frais_participation;
        this.#id_type = id_type;
    }

    getIdTournois() {
        return this.#id_tournois;
    }

    setIdTournois(value) {
        this.#id_tournois = value;
    }

    getDateEtHeure() {
        return this.#date_et_heure;
    }

    setDateEtHeure(value) {
        this.#date_et_heure = value;
    }

    getFraisParticipation() {
        return this.#frais_participation;
    }

    setFraisParticipation(value) {
        this.#frais_participation = value;
    }

    getIdType() {
        return this.#id_type;
    }

    setIdType(value) {
        this.#id_type = value;
    }
}
