export class Utilisateur {
    #id_user;
    #nom_user;
    #mdp_user;
    #role_user;
    #email_user;
    #est_inscrit;
    #solde_user;

    constructor(
        id_user = null,
        nom_user = null,
        mdp_user = null,
        role_user = "joueur",
        email_user = null,
        est_inscrit = true,
        solde_user = 0
    ) {
        this.#id_user = id_user;
        this.#nom_user = nom_user;
        this.#mdp_user = mdp_user;
        this.#role_user = role_user;
        this.#email_user = email_user;
        this.#est_inscrit = est_inscrit;
        this.#solde_user = solde_user;
    }

    getIdUser() {
        return this.#id_user;
    }

    setIdUser(value) {
        this.#id_user = value;
    }

    getNomUser() {
        return this.#nom_user;
    }

    setNomUser(value) {
        this.#nom_user = value;
    }

    getMdpUser() {
        return this.#mdp_user;
    }

    setMdpUser(value) {
        this.#mdp_user = value;
    }

    getRoleUser() {
        return this.#role_user;
    }

    setRoleUser(value) {
        this.#role_user = value;
    }

    getEmailUser() {
        return this.#email_user;
    }

    setEmailUser(value) {
        this.#email_user = value;
    }

    getEstInscrit() {
        return this.#est_inscrit;
    }

    setEstInscrit(value) {
        this.#est_inscrit = value;
    }

    getSoldeUser() {
        return this.#solde_user;
    }

    setSoldeUser(value) {
        this.#solde_user = value;
    }
}
