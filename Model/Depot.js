export class Depot {
    #id_depot;
    #reference;
    #montant_ar;
    #taux_ar_par_aurea;
    #qt_aurea;
    #id_user;
    #id_valideur;
    #id_compte_plateforme;
    #statut;
    #created_at;
    #validated_at;

    constructor(
        id_depot = null,
        reference = null,
        montant_ar = null,
        taux_ar_par_aurea = null,
        qt_aurea = null,
        id_user = null,
        id_valideur = null,
        id_compte_plateforme = null,
        statut = "en_attente",
        created_at = null,
        validated_at = null
    ) {
        this.#id_depot = id_depot;
        this.#reference = reference;
        this.#montant_ar = montant_ar;
        this.#taux_ar_par_aurea = taux_ar_par_aurea;
        this.#qt_aurea = qt_aurea;
        this.#id_user = id_user;
        this.#id_valideur = id_valideur;
        this.#id_compte_plateforme = id_compte_plateforme;
        this.#statut = statut;
        this.#created_at = created_at;
        this.#validated_at = validated_at;
    }

    get id_depot() { return this.#id_depot; }
    set id_depot(value) { this.#id_depot = value; }
    get reference() { return this.#reference; }
    set reference(value) { this.#reference = value; }
    get montant_ar() { return this.#montant_ar; }
    set montant_ar(value) { this.#montant_ar = value; }
    get taux_ar_par_aurea() { return this.#taux_ar_par_aurea; }
    set taux_ar_par_aurea(value) { this.#taux_ar_par_aurea = value; }
    get qt_aurea() { return this.#qt_aurea; }
    set qt_aurea(value) { this.#qt_aurea = value; }
    get id_user() { return this.#id_user; }
    set id_user(value) { this.#id_user = value; }
    get id_valideur() { return this.#id_valideur; }
    set id_valideur(value) { this.#id_valideur = value; }
    get id_compte_plateforme() { return this.#id_compte_plateforme; }
    set id_compte_plateforme(value) { this.#id_compte_plateforme = value; }
    get statut() { return this.#statut; }
    set statut(value) { this.#statut = value; }
    get created_at() { return this.#created_at; }
    set created_at(value) { this.#created_at = value; }
    get validated_at() { return this.#validated_at; }
    set validated_at(value) { this.#validated_at = value; }

    getIdDepot() { return this.#id_depot; }
    setIdDepot(value) { this.#id_depot = value; }
    getReferenceDepot() { return this.#reference; }
    setReferenceDepot(value) { this.#reference = value; }
    getMontantDepot() { return this.#montant_ar; }
    setMontantDepot(value) { this.#montant_ar = value; }
    getIdUser() { return this.#id_user; }
    setIdUser(value) { this.#id_user = value; }
    getTauxArParAurea() { return this.#taux_ar_par_aurea; }
    setTauxArParAurea(value) { this.#taux_ar_par_aurea = value; }
    getQtAurea() { return this.#qt_aurea; }
    setQtAurea(value) { this.#qt_aurea = value; }
    getIdValideur() { return this.#id_valideur; }
    setIdValideur(value) { this.#id_valideur = value; }
    getIdComptePlateforme() { return this.#id_compte_plateforme; }
    setIdComptePlateforme(value) { this.#id_compte_plateforme = value; }
    getStatut() { return this.#statut; }
    setStatut(value) { this.#statut = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }
    getValidatedAt() { return this.#validated_at; }
    setValidatedAt(value) { this.#validated_at = value; }
}
