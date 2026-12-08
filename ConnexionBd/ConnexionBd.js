import "dotenv/config";
import pg from "pg";

const { Client } = pg;

export class ConnexionBd {
    #client;
    #DbActive = false;

    constructor() {
        this.#client = new Client({
            user: process.env.DB_USER,
            host: process.env.DB_HOST,
            database: process.env.DB_NAME,
            password: process.env.DB_PASSWORD,
            port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432
        });
    }

    get isConnected() {
        return this.#DbActive;
    }

    get client() {
        return this.#client;
    }

    async Connect() {
        if (this.#DbActive) {
            console.log("la base de données est déjà connectée.");
            return this.#client;
        }

        await this.#client.connect();
        this.#DbActive = true;
        return this.#client;
    }

    async Disconnect() {
        if (!this.#DbActive) {
            return;
        }

        await this.#client.end();
        this.#DbActive = false;
    }
}
