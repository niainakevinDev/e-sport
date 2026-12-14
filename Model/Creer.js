export class Creer {
    #id_tournoi;
    #id_createur;
    #created_at;

    constructor(id_tournoi = null, id_createur = null, created_at = null) {
        this.#id_tournoi = id_tournoi;
        this.#id_createur = id_createur;
        this.#created_at = created_at;
    }

    getIdTournoi() { return this.#id_tournoi; }
    setIdTournoi(value) { this.#id_tournoi = value; }
    getIdCreateur() { return this.#id_createur; }
    setIdCreateur(value) { this.#id_createur = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }

    getIdTournois() { return this.#id_tournoi; }
    setIdTournois(value) { this.#id_tournoi = value; }
    getIdUser() { return this.#id_createur; }
    setIdUser(value) { this.#id_createur = value; }
}
