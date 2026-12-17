export class Tournois {
    #id_tournoi;
    #id_type;
    #id_createur;
    #date_debut;
    #frais_participation;
    #max_participants;
    #statut;
    #created_at;
    #gain_createur;
    #commission_plateforme;
    #mode;

    constructor(
        id_tournoi = null,
        id_type = null,
        id_createur = null,
        date_debut = null,
        frais_participation = null,
        max_participants = null,
        statut = "ouvert",
        created_at = null,
        gain_createur = 0,
        commission_plateforme = 0,
        mode = "solo"
    ) {
        this.#id_tournoi = id_tournoi;
        this.#id_type = id_type;
        this.#id_createur = id_createur;
        this.#date_debut = date_debut;
        this.#frais_participation = frais_participation;
        this.#max_participants = max_participants;
        this.#statut = statut;
        this.#created_at = created_at;
        this.#gain_createur = gain_createur;
        this.#commission_plateforme = commission_plateforme;
        this.#mode = mode;
    }

    getIdTournoi() { return this.#id_tournoi; }
    setIdTournoi(value) { this.#id_tournoi = value; }
    getIdType() { return this.#id_type; }
    setIdType(value) { this.#id_type = value; }
    getIdCreateur() { return this.#id_createur; }
    setIdCreateur(value) { this.#id_createur = value; }
    getDateDebut() { return this.#date_debut; }
    setDateDebut(value) { this.#date_debut = value; }
    getFraisParticipation() { return this.#frais_participation; }
    setFraisParticipation(value) { this.#frais_participation = value; }
    getMaxParticipants() { return this.#max_participants; }
    setMaxParticipants(value) { this.#max_participants = value; }
    getStatut() { return this.#statut; }
    setStatut(value) { this.#statut = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }
    getGainCreateur() { return this.#gain_createur; }
    setGainCreateur(value) { this.#gain_createur = value; }
    getCommissionPlateforme() { return this.#commission_plateforme; }
    setCommissionPlateforme(value) { this.#commission_plateforme = value; }
    getMode() { return this.#mode; }
    setMode(value) { this.#mode = value; }

    getIdTournois() { return this.#id_tournoi; }
    setIdTournois(value) { this.#id_tournoi = value; }
    getDateEtHeure() { return this.#date_debut; }
    setDateEtHeure(value) { this.#date_debut = value; }
}
