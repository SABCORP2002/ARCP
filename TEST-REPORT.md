# Rapport de tests — exécution réelle

Exécuté le 2026-12-09, Node v24.19.0 (projet ciblant Node 20.19+/22.x en production), PostgreSQL 16 (conteneur Docker local, `postgres:16`), stockage disque local (`media/`). Toutes les commandes ci-dessous ont réellement été lancées dans cette session ; aucun résultat n'est simulé.

## 1. Compilation et typage

```
npm run lint        → 0 erreur
npm run typecheck    → 0 erreur (tsc --noEmit)
```

## 2. Tests unitaires / d'intégration (`node --test tests/*.test.mjs`)

```
✔ content uses the canonical domain and no placeholder links
✔ member and article identifiers are unique and media exists
✔ dynamic sitemap contains CMS-backed public routes
✔ public assets stay within the deployment size budget
✔ the admin is integrated into this single VPS-deployed app — no separate CMS, no WordPress, no Vercel-only service
✔ VPS deployment tooling is present for a single systemd service
✔ the initial seed matches the previous content exactly
✔ the integrated admin schema and auth routes exist
✔ public forms write only an explicit, hardcoded set of fields

9 passed, 0 failed
```

## 3. Build de production

```
npm run build → succès, 32 pages générées (SSG + ISR + routes dynamiques), 0 avertissement
```

Exécuté deux fois : une première fois avant la mise à jour de sécurité des dépendances (`next@16.3.3`), une seconde fois après (`next@16.5.1`) — succès identique les deux fois.

## 4. Pipeline de déploiement complet (`node scripts/deploy.mjs`)

```
Deployment preflight passed: secrets, URLs and persistent directories are valid.
npm ci                           → succès
npm run db:migrate               → "Database schema is up to date."
npm run db:seed                  → idempotent, confirmé par une deuxième exécution sans changement
npm run build                    → succès
```

## 5. Scénario de bout en bout — authentification, back-office, formulaires

| Étape | Résultat |
|---|---|
| Accès à une route admin sans session | `401` |
| Connexion avec mauvais mot de passe | `401 "Invalid credentials"` |
| Connexion avec les bons identifiants | `200 {"ok":true}` |
| Création d'un article (`POST /api/admin/collections/articles`) | `201`, ligne créée |
| Modification de cet article (`PUT`) | `200`, champs mis à jour |
| Suppression de cet article (`DELETE`) | `204` |
| Création avec un champ requis manquant | `400` (validation serveur) |
| Lecture/écriture des paramètres du site | `200` |
| Lecture/écriture des statistiques annuelles + catégories | `200` |
| Changement de mot de passe avec un mauvais mot de passe actuel | `400 "Current password is incorrect"` |
| Déconnexion puis nouvelle tentative d'accès admin | `401` (session bien invalidée) |
| Formulaire de contact depuis une origine non autorisée | `403 "Invalid form origin"` |
| Formulaire de contact depuis l'origine autorisée | `201 {"ok":true}` |
| Formulaire d'adhésion (origine autorisée) | `201` |
| Formulaire newsletter (origine autorisée) | `201` |
| Les 3 soumissions visibles dans `/admin` (`GET /api/admin/requests?type=...`) | confirmé, 1 de chaque |
| Upload d'une image PNG réelle | `200`, fichier présent sur disque sous `media/AAAA/MM/` |
| Upload d'un PDF réel | `200`, fichier présent sur disque |
| Upload d'un type de fichier non autorisé | `400 "Unsupported file type"` |
| Upload sans session | `401` |
| Fichier téléversé servi via `/media/...` | `200`, bon `Content-Type`, en-tête de cache présent |
| Tentative de traversée de chemin sur `/media/..%2f..%2fpackage.json` | `400` (bloqué) |

## 6. Scénario explicite demandé : persistance après redémarrage

1. Connexion admin ✔
2. Modification des paramètres du site (champ téléphone) ✔
3. Soumission des 3 formulaires publics ✔
4. Upload d'une image ✔
5. **Arrêt du processus Node ET redémarrage du conteneur PostgreSQL** (`docker restart arcp-pg`)
6. Redémarrage de l'application
7. Nouvelle connexion admin → ✔ réussie
8. Vérification : le champ téléphone modifié est toujours présent → ✔
9. Vérification : les 3 soumissions de formulaires sont toujours présentes dans `/admin` → ✔ (1 de chaque)
10. Vérification : le fichier téléversé est toujours servi par `/media/...` → ✔ `200`
11. `/api/health` → `{"status":"ok","database":"ok"}` → ✔

**Résultat : toutes les données et tous les fichiers ont survécu au redémarrage complet de l'application et de la base de données.**

## 7. Audit de sécurité des dépendances

Voir `SECURITY-REPORT.md` pour le détail complet. Résumé : 16 vulnérabilités avant correction (2 critiques) → 2 modérées restantes après `npm audit fix` (risque réel faible, build-time uniquement, documenté).

## Non testé / hors de portée de cette session

- Charge réelle en production (pas de test de montée en charge — le projet ne le demandait pas) ;
- Certificat SSL réel (dépend du VPS UltaHost final, pas reproductible en local) ;
- Sauvegarde/restauration sur un vrai serveur UltaHost (`scripts/backup.sh` a été relu mais pas exécuté sur un serveur réel — nécessite un accès root à un VPS, hors de portée de cette session locale).
