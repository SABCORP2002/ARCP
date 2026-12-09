# Installation et exploitation de la base de données

PostgreSQL est utilisé directement via le driver `pg` (`lib/db.ts`), sans ORM. Le schéma est versionné en SQL simple dans `db/migrations/`.

## 1. Installation native (VPS / HestiaCP)

PostgreSQL n'est pas géré par HestiaCP — installation en ligne de commande :

```bash
apt -y install postgresql
sudo -u postgres psql -c "CREATE ROLE arcp LOGIN PASSWORD 'REMPLACER_PAR_UN_MOT_DE_PASSE_LONG';"
sudo -u postgres psql -c "CREATE DATABASE arcp OWNER arcp;"
```

Résultat attendu dans `.env.local` :

```dotenv
DATABASE_URL=postgres://arcp:LE_MEME_MOT_DE_PASSE@127.0.0.1:5432/arcp
```

Aucun accès externe n'est nécessaire : le rôle `arcp` n'a besoin d'être joignable qu'en local (`127.0.0.1`), jamais exposé publiquement.

## 2. Schéma et migrations

- `db/migrations/0001_init.sql` : schéma de référence complet — tables `articles`, `members`, `events`, `partners`, `site_settings`, `statistics` (+ `statistics_categories`), `contact_requests`, `membership_requests`, `newsletter_subscriptions`, `admin_users`, et la table de suivi `schema_migrations`.
- Toutes les tables utilisent `CREATE TABLE IF NOT EXISTS` et des contraintes `CHECK` (pas de type `ENUM` — Postgres ne permet pas de les recréer de façon idempotente).
- Index déjà en place : `(status, sort)` sur les quatre collections de contenu, `(statistics_id, sort)` sur les catégories de statistiques ; `slug` (membres) et `key` (événements) sont `UNIQUE`.
- Contraintes d'intégrité : `member_status`, `category`, `membership_type`, `request_status` sont tous contraints par `CHECK` à une liste de valeurs fixe ; `statistics_categories.statistics_id` référence `statistics(id)` avec `ON DELETE CASCADE`.

Appliquer le schéma (idempotent, sûr à rejouer) :

```bash
npm run db:migrate
```

Chaque fichier de `db/migrations/` n'est exécuté qu'une seule fois (suivi dans `schema_migrations`). Pour une évolution future du schéma, ajouter un nouveau fichier `0002_xxx.sql` — ne jamais modifier `0001_init.sql` après sa première exécution en production.

## 3. Données initiales

```bash
npm run db:seed
```

Idempotent : ne crée le compte propriétaire (`admin_users`) et le contenu initial (20 pays membres, 4 articles, 2 événements, 6 partenaires, paramètres du site, 8 catégories de statistiques) que si ces tables sont encore vides. Ne touche jamais à un contenu ou un compte déjà existant.

## 4. Connexion applicative

`lib/db.ts` maintient un pool de connexions unique (`pg.Pool`, 5 connexions max), partagé par toute l'application — pas de nouvelle connexion par requête. `lib/db-connection.mjs` gère le TLS : aucune option TLS pour une base locale (`127.0.0.1`), et un contournement du certificat (`rejectUnauthorized: false`) pour toute base distante/managée (utile seulement si vous migrez un jour vers une base gérée — sans effet avec une base locale).

## 5. Erreurs de connexion

`pages/api/health.ts` (`/api/health`) exécute un `SELECT 1` et renvoie `{"database":"ok"}` ou `{"database":"unavailable"}` — à surveiller après chaque déploiement et par un outil de supervision externe.

Si la base est injoignable au démarrage, les pages publiques ne plantent pas : `lib/cms.ts` retombe automatiquement sur le contenu local de secours (`data/*.ts`). L'administration, elle, nécessite la base (pas de mode dégradé).

## 6. Sauvegarde et restauration

Voir `BACKUP-RESTORE.md`.
