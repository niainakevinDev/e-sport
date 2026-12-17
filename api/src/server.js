import "dotenv/config";
import { createApp } from "./app.js";
import { ConnexionBd, fermerConnexionBd } from "../../ConnexionBd/ConnexionBd.js";
import {
    AuthRepository,
    AbonnementRepository,
    CompteFFRepository,
    AdminDashboardRepository,
    ComptePlateformeRepository,
    DepotRepository,
    GagnerRepository,
    LivreCompteRepository,
    ParametreRepository,
    PlanAbonnementRepository,
    AnnonceRepository,
    NotificationRepository,
    ParticipeRepository,
    PlaceRepository,
    RetraitRepository,
    TournoisRepository,
    TypeTournoisRepository,
    UtilisateurRepository,
    EquipeRepository
} from "../../Repository/index.js";

function createRepositories() {
    return {
        authRepository: new AuthRepository(),
        announcementRepository: new AnnonceRepository(),
        notificationRepository: new NotificationRepository(),
        compteFfRepository: new CompteFFRepository(),
        equipeRepository: new EquipeRepository(),
        subscriptionRepository: new AbonnementRepository(),
        adminDashboardRepository: new AdminDashboardRepository(),
        planRepository: new PlanAbonnementRepository(),
        userRepository: new UtilisateurRepository(),
        tournamentRepository: new TournoisRepository(),
        participantRepository: new ParticipeRepository(),
        winnerRepository: new GagnerRepository(),
        depositRepository: new DepotRepository(),
        withdrawalRepository: new RetraitRepository(),
        ledgerRepository: new LivreCompteRepository(),
        typeRepository: new TypeTournoisRepository(),
        placeRepository: new PlaceRepository(),
        accountRepository: new ComptePlateformeRepository(),
        parameterRepository: new ParametreRepository()
    };
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT doit être un entier entre 1 et 65535.");
}
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error("Définis JWT_SECRET avec au moins 32 octets dans api/.env.");
}

const connection = new ConnexionBd();
await connection.Connect();

const app = createApp({
    repositories: createRepositories(),
    jwtSecret: process.env.JWT_SECRET,
    checkDatabase: async () => {
        const client = await connection.Connect();
        await client.query("SELECT 1");
    }
});

const server = app.listen(port, "0.0.0.0", () => {
    console.log(`API e-sport disponible sur http://localhost:${port}`);
});

let isShuttingDown = false;
async function shutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`${signal} reçu, arrêt de l'API...`);
    server.close(async (error) => {
        if (error) {
            console.error("Erreur à l'arrêt du serveur:", error);
            process.exitCode = 1;
        }
        try {
            await fermerConnexionBd();
        } catch (closeError) {
            console.error("Erreur à la fermeture de PostgreSQL:", closeError);
            process.exitCode = 1;
        }
    });
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
