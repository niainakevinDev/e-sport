export class Participe {
    #id_user;
    #id_tournoi;
    #id_jeu_ff;
    #id_place;
    #gain_aurea;
    #created_at;
    #id_equipe;

    constructor(
        id_user = null,
        id_tournoi = null,
        id_jeu_ff = null,
        id_place = null,
        gain_aurea = null,
        created_at = null,
        id_equipe = null
    ) {
        this.#id_user = id_user;
        this.#id_tournoi = id_tournoi;
        this.#id_jeu_ff = id_jeu_ff;
        this.#id_place = id_place;
        this.#gain_aurea = gain_aurea;
        this.#created_at = created_at;
        this.#id_equipe = id_equipe;
    }

    getIdUser() { return this.#id_user; }
    setIdUser(value) { this.#id_user = value; }
    getIdTournoi() { return this.#id_tournoi; }
    setIdTournoi(value) { this.#id_tournoi = value; }
    getIdJeuFf() { return this.#id_jeu_ff; }
    setIdJeuFf(value) { this.#id_jeu_ff = value; }
    getIdPlace() { return this.#id_place; }
    setIdPlace(value) { this.#id_place = value; }
    getGainAurea() { return this.#gain_aurea; }
    setGainAurea(value) { this.#gain_aurea = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }
    getIdEquipe() { return this.#id_equipe; }
    setIdEquipe(value) { this.#id_equipe = value; }

    getIdTournois() { return this.#id_tournoi; }
    setIdTournois(value) { this.#id_tournoi = value; }
    getIdJeuxFf() { return this.#id_jeu_ff; }
    setIdJeuxFf(value) { this.#id_jeu_ff = value; }
}
