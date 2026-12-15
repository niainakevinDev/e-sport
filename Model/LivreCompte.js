export class LivreCompte {
    #id_operation;
    #id_user;
    #type;
    #montant_aurea;
    #id_depot;
    #id_retrait;
    #id_tournoi;
    #id_abonnement;
    #created_at;

    constructor(
        id_operation = null,
        id_user = null,
        type = null,
        montant_aurea = null,
        id_depot = null,
        id_retrait = null,
        id_tournoi = null,
        created_at = null,
        id_abonnement = null
    ) {
        this.#id_operation = id_operation;
        this.#id_user = id_user;
        this.#type = type;
        this.#montant_aurea = montant_aurea;
        this.#id_depot = id_depot;
        this.#id_retrait = id_retrait;
        this.#id_tournoi = id_tournoi;
        this.#id_abonnement = id_abonnement;
        this.#created_at = created_at;
    }

    getIdOperation() { return this.#id_operation; }
    getIdUser() { return this.#id_user; }
    getType() { return this.#type; }
    getMontantAurea() { return this.#montant_aurea; }
    getIdDepot() { return this.#id_depot; }
    getIdRetrait() { return this.#id_retrait; }
    getIdTournoi() { return this.#id_tournoi; }
    getIdAbonnement() { return this.#id_abonnement; }
    getCreatedAt() { return this.#created_at; }
}
