export class Gagner {
    #id_user;
    #id_tournois;
    #id_place;
    #gain_aurea;
    #created_at;

    constructor(id_user = null, id_tournois = null, id_place = null, gain_aurea = null, created_at = null) {
        this.#id_user = id_user;
        this.#id_tournois = id_tournois;
        this.#id_place = id_place;
        this.#gain_aurea = gain_aurea;
        this.#created_at = created_at;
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

    getGainAurea() {
        return this.#gain_aurea;
    }

    setGainAurea(value) {
        this.#gain_aurea = value;
    }

    getCreatedAt() {
        return this.#created_at;
    }

    setCreatedAt(value) {
        this.#created_at = value;
    }
}
