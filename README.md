# African Robot Cooperation Platform (ARCP)

Une seule application Next.js, sans WordPress et sans conteneur : le site public **et** l'administration (`/admin`) tournent dans le même processus, déployé sur un VPS Linux.

L'administration utilise **PostgreSQL** (via `lib/db.ts`) et stocke les images/PDF sur **disque local** (`media/`, servi par le proxy en production). Il n'y a ni service séparé, ni jeton d'API entre deux apps : le site public lit directement la base de données côté serveur.

## Contenus administrables (`/admin`)

- textes et coordonnées du site ;
- articles, images, dates et sources ;
- pays membres et statut de vérification ;
- événements ;
- partenaires et logos ;
- statistiques annuelles et rapport PDF ;
- messages de contact, demandes d'adhésion et inscriptions à la newsletter (lecture + statut).

Un contenu publié apparaît sur le site public sous environ 60 secondes (ISR). Si la base est temporairement indisponible, le site retombe automatiquement sur les contenus locaux de secours (`data/*.ts`).

## Installation (développement local)

Node.js 20.19+ (22.x recommandé) et un PostgreSQL accessible sont requis :

```powershell
docker run -d --name arcp-pg -e POSTGRES_PASSWORD=arcp -p 5432:5432 postgres:16
npm ci
Copy-Item .env.example .env.local
```

Remplacer les secrets d'exemple dans `.env.local` (`DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`), puis :

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

- site public : `http://localhost:3000` ;
- administration : `http://localhost:3000/admin`.

## Validation

```powershell
npm run check
npm run build
npm audit --audit-level=moderate
```

## Déploiement en production

Voir **`DEPLOYMENT-ULTAHOST.md`** pour la procédure complète (VPS, HestiaCP ou Ubuntu nu), **`SERVER-REQUIREMENTS.md`** pour le dimensionnement, **`DATABASE-SETUP.md`** pour PostgreSQL, **`BACKUP-RESTORE.md`**, **`UPDATE-PROCEDURE.md`** et **`ROLLBACK-PROCEDURE.md`** pour l'exploitation, **`SECURITY-REPORT.md`** et **`TEST-REPORT.md`** pour l'état réel de sécurité et de tests, et **`PRODUCTION-READINESS.md`** pour le statut final.

Copyright 2024–2026 African Robot Cooperation Platform. Tous droits réservés.
