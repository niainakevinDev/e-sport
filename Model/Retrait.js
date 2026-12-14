export class Retrait {
    #id_retrait;
    #id_user;
    #montant_aurea;
    #taux_ar_par_aurea;
    #montant_ar;
    #telephone_destinataire;
    #operateur_destinataire;
    #id_compte_plateforme;
    #reference_paiement;
    #id_valideur;
    #statut;
    #created_at;
    #processed_at;

    constructor(
        id_retrait = null,
        id_user = null,
        montant_aurea = null,
        taux_ar_par_aurea = null,
        montant_ar = null,
        telephone_destinataire = null,
        operateur_destinataire = null,
        id_compte_plateforme = null,
        reference_paiement = null,
        id_valideur = null,
        statut = "en_attente",
        created_at = null,
        processed_at = null
    ) {
        this.#id_retrait = id_retrait;
        this.#id_user = id_user;
        this.#montant_aurea = montant_aurea;
        this.#taux_ar_par_aurea = taux_ar_par_aurea;
        this.#montant_ar = montant_ar;
        this.#telephone_destinataire = telephone_destinataire;
        this.#operateur_destinataire = operateur_destinataire;
        this.#id_compte_plateforme = id_compte_plateforme;
        this.#reference_paiement = reference_paiement;
        this.#id_valideur = id_valideur;
        this.#statut = statut;
        this.#created_at = created_at;
        this.#processed_at = processed_at;
    }

    get id_retrait() { return this.#id_retrait; }
    set id_retrait(value) { this.#id_retrait = value; }
    get id_user() { return this.#id_user; }
    set id_user(value) { this.#id_user = value; }
    get montant_aurea() { return this.#montant_aurea; }
    set montant_aurea(value) { this.#montant_aurea = value; }
    get taux_ar_par_aurea() { return this.#taux_ar_par_aurea; }
    set taux_ar_par_aurea(value) { this.#taux_ar_par_aurea = value; }
    get montant_ar() { return this.#montant_ar; }
    set montant_ar(value) { this.#montant_ar = value; }
    get telephone_destinataire() { return this.#telephone_destinataire; }
    set telephone_destinataire(value) { this.#telephone_destinataire = value; }
    get operateur_destinataire() { return this.#operateur_destinataire; }
    set operateur_destinataire(value) { this.#operateur_destinataire = value; }
    get id_compte_plateforme() { return this.#id_compte_plateforme; }
    set id_compte_plateforme(value) { this.#id_compte_plateforme = value; }
    get reference_paiement() { return this.#reference_paiement; }
    set reference_paiement(value) { this.#reference_paiement = value; }
    get id_valideur() { return this.#id_valideur; }
    set id_valideur(value) { this.#id_valideur = value; }
    get statut() { return this.#statut; }
    set statut(value) { this.#statut = value; }
    get created_at() { return this.#created_at; }
    set created_at(value) { this.#created_at = value; }
    get processed_at() { return this.#processed_at; }
    set processed_at(value) { this.#processed_at = value; }

    getIdRetrait() { return this.#id_retrait; }
    setIdRetrait(value) { this.#id_retrait = value; }
    getIdUser() { return this.#id_user; }
    setIdUser(value) { this.#id_user = value; }
    getMontantAurea() { return this.#montant_aurea; }
    setMontantAurea(value) { this.#montant_aurea = value; }
    getTauxArParAurea() { return this.#taux_ar_par_aurea; }
    setTauxArParAurea(value) { this.#taux_ar_par_aurea = value; }
    getMontantAr() { return this.#montant_ar; }
    setMontantAr(value) { this.#montant_ar = value; }
    getTelephoneDestinataire() { return this.#telephone_destinataire; }
    setTelephoneDestinataire(value) { this.#telephone_destinataire = value; }
    getOperateurDestinataire() { return this.#operateur_destinataire; }
    setOperateurDestinataire(value) { this.#operateur_destinataire = value; }
    getIdComptePlateforme() { return this.#id_compte_plateforme; }
    setIdComptePlateforme(value) { this.#id_compte_plateforme = value; }
    getReferencePaiement() { return this.#reference_paiement; }
    setReferencePaiement(value) { this.#reference_paiement = value; }
    getIdValideur() { return this.#id_valideur; }
    setIdValideur(value) { this.#id_valideur = value; }
    getStatut() { return this.#statut; }
    setStatut(value) { this.#statut = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }
    getProcessedAt() { return this.#processed_at; }
    setProcessedAt(value) { this.#processed_at = value; }
}
