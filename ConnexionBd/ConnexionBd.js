import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
    max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10,
    connectionTimeoutMillis: 5000
});

pool.on("error", (error) => {
    console.error("Erreur PostgreSQL sur une connexion inactive:", error.message);
});

let connectionCheck;

export class ConnexionBd {
    #DbActive = false;

    get isConnected() {
        return this.#DbActive;
    }

    get client() {
        return pool;
    }

    async Connect() {
        try {
            if (!connectionCheck) {
                connectionCheck = pool.query("SELECT 1").catch((error) => {
                    connectionCheck = null;
                    throw error;
                });
            }
            await connectionCheck;
            this.#DbActive = true;
            return pool;
        } catch (error) {
            console.error("Erreur de connexion à PostgreSQL:", error.message);
            throw error;
        }
    }

    async Disconnect() {
        if (!this.#DbActive) {
            return;
        }

        await pool.end();
        connectionCheck = null;
        this.#DbActive = false;
    }
}

export async function fermerConnexionBd() {
    await pool.end();
    connectionCheck = null;
}
