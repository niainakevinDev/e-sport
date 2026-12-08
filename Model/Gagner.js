export class Gagner {
    #id_user;
    #id_tournois;
    #id_place;

    constructor(id_user = null, id_tournois = null, id_place = null) {
        this.#id_user = id_user;
        this.#id_tournois = id_tournois;
        this.#id_place = id_place;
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

    getIdPlace() {
        return this.#id_place;
    }

    setIdPlace(value) {
        this.#id_place = value;
    }
}
