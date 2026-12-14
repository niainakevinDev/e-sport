export class Utilisateur {
    #id_user;
    #username;
    #email;
    #password_hash;
    #role;
    #statut;
    #created_at;
    #solde;

    constructor(
        id_user = null,
        username = null,
        email = null,
        password_hash = null,
        role = "joueur",
        statut = "actif",
        created_at = null,
        solde = 0
    ) {
        this.#id_user = id_user;
        this.#username = username;
        this.#email = email;
        this.#password_hash = password_hash;
        this.#role = role;
        this.#statut = statut;
        this.#created_at = created_at;
        this.#solde = solde;
    }

    getIdUser() { return this.#id_user; }
    setIdUser(value) { this.#id_user = value; }
    getUsername() { return this.#username; }
    setUsername(value) { this.#username = value; }
    getEmail() { return this.#email; }
    setEmail(value) { this.#email = value; }
    getPasswordHash() { return this.#password_hash; }
    setPasswordHash(value) { this.#password_hash = value; }
    getRole() { return this.#role; }
    setRole(value) { this.#role = value; }
    getStatut() { return this.#statut; }
    setStatut(value) { this.#statut = value; }
    getCreatedAt() { return this.#created_at; }
    setCreatedAt(value) { this.#created_at = value; }
    getSolde() { return this.#solde; }
    setSolde(value) { this.#solde = value; }

    getNomUser() { return this.#username; }
    setNomUser(value) { this.#username = value; }
    getMdpUser() { return this.#password_hash; }
    setMdpUser(value) { this.#password_hash = value; }
    getRoleUser() { return this.#role; }
    setRoleUser(value) { this.#role = value; }
    getEmailUser() { return this.#email; }
    setEmailUser(value) { this.#email = value; }
    getEstInscrit() { return this.#statut === "actif"; }
    setEstInscrit(value) { this.#statut = value ? "actif" : "suspendu"; }
    getSoldeUser() { return this.#solde; }
    setSoldeUser(value) { this.#solde = value; }
}
