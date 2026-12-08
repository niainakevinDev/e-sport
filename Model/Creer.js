export class Creer {
    #id_tournois;
    #date_creation;
    #heure_creation;
    #id_user;

    constructor(
        id_tournois = null,
        date_creation = null,
        heure_creation = null,
        id_user = null
    ) {
        this.#id_tournois = id_tournois;
        this.#date_creation = date_creation;
        this.#heure_creation = heure_creation;
        this.#id_user = id_user;
    }

    getIdTournois() {
        return this.#id_tournois;
    }

    setIdTournois(value) {
        this.#id_tournois = value;
    }

    getDateCreation() {
        return this.#date_creation;
    }

    setDateCreation(value) {
        this.#date_creation = value;
    }

    getHeureCreation() {
        return this.#heure_creation;
    }

    setHeureCreation(value) {
        this.#heure_creation = value;
    }

    getIdUser() {
        return this.#id_user;
    }

    setIdUser(value) {
        this.#id_user = value;
    }
}
