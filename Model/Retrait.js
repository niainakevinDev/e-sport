export class Retrait {
    #id_retrait;
    #date_retrait;
    #heure_retrait;
    #solde_retrait;
    #est_effectue;
    #id_user;

    constructor(
        id_retrait = null,
        date_retrait = null,
        heure_retrait = null,
        solde_retrait = null,
        est_effectue = false,
        id_user = null
    ) {
        this.#id_retrait = id_retrait;
        this.#date_retrait = date_retrait;
        this.#heure_retrait = heure_retrait;
        this.#solde_retrait = solde_retrait;
        this.#est_effectue = est_effectue;
        this.#id_user = id_user;
    }

    getIdRetrait() {
        return this.#id_retrait;
    }

    setIdRetrait(value) {
        this.#id_retrait = value;
    }

    getDateRetrait() {
        return this.#date_retrait;
    }

    setDateRetrait(value) {
        this.#date_retrait = value;
    }

    getHeureRetrait() {
        return this.#heure_retrait;
    }

    setHeureRetrait(value) {
        this.#heure_retrait = value;
    }

    getSoldeRetrait() {
        return this.#solde_retrait;
    }

    setSoldeRetrait(value) {
        this.#solde_retrait = value;
    }

    getEstEffectue() {
        return this.#est_effectue;
    }

    setEstEffectue(value) {
        this.#est_effectue = value;
    }

    getIdUser() {
        return this.#id_user;
    }

    setIdUser(value) {
        this.#id_user = value;
    }
}
