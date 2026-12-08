export class Depot {
    #id_depot;
    #reference_depot;
    #montant_depot;
    #date_depot;
    #heure_depot;
    #est_valide;
    #id_user;

    constructor(
        id_depot = null,
        reference_depot = null,
        montant_depot = null,
        date_depot = null,
        heure_depot = null,
        est_valide = false,
        id_user = null
    ) {
        this.#id_depot = id_depot;
        this.#reference_depot = reference_depot;
        this.#montant_depot = montant_depot;
        this.#date_depot = date_depot;
        this.#heure_depot = heure_depot;
        this.#est_valide = est_valide;
        this.#id_user = id_user;
    }

    getIdDepot() {
        return this.#id_depot;
    }

    setIdDepot(value) {
        this.#id_depot = value;
    }

    getReferenceDepot() {
        return this.#reference_depot;
    }

    setReferenceDepot(value) {
        this.#reference_depot = value;
    }

    getMontantDepot() {
        return this.#montant_depot;
    }

    setMontantDepot(value) {
        this.#montant_depot = value;
    }

    getDateDepot() {
        return this.#date_depot;
    }

    setDateDepot(value) {
        this.#date_depot = value;
    }

    getHeureDepot() {
        return this.#heure_depot;
    }

    setHeureDepot(value) {
        this.#heure_depot = value;
    }

    getEstValide() {
        return this.#est_valide;
    }

    setEstValide(value) {
        this.#est_valide = value;
    }

    getIdUser() {
        return this.#id_user;
    }

    setIdUser(value) {
        this.#id_user = value;
    }
}
