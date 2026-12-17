# E-sport — API et guide d’intégration Front-end

Ce dépôt contient l’API REST de la plateforme de tournois E-sport. Ce guide est destiné à la personne qui développe l’interface web : il décrit l’installation locale, la configuration, les interfaces à prévoir et les routes actuellement disponibles.

> **Adresse API locale par défaut :** `http://localhost:3000`
>
> **Préfixe des routes métier :** `/api/v1`
> **Santé de l’API :** `GET /health`

## 1. Ce que l’interface doit permettre

### Pages publiques

- **Accueil / tournois** : afficher les tournois, leur type, date, frais d’inscription, nombre maximal de participants et statut.
- **Détail d’un tournoi** : afficher les participants et les résultats/gagnants.
- **Catalogue** : présenter les types de tournoi, les places du podium, les comptes Mobile Money actifs et le taux Ariary/Aurea.
- **Inscription / connexion** : créer un compte joueur et ouvrir une session.
- **Plans d’abonnement** : présenter les plans actifs, leur prix, durée et quotas par type de tournoi.

### Espace joueur (connexion requise)

- **Tableau de bord / profil** : nom d’utilisateur, email, statut et solde en Aurea.
- **Comptes Free Fire** : gérer jusqu’à trois comptes, modifier le pseudonyme et choisir le compte principal.
- **Équipes** : créer une équipe duo/squad, inviter des joueurs, accepter/refuser les invitations et gérer les membres.
- **Annonces de tournoi** : envoyer les informations du match et du room; consulter les annonces selon les droits.
- **Notifications** : consulter les notifications, suivre les messages non lus et marquer les lectures.
- **Abonnements** : historique, état et dates; choix d’un plan et confirmation du paiement.
- **Création de tournoi** : formulaire pour le type, la date, les frais et la capacité. L’utilisateur connecté devient automatiquement le créateur.
- **Portefeuille** : historique du livre comptable, demande de dépôt et demande de retrait.

### Espace administrateur

- **Gestion des tournois** : consulter, modifier les paramètres autorisés, attribuer les places, terminer ou annuler un tournoi.
- **Modération des comptes** : liste, rôle et statut des utilisateurs.
- **Traitement financier** : demandes de dépôt/retrait à valider ou rejeter; référence de paiement pour un retrait confirmé.
- **Configuration du catalogue** : types de tournoi, places, comptes de paiement, plans et quotas d’abonnement.
- **Vue comptable** : consulter les mouvements du livre comptable.

Les écrans joueur et administrateur disposent d’endpoints dédiés pour les statistiques, l’historique, les quotas et le tableau de bord. Les listes volumineuses sont paginées; les catalogues de configuration restent des listes simples.

## 2. Prérequis

- Git
- Node.js 20 ou plus récent (npm inclus)
- PostgreSQL 14 ou plus récent
- `psql` et `createdb` accessibles dans PowerShell (ajouter le dossier `bin` de PostgreSQL au `PATH` si nécessaire)

## 3. Installer l’API en local (Windows / PowerShell)

### 3.1 Récupérer le projet

```powershell
git clone https://github.com/niainakevinDev/e-sport.git
Set-Location e-sport
npm install
npm --prefix api install
```

Si tu as déjà le dépôt :

```powershell
git pull
npm install
npm --prefix api install
```

### 3.2 Créer la base et appliquer les scripts SQL

Sur une **base neuve**, appliquer les scripts dans cet ordre :

```powershell
createdb -U postgres tournois
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\schema_tournois.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_verrouillage_frais_tournoi.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_abonnements_et_gains.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_v2_equipes_compte_ff.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_v3_notifications_annonces.sql
```

Sur une base existante, **ne pas réexécuter le schéma**. Appliquer les migrations non déjà appliquées dans l’ordre :

```powershell
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_abonnements_et_gains.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_v2_equipes_compte_ff.sql
psql -U postgres -d tournois -v ON_ERROR_STOP=1 -f ConnexionBd\migration_v3_notifications_annonces.sql
```

Chaque migration est à exécuter une seule fois par base. Ne pas appliquer ces commandes à une base partagée/production sans sauvegarde et accord du responsable de la base.

### 3.3 Configurer les variables locales

Créer le fichier de configuration local (il est ignoré par Git) :

```powershell
Copy-Item api\.env.example api\.env
notepad api\.env
```

Renseigner les identifiants de **ta base locale** :

```dotenv
PORT=3000
JWT_SECRET=remplacer-par-une-cle-aleatoire-d-au-moins-32-octets
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tournois
DB_USER=postgres
DB_PASSWORD=mot-de-passe-postgresql-local
DB_POOL_MAX=10
CORS_ORIGINS=http://localhost:5173
```

Si ton compte PostgreSQL local utilise le mot de passe `1234`, tu peux mettre `DB_PASSWORD=1234` dans ton `api/.env` local. Ce mot de passe est un paramètre local : ne le copie pas dans le code, ne le commit pas et n’utilise pas un mot de passe faible en dehors de ta machine.

Générer une clé JWT de développement :

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('base64url'))"
```

`CORS_ORIGINS` doit contenir l’origine exacte de l’application front-end, sans chemin. Plusieurs origines peuvent être séparées par des virgules. Exemple : `http://localhost:5173,http://localhost:3001`.

### 3.4 Créer le premier administrateur

Sur une base neuve, le schéma fournit un compte administrateur avec un hash volontairement fictif. Le remplacer une fois avec :

```powershell
$env:BOOTSTRAP_ADMIN_USERNAME = "admin-local"
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@example.test"
$env:BOOTSTRAP_ADMIN_PASSWORD = "choisir-un-mot-de-passe-long"
npm run admin:create
Remove-Item Env:BOOTSTRAP_ADMIN_USERNAME, Env:BOOTSTRAP_ADMIN_EMAIL, Env:BOOTSTRAP_ADMIN_PASSWORD
```

La commande refuse de remplacer un administrateur déjà configuré. Si la base de développement partagée dispose déjà d’un administrateur, demander ses accès au responsable plutôt que relancer cette commande.

### 3.5 Démarrer et vérifier

Dans un terminal PowerShell :

```powershell
npm run dev
```

L’API écoute par défaut sur `http://localhost:3000`. Dans un autre terminal :

```powershell
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api/v1
```

Résultat attendu pour la santé :

```json
{
  "data": {
    "status": "ok",
    "database": "connected"
  }
}
```

Arrêt du serveur : `Ctrl+C`. Pour exécuter les tests automatisés : `npm test`.

## 4. Brancher le Front-end

### URL de base

En local, l’URL complète d’une route est composée de l’URL de base et du chemin indiqué plus bas :

```text
http://localhost:3000 + /api/v1 + /tournaments
```

Dans le front-end, garder l’URL de base dans sa propre variable d’environnement (par exemple `VITE_API_BASE_URL=http://localhost:3000/api/v1` avec Vite). Ne pas coder l’adresse de production en dur.

### Format HTTP

- Envoyer `Content-Type: application/json` pour les requêtes avec corps JSON.
- Les réponses réussies avec contenu ont le format `{ "data": ... }`.
- Une suppression réussie peut renvoyer `204 No Content` sans corps.
- Une erreur a le format `{ "error": { "code": "...", "message": "..." } }`.
- Les montants renvoyés dans les DTO sont des nombres JSON, en Aurea ou en Ariary selon le nom du champ.
- Les dates sont des timestamps; afficher les dates dans le fuseau local après parsing côté client.

### Authentification

1. Appeler `POST /auth/register` ou `POST /auth/login`.
2. Lire `data.token` dans la réponse.
3. Envoyer `Authorization: Bearer <token>` pour chaque route protégée.
4. Le jeton expire après 12 heures; à réception d’un `401`, rediriger vers la connexion.

Exemple d’appel :

```js
const response = await fetch(`${API_BASE_URL}/users/me`, {
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/json"
  }
});

const result = await response.json();
if (!response.ok) {
  throw new Error(result.error?.message ?? "Erreur API");
}

const user = result.data;
```

Ne jamais envoyer le rôle, l’identifiant du valideur ou l’identifiant du joueur comme preuve d’identité : l’API déduit l’utilisateur du jeton et contrôle le rôle côté serveur. Ne jamais afficher ni journaliser un mot de passe ou le jeton.

## 5. Routes disponibles

Toutes les routes ci-dessous sont relatives à `/api/v1`. `Public` signifie sans jeton; `Connecté` nécessite un Bearer valide; `Admin` nécessite le rôle `admin`. Les listes indiquées `Joueur/Admin` retournent uniquement les données du joueur pour un joueur, et la liste complète pour un administrateur.

### Santé et authentification

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/health` | Public | Vérifier le serveur et PostgreSQL |
| `GET` | `/` | Public | Découvrir les domaines API |
| `POST` | `/auth/register` | Public | Créer un compte joueur |
| `POST` | `/auth/login` | Public | Se connecter |
| `GET` | `/auth/me` | Connecté | Lire son profil |

`POST /auth/register` :

```json
{
  "username": "joueur01",
  "email": "joueur@example.test",
  "password": "un-mot-de-passe-long"
}
```

`POST /auth/login` :

```json
{
  "username": "joueur01",
  "password": "un-mot-de-passe-long"
}
```

La réponse contient `data.token`, `data.tokenType`, `data.expiresIn` et `data.user`. Le DTO utilisateur contient `id`, `username`, `email`, `role`, `status`, `createdAt` et `balanceAurea`; il ne contient jamais de hash de mot de passe.

### Utilisateurs

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/users/me` | Connecté | Profil et solde du compte connecté |
| `GET` | `/users/me/stats` | Connecté | Statistiques du joueur connecté |
| `GET` | `/users/me/tournaments` | Connecté | Historique des tournois créés/rejoints |
| `GET` | `/users` | Admin | Liste paginée des utilisateurs |
| `GET` | `/users/:id` | Admin | Détail d’un utilisateur |
| `PATCH` | `/users/:id/role` | Admin | Changer le rôle |
| `PATCH` | `/users/:id/status` | Admin | Suspendre/réactiver |

Corps `PATCH /users/:id/role`: `{ "role": "joueur" }` ou `{ "role": "admin" }`.

Corps `PATCH /users/:id/status`: `{ "status": "actif" }` ou `{ "status": "suspendu" }`.

### Comptes Free Fire

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/ff-accounts` | Connecté | Lister les comptes Free Fire du joueur connecté |
| `POST` | `/ff-accounts` | Connecté | Ajouter un compte Free Fire |
| `PATCH` | `/ff-accounts/:id` | Propriétaire | Modifier l’identifiant ou le pseudonyme |
| `DELETE` | `/ff-accounts/:id` | Propriétaire | Supprimer un compte éligible |
| `POST` | `/ff-accounts/:id/primary` | Propriétaire | Définir le compte comme principal |

Corps `POST /ff-accounts` :

```json
{
  "gameId": "111",
  "nickname": "Alpha"
}
```

`nickname` est facultatif. Corps `PATCH /ff-accounts/:id` : au moins un des champs `gameId` ou `nickname`.

```json
{
  "nickname": "Nouvel alias"
}
```

Le DTO contient `id`, `gameId`, `nickname`, `primary` et `createdAt`.

Règles Free Fire :

- Un joueur ne peut avoir que trois comptes maximum.
- Le premier compte créé devient automatiquement principal.
- Un seul compte peut être principal par joueur.
- L’identifiant ne peut plus être modifié après utilisation dans un tournoi.
- Le pseudonyme reste modifiable.
- Un compte utilisé dans un tournoi ne peut pas être supprimé.
- Un compte principal ne peut pas être supprimé lorsqu’un autre compte existe : choisir un autre principal avant la suppression.
- Une inscription solo utilise automatiquement le compte principal; sans compte principal, l’inscription est refusée.

### Équipes permanentes

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/teams` | Connecté | Lister les équipes dont le joueur est membre |
| `POST` | `/teams` | Connecté | Créer une équipe |
| `GET` | `/teams/:id` | Membre ou Admin | Lire une équipe et ses membres |
| `PATCH` | `/teams/:id` | Chef | Modifier le nom et/ou le mode |
| `DELETE` | `/teams/:id` | Chef | Dissoudre l’équipe |
| `POST` | `/teams/:id/invitations` | Chef | Inviter un joueur par pseudo |
| `DELETE` | `/teams/:id/invitations/:invitationId` | Chef | Annuler une invitation |
| `POST` | `/teams/:id/leave` | Membre | Quitter l’équipe |
| `DELETE` | `/teams/:id/members/:userId` | Chef | Retirer un membre |

Corps `POST /teams` :

```json
{
  "name": "Les Lions",
  "mode": "duo"
}
```

`mode` accepte uniquement `duo` ou `squad`. Corps `PATCH /teams/:id` : au moins un des champs `name` ou `mode`.

```json
{
  "name": "Les Lions d’or",
  "mode": "squad"
}
```

Corps `POST /teams/:id/invitations` :

```json
{
  "username": "bob"
}
```

Le DTO équipe contient `id`, `name`, `mode`, `chiefId`, `createdAt` et, selon la vue, `members` ainsi que `pendingInvitations` côté chef. Chaque membre contient `userId`, `username`, `primaryGameId` et `joinedAt`.

Règles équipes :

- Une équipe permanente est en mode `duo` pour exactement deux joueurs ou `squad` pour trois à quatre joueurs.
- Le créateur devient automatiquement chef et premier membre.
- Les invitations sont envoyées par pseudo et doivent être acceptées par le joueur invité.
- Un joueur peut appartenir à plusieurs équipes, mais ne peut jouer qu’une fois dans le même tournoi.
- Le chef ne peut pas quitter son équipe : il doit la dissoudre.
- Lorsque l’équipe joue dans un tournoi ouvert, elle ne peut pas être dissoute, changer de mode ou subir un retrait/quittement de membre.
- Le nom reste modifiable même lorsqu’une équipe est engagée.
- La dissolution est logique : l’historique des tournois est conservé.

### Invitations d’équipe reçues

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/team-invitations` | Connecté | Lister les invitations en attente reçues |
| `POST` | `/team-invitations/:id/accept` | Invité | Accepter une invitation |
| `POST` | `/team-invitations/:id/decline` | Invité | Refuser une invitation |

Le DTO invitation contient `id`, `teamId`, `teamName`, `mode`, `chiefUsername` et `createdAt`. Ces routes n’ont pas de corps JSON.

### Tournois, inscriptions et résultats

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/tournaments` | Public | Liste des tournois |
| `GET` | `/tournaments/:id` | Public | Détail d’un tournoi |
| `POST` | `/tournaments` | Connecté | Créer un tournoi |
| `PATCH` | `/tournaments/:id` | Créateur ou Admin | Modifier les paramètres encore modifiables |
| `GET` | `/tournaments/:id/participants` | Public | Participants paginés |
| `POST` | `/tournaments/:id/participants` | Connecté | Inscrire le joueur connecté |
| `POST` | `/tournaments/:id/teams` | Connecté | Inscrire une équipe dont l’utilisateur est le chef |
| `POST` | `/tournaments/:id/announcements` | Créateur ou Admin | Envoyer une annonce de match |
| `GET` | `/tournaments/:id/announcements` | Participant, Créateur ou Admin | Lire les annonces et, si autorisé, les informations du room |
| `GET` | `/tournaments/:id/winners` | Public | Places et gains attribués |
| `PUT` | `/tournaments/:id/results/:userId` | Admin | Attribuer une place à un participant |
| `PUT` | `/tournaments/:id/results/teams/:teamId` | Admin | Attribuer une place à une équipe |
| `POST` | `/tournaments/:id/finish` | Admin | Terminer et distribuer les gains |
| `POST` | `/tournaments/:id/cancel` | Admin | Annuler et rembourser les participations |

Corps `POST /tournaments` :

```json
{
  "typeId": 2,
  "startAt": "2027-01-15T18:00:00Z",
  "entryFeeAurea": 2,
  "maxParticipants": 16,
  "mode": "solo"
}
```
`mode` est optionnel: `solo` par défaut. Les valeurs acceptées sont `solo`, `duo` et `squad`.

`POST /tournaments/:id/participants` n’a pas de corps: le compte Free Fire principal du joueur connecté est utilisé.

Corps `POST /tournaments/:id/teams`: `{ "teamId": 1 }`.

Corps `POST /tournaments/:id/announcements` :

```json
{
  "message": "Match à 20h, soyez prêts",
  "matchAt": "2027-01-10T20:00:00Z",
  "roomId": "ROOM123",
  "roomPassword": "mdp42",
  "visibleAt": "2027-01-10T19:45:00Z"
}
```

`matchAt`, `roomId`, `roomPassword` et `visibleAt` sont facultatifs. Le DTO annonce contient `id`, `authorId`, `authorUsername`, `message`, `matchAt`, `hasRoom`, `roomVisible`, `visibleAt`, `roomId`, `roomPassword` et `createdAt`.

Règles des annonces :

- Seuls le créateur du tournoi et les administrateurs peuvent envoyer une annonce.
- Le tournoi doit être ouvert.
- Le message contient entre 1 et 500 caractères.
- `matchAt` doit être une date future.
- Un mot de passe ou une heure de visibilité nécessite un identifiant de room.
- `visibleAt` doit précéder `matchAt`.
- Sans `visibleAt`, un room visible immédiatement est révélé aux participants.
- Le créateur et les administrateurs voient toujours le room.
- Dix annonces maximum sont autorisées par heure et par tournoi.
- Les notifications sont créées pour tous les joueurs déjà inscrits, équipes comprises.

Corps `PUT /tournaments/:id/results/:userId` :

```json
{
  "placeId": 1
}
```

Le DTO tournoi contient `id`, `typeId`, `creatorId`, `startAt`, `entryFeeAurea`, `maxParticipants`, `mode`, `status`, `createdAt`, `creatorGainAurea` et `platformCommissionAurea`. Avant la clôture, les gains/commissions valent normalement zéro.

Règles à refléter dans l’interface :

- Créer un tournoi exige un abonnement actif avec un quota configuré pour le type choisi.
- Les frais sont soumis à la fourchette du type. Un joueur ne peut pas participer à son propre tournoi.
- Après la première inscription, le type et les frais ne peuvent plus changer; la capacité ne peut pas être inférieure au nombre d’inscrits.
- Les opérations SQL contrôlent aussi les doublons, la capacité et le solde. Une requête peut donc échouer même si l’interface avait affiché des données valides auparavant.
- La fonction de clôture de la migration exige trois places attribuées. Elle crédite le créateur et les joueurs et calcule la commission.
- Le créateur d’un tournoi n’est pas automatiquement inscrit et ne peut pas figurer parmi les participants/résultats.
- Pour un tournoi solo, `POST /tournaments/:id/participants` inscrit le compte principal automatiquement.
- Pour un tournoi duo/squad, seul le chef peut appeler `POST /tournaments/:id/teams` avec l’identifiant de son équipe.
- Tous les membres doivent avoir un compte Free Fire principal lors de l’inscription d’équipe.
- Pour une équipe, les frais sont débités une seule fois au chef pour le nombre de joueurs inscrits.
- Une place attribuée à une équipe profite au chef; les gains ne sont pas répartis automatiquement entre les membres.
- `maxParticipants` représente le nombre de joueurs, pas uniquement le nombre d’inscriptions solo ou d’équipes.

### Notifications

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/notifications` | Connecté | Lire sa boîte par pagination keyset |
| `GET` | `/notifications/unread-count` | Connecté | Lire le nombre de notifications non lues |
| `POST` | `/notifications/read-all` | Connecté | Marquer toutes les notifications comme lues |
| `POST` | `/notifications/:id/read` | Connecté | Marquer une notification comme lue |

`GET /notifications` accepte `limit` de 1 à 50 avec une valeur par défaut de 20, ainsi que `before` avec l’identifiant de la dernière notification reçue.

Exemple :

```text
GET /notifications?limit=20&before=12345
```

Le compteur répond avec `{ "data": { "count": 3 } }`. Le DTO notification contient `id`, `type`, `title`, `tournamentId`, `announcementId`, `read`, `readAt` et `createdAt`.

Règles des notifications :

- Chaque boîte est strictement limitée à l’utilisateur connecté.
- Les notifications d’annonce sont créées pour les joueurs déjà inscrits lors de l’envoi.
- Un joueur inscrit après une annonce ne reçoit pas de notification pour cette annonce passée.
- Le titre reprend le début du message; le room n’est jamais copié dans une notification.
- Lorsqu’un tournoi est terminé ou annulé, ses annonces et leurs notifications sont supprimées.
- Les autres types de notification futurs ne sont pas supprimés par ce nettoyage.
- Les identifiants `BIGINT` sont renvoyés sous forme de chaîne pour éviter les pertes de précision.
- Les actions de lecture sont idempotentes.
- Pour la cloche, interroger `GET /notifications/unread-count` toutes les 20 à 30 secondes.
- Afficher les messages en texte brut, sans interprétation HTML, pour éviter les scripts injectés.
- Lorsque `hasRoom` vaut `true` et `roomVisible` vaut `false`, afficher un compte à rebours jusqu’à `visibleAt`, puis recharger les annonces.
- Lorsque `roomVisible` vaut `true`, afficher le `roomId` et `roomPassword` uniquement dans les vues autorisées.

### Catalogue

Préfixe : `/catalog`.

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/catalog/tournament-types` | Public | Types et bornes de frais |
| `GET` | `/catalog/tournament-types/:id` | Public | Un type |
| `POST` | `/catalog/tournament-types` | Admin | Créer un type |
| `PATCH` | `/catalog/tournament-types/:id` | Admin | Modifier un type |
| `DELETE` | `/catalog/tournament-types/:id` | Admin | Supprimer un type inutilisé |
| `GET` | `/catalog/places` | Public | Places et pourcentages |
| `GET` | `/catalog/places/:id` | Public | Une place |
| `POST` | `/catalog/places` | Admin | Créer une place |
| `PATCH` | `/catalog/places/:id` | Admin | Modifier une place |
| `DELETE` | `/catalog/places/:id` | Admin | Supprimer une place inutilisée |
| `GET` | `/catalog/platform-accounts` | Public | Comptes Mobile Money actifs |
| `GET` | `/catalog/platform-accounts/:id` | Public | Un compte actif |
| `POST` | `/catalog/platform-accounts` | Admin | Ajouter un compte |
| `PATCH` | `/catalog/platform-accounts/:id` | Admin | Modifier ou désactiver |
| `DELETE` | `/catalog/platform-accounts/:id` | Admin | Désactiver (pas d’effacement physique) |

Corps de création d’un type : `label`, `creationFeeAurea`, `minEntryFeeAurea`, `maxEntryFeeAurea`.

Corps de création d’une place : `label`, `prizePercentage`.

Corps de création d’un compte plateforme : `telephone`, `holderName`, `operator`. Opérateurs acceptés : `mvola`, `orange_money`, `airtel_money`.

### Plans, quotas et abonnements

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/subscriptions/plans` | Public | Plans actifs et quotas |
| `GET` | `/subscriptions/plans/:id` | Public | Un plan actif |
| `POST` | `/subscriptions/plans` | Admin | Créer un plan |
| `PATCH` | `/subscriptions/plans/:id` | Admin | Modifier/désactiver un plan |
| `PUT` | `/subscriptions/plans/:id/quotas/:typeId` | Admin | Créer ou remplacer un quota |
| `DELETE` | `/subscriptions/plans/:id/quotas/:typeId` | Admin | Supprimer un quota |
| `GET` | `/subscriptions/me` | Connecté | Historique du joueur connecté |
| `GET` | `/subscriptions/me/summary` | Connecté | Abonnement actif, temps restant et quotas utilisés/restants |
| `POST` | `/subscriptions` | Connecté | Souscrire au plan |
| `GET` | `/subscriptions` | Admin | Historique global |

`GET /subscriptions/me/summary` renvoie une propriété `subscription` (ou `null` s’il n’y a pas d’abonnement actif), `daysRemaining`, `secondsRemaining` et `quotas`. Chaque quota contient `tournamentTypeId`, `period`, `creationsAllowed`, `creationsUsed` et `creationsRemaining`. La consommation suit exactement la fenêtre glissante appliquée par PostgreSQL lors de la création d’un tournoi; les tournois annulés ne consomment pas de quota.

`GET /users/me/stats` renvoie `tournamentsCreated`, `tournamentsJoined`, `podiumFinishes`, `totalEarnedAurea`, `balanceAurea`, `openTournamentsCreated` et `hasActiveSubscription`. `podiumFinishes` compte les participations auxquelles une place a été attribuée; le schéma actuel ne stocke pas de rang numérique distinct.

`GET /users/me/tournaments` accepte `role=all|created|joined` et `status=ouvert|termine|annule`. Chaque ligne comprend `relationship`, les détails du tournoi, le nombre de participants et, pour une participation, `placeId` et `prizeAurea`.

Corps `POST /subscriptions/plans` :

```json
{
  "code": "createur-standard",
  "label": "Créateur standard",
  "durationDays": 30,
  "priceAurea": 20
}
```

Corps `PUT /subscriptions/plans/:id/quotas/:typeId` :

```json
{
  "creations": 4,
  "period": "mois"
}
```

Valeurs possibles pour `period` : `jour`, `semaine`, `mois`. Un quota de zéro interdit de créer ce type de tournoi avec ce plan.

Corps `POST /subscriptions` :

```json
{
  "planId": 1
}
```

La souscription débite immédiatement le prix en Aurea. Si l’utilisateur a déjà un abonnement actif, le nouveau commence à la date de fin de celui-ci. Le DTO abonnement contient `id`, `userId`, `planId`, `planCode`, `planLabel`, `startsAt`, `expiresAt`, `pricePaidAurea`, `status`, `createdAt`. Il n’existe pas de route d’annulation dans la migration actuelle.

**Aucun plan n’est créé par les scripts SQL.** Après avoir obtenu un jeton administrateur, créer un plan et son quota avant de tester la création de tournoi. Pour un parcours local sans dépôt, créer temporairement un plan à `priceAurea: 0`.

### Dépôts et retraits

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/deposits` | Joueur/Admin | Ses dépôts / tous les dépôts (paginés) |
| `GET` | `/deposits/:id` | Propriétaire/Admin | Détail d’un dépôt |
| `POST` | `/deposits` | Connecté | Déclarer un dépôt en Ariary |
| `POST` | `/deposits/:id/validate` | Admin | Valider et créditer les Aurea |
| `POST` | `/deposits/:id/reject` | Admin | Rejeter le dépôt |
| `GET` | `/withdrawals` | Joueur/Admin | Ses retraits / tous les retraits (paginés) |
| `GET` | `/withdrawals/:id` | Propriétaire/Admin | Détail d’un retrait |
| `POST` | `/withdrawals` | Connecté | Demander un retrait en Aurea |
| `POST` | `/withdrawals/:id/confirm` | Admin | Confirmer un paiement |
| `POST` | `/withdrawals/:id/reject` | Admin | Rejeter et rembourser les Aurea |

Corps `POST /deposits` :

```json
{
  "reference": "MV-REFERENCE-001",
  "amountAriary": 10000,
  "platformAccountId": 1
}
```

Corps `POST /withdrawals` :

```json
{
  "amountAurea": 5,
  "recipientPhone": "0341234567",
  "recipientOperator": "mvola"
}
```

Corps `POST /withdrawals/:id/confirm` :

```json
{
  "platformAccountId": 1,
  "paymentReference": "MV-OUT-001"
}
```

Statuts de dépôt : `en_attente`, `valide`, `rejete`. Statuts de retrait : `en_attente`, `effectue`, `rejete`. Un retrait débite/réserve les Aurea à la demande; un refus les rembourse. Un dépôt n’est crédité qu’après validation admin.

### Solde, livre comptable et paramètres

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/ledger/me` | Connecté | Solde Aurea et mouvements du joueur |
| `GET` | `/ledger` | Admin | Tous les mouvements |
| `GET` | `/parameters` | Public | Paramètres généraux |
| `GET` | `/parameters/exchange-rate` | Public | Taux Ariary par Aurea |

Le solde est calculé par PostgreSQL depuis `livre_compte`; il ne doit jamais être simulé ou stocké côté front-end. Le livre est immuable et l’API ne propose aucune route de création, modification ou suppression manuelle de mouvement.

### Tableau de bord administrateur

| Méthode | Route | Accès | Fonction |
|---|---|---|---|
| `GET` | `/admin/dashboard` | Admin | Agrégats utilisateurs, tournois, participants, dépôts, retraits, abonnements et finances |

La réponse contient les groupes `users`, `tournaments`, `deposits`, `withdrawals`, `subscriptions` et `finance`. Les montants gardent leur unité dans leur nom (`Aurea` ou `Ariary`). Les données sont des instantanés agrégés, non des rapports comptables exportables.

### Pagination

Les listes paginées acceptent `page` (défaut `1`) et `limit` (défaut `20`, maximum `100`). Les paramètres doivent être des entiers strictement positifs. Les filtres disponibles :

- `GET /tournaments`: `status` et `typeId`.
- `GET /tournaments/:id/participants`: pagination sans filtre.
- `GET /users/me/tournaments`: `role` et `status`.
- `/users`, `/subscriptions/me`, `/subscriptions`, `/ledger/me` et `/ledger`: pagination.
- `/deposits` accepte aussi `status=en_attente|valide|rejete`; `/withdrawals` accepte `status=en_attente|effectue|rejete`.

Exemple : `GET /tournaments?page=2&limit=10&status=ouvert`. Une réponse paginée de liste utilise `data` comme tableau et ajoute `pagination` :

```json
{
  "data": [],
  "pagination": {
    "page": 2,
    "limit": 10,
    "total": 23,
    "totalPages": 3,
    "hasPrevious": true,
    "hasNext": true
  }
}
```

`GET /ledger/me` conserve son format portefeuille (`data.balanceAurea`, `data.operations`) et ajoute `data.pagination`.

## 6. Erreurs à traiter côté interface

| HTTP | Signification | UX conseillée |
|---|---|---|
| `400` | Formulaire/JSON/id invalide | Afficher l’erreur près du formulaire |
| `401` | Jeton absent/expiré ou identifiants incorrects | Reconnexion; message générique à la connexion |
| `403` | Action réservée à un autre rôle/propriétaire | Afficher accès refusé |
| `404` | Ressource introuvable/inactive | Afficher un état « introuvable » |
| `409` | Conflit de données ou état incompatible | Rafraîchir les données puis expliquer le conflit |
| `413` | Corps trop volumineux | Réduire la requête |
| `422` | Règle métier PostgreSQL refusée (solde, quota, statut, capacité, etc.) | Afficher `error.message` et laisser corriger/réessayer |
| `503` | Base indisponible | Afficher une erreur temporaire et proposer de réessayer |
| `500` | Erreur inattendue serveur | Message générique; ne pas afficher les détails techniques |

Utiliser le message fourni dans `error.message`; ne pas dépendre du texte exact de toutes les erreurs PostgreSQL pour la logique métier. Le champ `error.code` reste le code d’erreur API.

## 7. Parcours de test fonctionnel conseillé

1. Lancer l’API et vérifier `GET /health`.
2. Créer l’administrateur local avec la procédure précédente, puis appeler `POST /auth/login`.
3. Avec le jeton admin, créer un plan gratuit `POST /subscriptions/plans` (`priceAurea: 0`).
4. Configurer un quota pour le type `Gratuit` existant (`typeId: 1`) via `PUT /subscriptions/plans/:id/quotas/1`.
5. Créer/connecter des joueurs via les routes d’authentification; faire souscrire le créateur du tournoi à ce plan gratuit.
6. Créer un compte Free Fire principal pour chaque joueur avec `POST /ff-accounts`.
7. Avec ce joueur, créer un tournoi gratuit (`typeId: 1`, `entryFeeAurea: 0`, `maxParticipants: 4`).
8. Inscrire trois autres joueurs au tournoi solo. Ils n’ont pas besoin d’un abonnement pour participer; le créateur ne peut pas s’inscrire à son propre tournoi.
9. Tester séparément une équipe duo: créer l’équipe, inviter un joueur par pseudo, accepter l’invitation, puis inscrire l’équipe à un tournoi duo avec `POST /tournaments/:id/teams`.
10. Avec le créateur ou un administrateur, envoyer une annonce avec `POST /tournaments/:id/announcements`.
11. Vérifier `GET /notifications/unread-count`, `GET /notifications` et `GET /tournaments/:id/announcements` avec un participant.
12. Vérifier qu’un non-participant reçoit `403` lors de la lecture des annonces.
13. Avec le jeton admin, attribuer les places aux participants solo ou aux équipes, puis terminer avec `POST /tournaments/:id/finish`.
14. Vérifier que les annonces ont disparu et que `/ledger/me` reste accessible.
15. Tester un dépôt/retrait sur un environnement de test uniquement; vérifier les validations et remboursements avec un administrateur.

Les appels ayant un effet financier ou irréversible doivent être testés uniquement sur une base de développement avec des comptes Mobile Money de test.

## 8. Règles de sécurité et limites actuelles

- Seuls les comptes `joueur` et `admin` existent; les comptes suspendus ne peuvent plus utiliser un jeton.
- Le rôle est vérifié côté serveur à chaque requête protégée; masquer un bouton dans l’interface ne remplace jamais ce contrôle.
- Aucun solde ni mouvement comptable ne peut être modifié directement.
- Les opérations d’argent et de tournoi passent par les fonctions métier transactionnelles définies dans PostgreSQL.
- Les modifications de comptes FF, équipes, invitations et inscriptions sont également contrôlées par les fonctions et triggers PostgreSQL.
- Les annonces utilisent les fonctions SQL pour contrôler les droits, l’anti-spam, la visibilité du room et le nettoyage en fin de tournoi.
- Les notifications sont isolées par utilisateur et les identifiants `BIGINT` sont renvoyés sous forme de chaîne.
- Les montants envoyés acceptent jusqu’à deux décimales; respecter les bornes renvoyées dans les types de tournoi.
- Les routes de catalogue et de plans (données de configuration limitées) retournent encore des listes simples; les listes métier volumineuses sont paginées.
- Le serveur n’active CORS que pour les origines configurées dans `CORS_ORIGINS`.
- Les fichiers `api/.env` et les mots de passe ne doivent pas être commités.
