export class Participe {
    #id_user;
    #id_tournois;
    #id_jeux_ff;

    constructor(id_user = null, id_tournois = null, id_jeux_ff = null) {
        this.#id_user = id_user;
        this.#id_tournois = id_tournois;
        this.#id_jeux_ff = id_jeux_ff;
    }

    getIdUser() {
        return this.#id_user;
    }

    setIdUser(value) {
        this.#id_user = value;
    }

    getIdTournois() {
        return this.#id_tournois;
    }

    setIdTournois(value) {
        this.#id_tournois = value;
    }

    getIdJeuxFf() {
        return this.#id_jeux_ff;
    }

    setIdJeuxFf(value) {
        this.#id_jeux_ff = value;
    }
}
