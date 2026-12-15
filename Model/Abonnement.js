export class Abonnement {
    #id_abonnement;
    #id_user;
    #id_plan;
    #date_debut;
    #date_fin;
    #prix_paye;
    #statut;
    #created_at;
    #plan_code;
    #plan_libelle;

    constructor(
        id_abonnement = null,
        id_user = null,
        id_plan = null,
        date_debut = null,
        date_fin = null,
        prix_paye = null,
        statut = null,
        created_at = null,
        plan_code = null,
        plan_libelle = null
    ) {
        this.#id_abonnement = id_abonnement;
        this.#id_user = id_user;
        this.#id_plan = id_plan;
        this.#date_debut = date_debut;
        this.#date_fin = date_fin;
        this.#prix_paye = prix_paye;
        this.#statut = statut;
        this.#created_at = created_at;
        this.#plan_code = plan_code;
        this.#plan_libelle = plan_libelle;
    }

    getIdAbonnement() { return this.#id_abonnement; }
    getIdUser() { return this.#id_user; }
    getIdPlan() { return this.#id_plan; }
    getDateDebut() { return this.#date_debut; }
    getDateFin() { return this.#date_fin; }
    getPrixPaye() { return this.#prix_paye; }
    getStatut() { return this.#statut; }
    getCreatedAt() { return this.#created_at; }
    getPlanCode() { return this.#plan_code; }
    getPlanLibelle() { return this.#plan_libelle; }
}
