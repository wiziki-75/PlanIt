# PlanIt

Outil de gestion pour une compagnie aérienne : planification des vols, gestion des équipages et gestion des avions.

| Partie | Technologie | Dossier |
|---|---|---|
| Front | Angular 22 + Angular Material | [frontend/](frontend/) |
| API | Spring Boot 4 (Java 21), REST, OpenAPI | [backend/](backend/) |
| Base de données | PostgreSQL 17, migrations Flyway | [backend/src/main/resources/db](backend/src/main/resources/db) |
| Authentification | Keycloak 26 | [keycloak/](keycloak/) |

## Démarrer le projet (une seule commande)

Prérequis : [Docker Desktop](https://www.docker.com/products/docker-desktop/) démarré, et Git.

```bash
git clone https://github.com/wiziki-75/PlanIt.git
cd PlanIt
docker compose up --build
```

Le premier démarrage prend quelques minutes (téléchargement des images et des dépendances). Ensuite :

| Service | URL | Identifiants |
|---|---|---|
| Application | http://localhost:4200 | — |
| API | http://localhost:8080/api/flights | — |
| Documentation de l'API (Swagger UI) | http://localhost:8080/swagger-ui.html | — |
| Keycloak (console d'administration) | http://localhost:8180 | `admin` / `admin` |
| PostgreSQL | `localhost:5432`, base `planit` | `planit` / `planit` |

Arrêter : `Ctrl+C` puis `docker compose down`.
Repartir d'une base vide (le jeu de démo est rechargé) : `docker compose down -v`.

## Développer en local (rechargement à chaud)

Pour travailler sur le code, on lance seulement l'infrastructure dans Docker, puis l'API et le front sur sa machine.

Prérequis supplémentaires : Java 21 et Node.js 24 (voir [frontend/.nvmrc](frontend/.nvmrc) ; avec `fnm` ou `nvm` : `fnm use` dans `frontend/`). Maven n'est pas nécessaire : le projet contient le wrapper `mvnw`.

```bash
# 1. Base de données et Keycloak
docker compose up -d postgres keycloak

# 2. API (http://localhost:8080) - dans un autre terminal
cd backend
./mvnw spring-boot:run          # Windows PowerShell : .\mvnw spring-boot:run

# 3. Front (http://localhost:4200) - dans un autre terminal
cd frontend
npm install
npm start
```

En local, `npm start` redirige les appels `/api` vers `http://localhost:8080` ([frontend/proxy.conf.json](frontend/proxy.conf.json)).
Sous Docker, c'est nginx qui le fait ([frontend/nginx.conf](frontend/nginx.conf)).

> Le port 8080, 5432 ou 4200 est déjà pris ? Arrêtez le service qui l'occupe, ou lancez seulement les conteneurs dont vous avez besoin.

## Tests

```bash
cd backend && ./mvnw verify      # tests d'intégration sur un vrai PostgreSQL (Testcontainers : Docker doit tourner)
cd frontend && npm test          # tests unitaires (Vitest)
```

## Conventions

### Nommage : anglais

Décision d'équipe : **tout le code est en anglais**. Cela couvre les classes, les méthodes, les variables, les tables et les colonnes (en `snake_case`), les endpoints de l'API (`/api/flights`) et les valeurs d'énumération (`SCHEDULED`).

**Le français est réservé à ce qui est lu par une personne** : l'interface (libellés dans [frontend/src/app/shared/labels.ts](frontend/src/app/shared/labels.ts)), la documentation et les commentaires.

Le vocabulaire métier en anglais :

| Français | Code |
|---|---|
| Vol | `Flight` |
| Avion / flotte | `Aircraft` |
| Immatriculation | `registration` |
| Pilote | `Pilot` |
| Commandant de bord | `CAPTAIN` |
| Officier pilote de ligne (copilote) | `FIRST_OFFICER` |
| Aéroport | `Airport` |
| Équipage | `crew` |
| Utilisateur | `User` (table `app_user`) |
| Type d'avion | `AircraftType` |
| Qualification (pilote sur un type) | `qualification` |
| Maintenance | `Maintenance` |
| Demande d'un pilote | `CrewRequest` |
| Tarif / classe | `Fare` / `CabinClass` |
| Retard | `delayMinutes` |
| Visite médicale (fin de validité) | `medicalExpiryDate` |

### Organisation du code

Explication détaillée de la structure et marche à suivre pour ajouter une US : [docs/STRUCTURE.md](docs/STRUCTURE.md).

```
backend/src/main/java/com/planit/
  <domaine>/            airport, aircraft, pilot, flight : une feature = un package
    Entity, Repository, Service, Controller, Dto
  common/               exceptions et gestion globale des erreurs (format Problem Details, RFC 9457)
  config/               OpenAPI, hachage des mots de passe
  security/             authentification Keycloak (JWT), droits par rôle, CORS, utilisateur connecté
backend/src/main/resources/db/
  migration/            schéma (V1__..., V2__...) : on ne modifie jamais une migration déjà partagée, on en ajoute une
  demo/                 jeu de données de démo (R__demo_data.sql), rejoué s'il est modifié

frontend/src/app/
  core/                 services transverses : accès API, notifications, gestion globale des erreurs
  layout/               layout commun (barre du haut + menu), page 404
  shared/               composants réutilisables (page-header, empty-state, status-badge), libellés
  features/<domaine>/   une page par domaine (planning, flights, aircraft, pilots, airports)
```

### Erreurs

- **API** : toute erreur est renvoyée au format Problem Details (`title`, `detail`, `status`), voir [GlobalExceptionHandler](backend/src/main/java/com/planit/common/GlobalExceptionHandler.java). Pour un 404, lever `ResourceNotFoundException` ; pour un conflit (409), `ConflictException` ; pour une règle métier non respectée (422), `BusinessRuleException`.
- **Front** : chaque erreur HTTP est affichée dans une notification par [httpErrorInterceptor](frontend/src/app/core/error/http-error.interceptor.ts). Les autres erreurs passent par [GlobalErrorHandler](frontend/src/app/core/error/global-error-handler.ts). Un composant n'a pas à afficher lui-même le message d'erreur.

### Git

**On ne pousse jamais directement sur `main` ni sur `develop`.**

| Branche | Rôle |
|---|---|
| `main` | Version stable : uniquement du code testé |
| `develop` | Intégration : on y réunit les features terminées |
| `feature/...` | Une branche par US, créée depuis `develop` |
| `fix/...` | Correction d'un bug, créée depuis `develop` |

Nommage des branches : `feature/PLANIT-<numéro>-<description-courte>`, par exemple `feature/PLANIT-12-create-flight`.

Cycle d'une US :

```bash
# 1. Partir d'un develop à jour
git checkout develop
git pull

# 2. Créer sa branche
git checkout -b feature/PLANIT-12-create-flight

# 3. Travailler et commiter
git add .
git commit -m "PLANIT-12 add flight creation form"

# 4. Pousser sa branche
git push -u origin feature/PLANIT-12-create-flight
```

5. Ouvrir une **pull request vers `develop`** sur GitHub, puis merger après relecture.
6. Quand `develop` est testé et stable, faire une **pull request de `develop` vers `main`**.

Commits : **simples et propres**.

- Une ligne courte, en anglais, qui dit ce que fait le commit : `PLANIT-12 add flight creation form`.
- Pas de longue description, pas de mention d'outil ou de co-auteur automatique.
- Un commit = un changement cohérent. Éviter les messages du type « fix », « wip » ou « update ».

## Jeu de données de démo

Il est chargé automatiquement au démarrage de l'API par Flyway ([R__demo_data.sql](backend/src/main/resources/db/demo/R__demo_data.sql)). Il contient :

- 41 aéroports (France, Europe, Afrique du Nord, Amériques, outre-mer…) ;
- 6 avions ;
- 7 pilotes ;
- 9 vols, répartis sur aujourd'hui et les 2 jours suivants (date du premier démarrage).

Pour démarrer sans données de démo : `FLYWAY_LOCATIONS=classpath:db/migration`.

Utilisateurs Keycloak de démo (realm `planit`) :

| Utilisateur | Mot de passe | Rôle |
|---|---|---|
| `admin.demo` | `admin` | `admin` |
| `planner.demo` | `planner` | `planner` |
| `claire.martin` | `pilot` | `pilot` |

Les mots de passe sont gérés uniquement par Keycloak : la base PlanIt n'en stocke aucun. À sa première connexion, un compte est retrouvé dans la base par son adresse e-mail, puis relié pour de bon par son identifiant Keycloak (`keycloak_id`).

### Connexion et inscription

**Tout le site exige une connexion.** http://localhost:4200 ouvre la page **Connexion** de PlanIt (`/login`), avec un lien vers **Créer un compte** (`/register`). Une autre page demandée sans session renvoie aussi vers `/login`, puis sur cette page après la connexion. La session est gardée dans le navigateur (rechargement, onglets) jusqu'à la déconnexion.

Les comptes restent gérés par Keycloak : le formulaire de connexion envoie l'identifiant et le mot de passe à Keycloak, et l'inscription passe par l'API (`POST /api/auth/register`, publique), qui crée le compte dans Keycloak.

Un compte créé par inscription n'a **aucun rôle** : il voit une page « Compte en attente » jusqu'à ce qu'un administrateur lui attribue un rôle dans la console Keycloak (realm `planit` → *Users* → l'utilisateur → *Role mapping* → *Assign role*), puis l'utilisateur se reconnecte. Pour qu'il soit aussi relié aux données PlanIt (profil pilote…), créer un utilisateur avec **la même adresse e-mail** via `POST /api/users` : le lien se fait à sa prochaine connexion.

### Authentification de l'API

L'API est protégée par Keycloak : chaque appel à `/api/**` doit envoyer un jeton d'accès (`Authorization: Bearer <jeton>`), sinon il reçoit un **401**. Un rôle insuffisant donne un **403**. Le front ajoute ce jeton automatiquement.

| Rôle | Droits |
|---|---|
| sans jeton | Uniquement l'inscription (`POST /api/auth/register`) |
| aucun (compte tout juste inscrit) | Uniquement `GET /api/me` |
| `pilot` | Lecture, sauf la page Planning ; création et annulation de **ses** demandes (congés, vols) |
| `planner` | Lecture et écriture, validation des demandes |
| `admin` | Tout, y compris la gestion des utilisateurs (`/api/users`) |

Pour tester dans Swagger UI : bouton **Authorize**, garder le client `planit-swagger`, puis se connecter avec un compte ci-dessus. `GET /api/me` renvoie l'utilisateur connecté.

> Le realm n'est importé que si Keycloak ne le connaît pas encore. Après une modification de [realm-planit.json](keycloak/realm-planit.json) (par exemple l'ajout des clients `planit-swagger` ou `planit-backend`), recréer le conteneur : `docker compose up -d --force-recreate keycloak`. Les comptes créés depuis sont perdus.