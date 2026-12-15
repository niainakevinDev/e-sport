export class PlanAbonnement {
    #id_plan;
    #code;
    #libelle;
    #duree_jours;
    #prix_aurea;
    #est_actif;

    constructor(
        id_plan = null,
        code = null,
        libelle = null,
        duree_jours = 30,
        prix_aurea = 0,
        est_actif = true
    ) {
        this.#id_plan = id_plan;
        this.#code = code;
        this.#libelle = libelle;
        this.#duree_jours = duree_jours;
        this.#prix_aurea = prix_aurea;
        this.#est_actif = est_actif;
    }

    getIdPlan() { return this.#id_plan; }
    getCode() { return this.#code; }
    getLibelle() { return this.#libelle; }
    getDureeJours() { return this.#duree_jours; }
    getPrixAurea() { return this.#prix_aurea; }
    getEstActif() { return this.#est_actif; }
}
