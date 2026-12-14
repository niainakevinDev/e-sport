import "dotenv/config";
import { fermerConnexionBd, ConnexionBd } from "../../ConnexionBd/ConnexionBd.js";
import { hashPassword } from "../../Repository/PasswordUtils.js";

const username = process.env.BOOTSTRAP_ADMIN_USERNAME;
const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!username || username.length > 50 || !/^[\p{L}\p{N}_.-]{3,50}$/u.test(username)) {
    throw new Error("BOOTSTRAP_ADMIN_USERNAME doit contenir 3 à 50 caractères autorisés.");
}
if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL doit être une adresse email valide.");
}
if (!password || password.length < 10 || password.length > 128) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD doit contenir entre 10 et 128 caractères.");
}

const connection = new ConnexionBd();
try {
    const pool = await connection.Connect();
    const client = await pool.connect();
    const passwordHash = await hashPassword(password);
    try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(2026121401)");
        const { rows: admins } = await client.query(
            "SELECT id_user, password_hash FROM utilisateur WHERE role = 'admin' FOR UPDATE"
        );
        if (
            admins.length === 1 &&
            admins[0].password_hash === "REMPLACER_PAR_UN_VRAI_HASH"
        ) {
            await client.query(
                `UPDATE utilisateur
                 SET username = $1, email = $2, password_hash = $3, statut = 'actif'
                 WHERE id_user = $4`,
                [username, email, passwordHash, admins[0].id_user]
            );
        } else if (admins.length === 0) {
            await client.query(
                `INSERT INTO utilisateur (username, email, password_hash, role, statut)
                 VALUES ($1, $2, $3, 'admin', 'actif')`,
                [username, email, passwordHash]
            );
        } else {
            throw new Error(
                "Un administrateur existe déjà; cette commande ne peut pas remplacer son accès."
            );
        }
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }

    console.log(`Administrateur prêt: ${username}`);
} finally {
    await fermerConnexionBd();
}
