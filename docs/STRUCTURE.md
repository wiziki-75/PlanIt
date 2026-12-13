# Structure du projet PlanIt

Ce document explique comment le projet est organisé et où ajouter du code pour une nouvelle US.
L'installation et le lancement sont décrits dans le [README](../README.md).

## Vue d'ensemble

```
PlanIt/
├── backend/              API REST (Spring Boot 4, Java 21)
├── frontend/             Application web (Angular 22 + Angular Material)
├── keycloak/             Configuration de l'authentification
├── docs/                 Documentation de l'équipe
├── docker-compose.yml    Lance tout : base, Keycloak, API, front
└── README.md             Installation et conventions de l'équipe
```

Le projet a trois parties :

- le **frontend**, ce que voit l'utilisateur ;
- le **backend**, qui contient la logique et accède aux données ;
- **Docker**, qui lance l'ensemble avec une seule commande.

## Comment les parties communiquent

```
Navigateur ──► Frontend (localhost:4200)
                  │  appelle /api/...
                  ▼
               Backend (localhost:8080)
                  │  lit / écrit
                  ▼
               PostgreSQL (localhost:5432)

Keycloak (localhost:8180) : configuré, pas encore branché à l'application
```

- Le front ne parle **jamais** directement à la base : il passe toujours par l'API.
- Le front appelle des URLs relatives (`/api/flights`). En développement, [proxy.conf.json](../frontend/proxy.conf.json) les redirige vers le backend ; sous Docker, c'est [nginx.conf](../frontend/nginx.conf).

---

## Backend : `backend/`

```
backend/
├── pom.xml                         dépendances Maven
├── mvnw, mvnw.cmd                  Maven wrapper (pas besoin d'installer Maven)
├── Dockerfile                      construction de l'image Docker
└── src/
    ├── main/
    │   ├── java/com/planit/
    │   │   ├── PlanitBackendApplication.java   point d'entrée (main)
    │   │   ├── flight/        vols
    │   │   ├── aircraft/      avions
    │   │   ├── pilot/         pilotes
    │   │   ├── airport/       aéroports
    │   │   ├── common/        gestion des erreurs
    │   │   └── config/        CORS, documentation OpenAPI
    │   └── resources/
    │       ├── application.yml            configuration
    │       └── db/
    │           ├── migration/             schéma de la base (Flyway)
    │           └── demo/                  jeu de données de démo
    └── test/java/com/planit/              tests d'intégration
```

### Un package par domaine métier

Chaque domaine (`flight`, `aircraft`, `pilot`, `airport`) contient les mêmes 5 types de fichiers. Exemple avec [flight/](../backend/src/main/java/com/planit/flight/) :

| Fichier | Rôle |
|---|---|
| `Flight.java` | **Entité JPA** : correspond à la table `flight` |
| `FlightRepository.java` | **Accès à la base** : requêtes générées par Spring Data |
| `FlightService.java` | **Logique métier** : les règles (contrôles, calculs) vont ici |
| `FlightController.java` | **Endpoints REST** : `GET /api/flights`, `GET /api/flights/{id}` |
| `FlightDto.java` | **Réponse JSON** : ce que l'API renvoie, séparé de l'entité |

Une requête suit toujours le même chemin :

```
Controller  →  Service  →  Repository  →  PostgreSQL
                  │
        renvoie un DTO (jamais l'entité)
```

Pourquoi un DTO ? L'entité reflète la base ; le DTO reflète ce dont le front a besoin. On peut faire évoluer l'une sans casser l'autre.

### `common/` : erreurs

- [GlobalExceptionHandler](../backend/src/main/java/com/planit/common/GlobalExceptionHandler.java) transforme toute exception en réponse JSON standard (format *Problem Details*, RFC 9457) :

  ```json
  { "status": 404, "title": "Resource not found", "detail": "Flight with id 9999 was not found" }
  ```

- Pour signaler qu'un élément n'existe pas, lever `ResourceNotFoundException`, qui donne un 404.
- Les erreurs de validation (`@Valid`) renvoient un 400, avec la liste des champs invalides dans `errors`.

### `config/`

- [WebConfig](../backend/src/main/java/com/planit/config/WebConfig.java) autorise les appels du front (CORS).
- [OpenApiConfig](../backend/src/main/java/com/planit/config/OpenApiConfig.java) configure la documentation, visible sur http://localhost:8080/swagger-ui.html.

### Base de données : Flyway

| Dossier | Contenu | Règle |
|---|---|---|
| [db/migration/](../backend/src/main/resources/db/migration/) | `V1__init_schema.sql`, `V2__...`, … | **Ne jamais modifier une migration déjà partagée** : ajouter un nouveau fichier `V<n>__description.sql` |
| [db/demo/](../backend/src/main/resources/db/demo/) | `R__demo_data.sql` | Rejoué automatiquement s'il est modifié ; doit pouvoir être relancé sans créer de doublons |

Flyway applique les migrations au démarrage de l'API. Hibernate ne crée pas les tables : il vérifie seulement que les entités correspondent au schéma (`ddl-auto: validate`). Si une entité et une migration ne concordent pas, l'API refuse de démarrer.

### Tests

[src/test/](../backend/src/test/java/com/planit/) contient des tests d'intégration. Ils démarrent un vrai PostgreSQL dans Docker (Testcontainers), appliquent les migrations et appellent l'API. Docker doit donc tourner pour lancer `./mvnw verify`.

---

## Frontend : `frontend/`

```
frontend/
├── package.json, angular.json     dépendances et configuration Angular
├── proxy.conf.json                redirige /api vers le backend (npm start)
├── nginx.conf, Dockerfile         serveur web de l'image Docker
└── src/
    ├── index.html, main.ts, styles.scss
    └── app/
        ├── app.ts                 composant racine
        ├── app.config.ts          configuration globale (HTTP, erreurs, langue fr)
        ├── app.routes.ts          les routes (URL → page)
        ├── core/                  services utilisés partout
        │   ├── api/                   appels à l'API + types TypeScript
        │   ├── error/                 gestion globale des erreurs
        │   └── notification/          messages à l'utilisateur
        ├── layout/                structure de la page
        │   ├── shell/                 barre du haut + menu latéral
        │   └── not-found/             page 404
        ├── shared/                éléments réutilisables
        │   ├── components/            page-header, empty-state, status-badge
        │   ├── labels.ts              libellés français des statuts
        │   ├── load.ts                chargement d'une donnée de l'API
        │   └── list-page.scss         styles communs des listes
        └── features/              une page par domaine
            ├── flights/
            ├── aircraft/
            ├── pilots/
            └── airports/
```

### Les dossiers

| Dossier | Quoi | Règle |
|---|---|---|
| `core/` | Services uniques de l'application | Un seul endroit appelle l'API : [planit-api.ts](../frontend/src/app/core/api/planit-api.ts) |
| `layout/` | Ce qui entoure toutes les pages | Ajouter un lien de menu dans [shell.ts](../frontend/src/app/layout/shell/shell.ts) |
| `shared/` | Composants et utilitaires réutilisables | Ne dépend d'aucune feature |
| `features/` | Les écrans métier | Une feature ne dépend pas d'une autre feature |

### Gestion des erreurs

- [httpErrorInterceptor](../frontend/src/app/core/error/http-error.interceptor.ts) intercepte chaque erreur HTTP et l'affiche dans une notification (snackbar) avec le message renvoyé par l'API.
- [GlobalErrorHandler](../frontend/src/app/core/error/global-error-handler.ts) attrape les autres erreurs (bugs JavaScript).
- Une page n'affiche donc pas elle-même le message d'erreur. Elle se contente d'afficher un état vide grâce à `load()` (`loading`, `failed`, `data`).

### Bibliothèque de composants

- **Angular Material** fournit les boutons, tableaux, menus, formulaires, etc. (https://material.angular.dev).
- Les **composants maison** dans [shared/components/](../frontend/src/app/shared/components/) sont à réutiliser plutôt que de refaire un titre ou un badge dans chaque page :
  - `<app-page-header title="..." subtitle="...">` : titre de page avec zone d'actions ;
  - `<app-empty-state icon="..." message="...">` : liste vide, erreur, 404 ;
  - `<app-status-badge label="..." tone="success|warning|danger|info|neutral">` : pastille de statut.

### Langue

Le code est en anglais ; l'interface est en français. Les valeurs de l'API (`SCHEDULED`, `CAPTAIN`, …) sont traduites dans [labels.ts](../frontend/src/app/shared/labels.ts).

---

## Docker et Keycloak

[docker-compose.yml](../docker-compose.yml) lance 4 services :

| Service | Image | Port | Rôle |
|---|---|---|---|
| `postgres` | postgres:17 | 5432 | Base de données |
| `keycloak` | keycloak:26 | 8180 | Authentification |
| `backend` | construite depuis `backend/Dockerfile` | 8080 | API |
| `frontend` | construite depuis `frontend/Dockerfile` | 4200 | Application web (nginx) |

[keycloak/realm-planit.json](../keycloak/realm-planit.json) est importé au démarrage de Keycloak. Il crée :

- le realm `planit` ;
- le client `planit-frontend` ;
- les rôles `admin`, `planner` et `pilot` ;
- les utilisateurs de démo (voir le README).

---

## Ajouter une nouvelle US : exemple « gérer les équipages »

**Backend**

1. Créer le package `com.planit.crew/` avec `Crew`, `CrewRepository`, `CrewService`, `CrewController` et `CrewDto`.
2. Ajouter la migration `db/migration/V2__create_crew.sql`.
3. Si besoin, compléter les données de démo dans `db/demo/R__demo_data.sql`.
4. Ajouter un test dans `src/test/`.

**Frontend**

1. Ajouter les types dans [api.models.ts](../frontend/src/app/core/api/api.models.ts) et les appels dans [planit-api.ts](../frontend/src/app/core/api/planit-api.ts).
2. Créer la page dans `features/crew/`.
3. Ajouter la route dans [app.routes.ts](../frontend/src/app/app.routes.ts).
4. Ajouter le lien dans le menu ([shell.ts](../frontend/src/app/layout/shell/shell.ts)).
5. Traduire les nouveaux statuts dans [labels.ts](../frontend/src/app/shared/labels.ts).

Puis suivre la convention Git du [README](../README.md#git) : une branche `feature/PLANIT-<n>-...`, puis une PR vers `develop`.
