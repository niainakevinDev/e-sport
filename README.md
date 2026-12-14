# API e-sport

API REST Node.js/Express avec PostgreSQL, organisée par domaine et compatible avec `ConnexionBd/schema_tournois.sql`.

## Prérequis

- Node.js 20 ou plus récent
- PostgreSQL 14 ou plus récent
- Une base vide pour installer le schéma

## Installation

Depuis la racine du dépôt :

```powershell
npm install
npm --prefix api install
createdb tournois
psql -d tournois -f ConnexionBd/schema_tournois.sql
Copy-Item api\.env.example api\.env
```

Compléter `api\.env` avec les identifiants PostgreSQL. Remplacer également `JWT_SECRET` par une clé aléatoire d’au moins 32 octets. Configurer `CORS_ORIGINS` avec les origines exactes du frontend, séparées par des virgules. Pour générer une clé :

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('base64url'))"
```

Le schéma insère un compte administrateur avec un mot de passe fictif. Pour le remplacer une seule fois, définir ces variables dans PowerShell puis lancer `npm run admin:create` :

```powershell
$env:BOOTSTRAP_ADMIN_USERNAME = "mon-admin"
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@exemple.mg"
$env:BOOTSTRAP_ADMIN_PASSWORD = "choisir-un-mot-de-passe-long"
npm run admin:create
Remove-Item Env:BOOTSTRAP_ADMIN_USERNAME, Env:BOOTSTRAP_ADMIN_EMAIL, Env:BOOTSTRAP_ADMIN_PASSWORD
```

La commande remplace le compte fictif du schéma ou crée un administrateur si aucun n’existe. Elle refuse de remplacer un administrateur déjà configuré. Ne jamais enregistrer les variables ou mots de passe dans Git.

## Démarrage et tests

```powershell
npm run dev
npm test
```

Pour lancer sans rechargement automatique : `npm start`. Le serveur écoute sur `http://localhost:3000` par défaut. `GET /health` vérifie la connexion à la base.

## Authentification et format des réponses

Inscrire un joueur avec `POST /api/v1/auth/register`, puis se connecter avec `POST /api/v1/auth/login`. Ces routes renvoient un jeton Bearer à durée de vie limitée. Pour les routes privées, envoyer :

```http
Authorization: Bearer <token>
```

Les réponses réussies utilisent `{ "data": ... }`. Les erreurs utilisent `{ "error": { "code": "...", "message": "..." } }`. Les rôles `joueur` et `admin` sont contrôlés côté serveur; le rôle est relu en base à chaque requête authentifiée. Les mots de passe et leurs empreintes ne sont jamais renvoyés par l’API.

## Routes

Base des routes : `/api/v1`.

| Domaine | Méthode et route | Accès | Rôle |
|---|---|---|---|
| Santé | `GET /health` | Public | Vérifier API et PostgreSQL |
| Auth | `POST /auth/register` | Public | Créer un joueur (`username`, `email`, `password`) |
| Auth | `POST /auth/login` | Public | Ouvrir une session (`username`, `password`) |
| Auth | `GET /auth/me` | Jeton | Obtenir son profil |
| Utilisateurs | `GET /users/me` | Jeton | Obtenir son profil |
| Utilisateurs | `GET /users`, `GET /users/:id` | Jeton | Administrateur |
| Utilisateurs | `PATCH /users/:id/role` | Jeton | Administrateur; `role`: `joueur` ou `admin` |
| Utilisateurs | `PATCH /users/:id/status` | Jeton | Administrateur; `status`: `actif` ou `suspendu` |
| Tournois | `GET /tournaments`, `GET /tournaments/:id` | Public | Consulter les tournois |
| Tournois | `POST /tournaments` | Jeton | Créer un tournoi; le créateur vient du jeton |
| Tournois | `PATCH /tournaments/:id` | Jeton | Créateur ou administrateur |
| Inscriptions | `GET /tournaments/:id/participants` | Public | Consulter les participants |
| Inscriptions | `POST /tournaments/:id/participants` | Jeton | S’inscrire (`gameAccountId`) |
| Résultats | `GET /tournaments/:id/winners` | Public | Consulter les gagnants |
| Résultats | `PUT /tournaments/:id/results/:userId` | Jeton | Administrateur; corps `{ "placeId": 1 }` |
| Tournois | `POST /tournaments/:id/finish`, `POST /tournaments/:id/cancel` | Jeton | Administrateur |
| Types | `GET /catalog/tournament-types`, `GET /catalog/tournament-types/:id` | Public | Consulter les types |
| Types | `POST /catalog/tournament-types`, `PATCH /catalog/tournament-types/:id`, `DELETE /catalog/tournament-types/:id` | Jeton | Administrateur |
| Places | `GET /catalog/places`, `GET /catalog/places/:id` | Public | Consulter les places |
| Places | `POST /catalog/places`, `PATCH /catalog/places/:id`, `DELETE /catalog/places/:id` | Jeton | Administrateur |
| Comptes plateforme | `GET /catalog/platform-accounts`, `GET /catalog/platform-accounts/:id` | Public | Voir les comptes actifs |
| Comptes plateforme | `POST /catalog/platform-accounts`, `PATCH /catalog/platform-accounts/:id`, `DELETE /catalog/platform-accounts/:id` | Jeton | Administrateur; DELETE désactive le compte |
| Dépôts | `GET /deposits`, `GET /deposits/:id` | Jeton | Joueur: ses dépôts; admin: tous |
| Dépôts | `POST /deposits` | Jeton | Demander un dépôt |
| Dépôts | `POST /deposits/:id/validate`, `POST /deposits/:id/reject` | Jeton | Administrateur |
| Retraits | `GET /withdrawals`, `GET /withdrawals/:id` | Jeton | Joueur: ses retraits; admin: tous |
| Retraits | `POST /withdrawals` | Jeton | Demander un retrait |
| Retraits | `POST /withdrawals/:id/confirm`, `POST /withdrawals/:id/reject` | Jeton | Administrateur |
| Livre comptable | `GET /ledger/me` | Jeton | Consulter son solde et ses mouvements |
| Livre comptable | `GET /ledger` | Jeton | Administrateur; consulter tous les mouvements |
| Paramètres | `GET /parameters`, `GET /parameters/exchange-rate` | Public | Consulter les paramètres et le taux |

### Exemples de corps JSON

Créer un tournoi :

```json
{
  "typeId": 2,
  "startAt": "2027-01-15T18:00:00Z",
  "entryFeeAurea": 2,
  "maxParticipants": 16
}
```

Demander un dépôt :

```json
{
  "reference": "MV-REFERENCE-001",
  "amountAriary": 10000,
  "platformAccountId": 1
}
```

Demander un retrait :

```json
{
  "amountAurea": 5,
  "recipientPhone": "0341234567",
  "recipientOperator": "mvola"
}
```

Confirmer un retrait :

```json
{
  "platformAccountId": 1,
  "paymentReference": "MV-OUT-001"
}
```

## Règles métier importantes

- Le solde est calculé par `solde_user()` depuis `livre_compte`; il n’est jamais modifiable directement.
- Les demandes, validations et refus de dépôt/retrait passent par les fonctions PostgreSQL du schéma.
- Le livre comptable est en ajout seul. L’API n’expose aucune route d’écriture ou de suppression.
- L’inscription appelle `inscrire_tournoi()`; la fin et l’annulation du tournoi appellent les fonctions correspondantes.
- Les montants reçus par l’API acceptent au maximum deux décimales. Le schéma reste la validation finale des règles.

## Codes HTTP principaux

- `400`: JSON ou paramètres invalides
- `401`: jeton absent/invalide ou identifiants incorrects
- `403`: rôle ou propriété insuffisant
- `404`: ressource introuvable
- `409`: contrainte ou conflit avec des données existantes
- `422`: règle métier refusée par PostgreSQL
- `503`: base de données indisponible
