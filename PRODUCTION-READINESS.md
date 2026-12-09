# Rapport final de préparation à la production

## Statut : **CONDITIONALLY READY**

La préparation locale est complète et vérifiée (voir `TEST-REPORT.md` et `SECURITY-REPORT.md`, résultats réels, rien de simulé). Ce qui reste conditionné à l'environnement réel d'UltaHost (accès root, HestiaCP tel qu'il sera réellement configuré, DNS, certificat) ne peut pas être validé depuis cette session locale — voir la liste « Configurations manuelles nécessaires » ci-dessous.

## Architecture réelle

Une application Next.js 16 unique (Pages Router, React 19) : site public (ISR) + administration intégrée à `/admin` (authentification propre par cookie signé + bcrypt, pas de framework CMS tiers). PostgreSQL via `pg` natif, pas d'ORM. Stockage des fichiers téléversés sur disque local. Aucun service externe requis.

## Hébergement recommandé

**VPS Linux, accès root SSH.** Chez UltaHost, le panneau livré est HestiaCP (confirmé par un échange réel avec le support UltaHost sur ce projet) : Nginx y est déjà le serveur web, PostgreSQL doit être installé nativement en ligne de commande. Détail complet : `SERVER-REQUIREMENTS.md`. Ressources recommandées : 4 Go RAM, 2 vCPU, 40 Go disque, Ubuntu 24.04, Node 22.

## Problèmes détectés et corrigés

| Problème | Correction |
|---|---|
| 16 vulnérabilités de dépendances dont 2 critiques (RCE dans `next@16.3.3`) | `npm audit fix` → `next` 16.3.3 → 16.5.1, `sharp` → 0.35.6 ; build et tests ré-exécutés avec succès |
| Avertissements Turbopack de traçage de fichiers (chemins dynamiques dans `lib/storage.ts`) | Annotations `turbopackIgnore` ajoutées, 0 avertissement restant |
| Dépendance au stockage objet propriétaire Vercel Blob (incompatible avec un VPS) | Remplacée par un stockage disque local (`lib/storage.ts`), upload via `formidable`, servi par le proxy en production avec repli Node intégré |
| Outillage de déploiement VPS absent (retiré lors d'une tentative antérieure sur Vercel) | Reconstruit entièrement, adapté au modèle à un seul processus (un seul service systemd au lieu de deux) |

## Fichiers modifiés et créés dans cette passe

**Créés** : `lib/storage.ts`, `pages/api/media/[...path].ts`, `SERVER-REQUIREMENTS.md`, `DATABASE-SETUP.md`, `DEPLOYMENT-ULTAHOST.md`, `BACKUP-RESTORE.md`, `UPDATE-PROCEDURE.md`, `ROLLBACK-PROCEDURE.md`, `SECURITY-REPORT.md`, `TEST-REPORT.md`, `PRODUCTION-READINESS.md`, `scripts/deployment-preflight.mjs`, `scripts/deploy.mjs`, `scripts/backup.sh`, `scripts/rollback.sh`, `deploy/systemd/arcp.service`, `deploy/Caddyfile`, `deploy/nginx/arcp.conf.example`, `deploy/hestiacp/proxy.nginx`, `deploy/README.md`.

**Modifiés** : `pages/api/admin/upload.ts`, `components/admin/ImageUploadField.tsx`, `next.config.mjs` (CSP/remotePatterns nettoyés de toute référence Vercel), `.env.example`, `README.md`, `package.json` (dépendances et scripts), `tests/project.test.mjs`.

## Résultats des tests

Voir `TEST-REPORT.md` — lint, typage, 9/9 tests automatisés, build complet, pipeline de déploiement complet (`scripts/deploy.mjs`), scénario de bout en bout authentification + CRUD + upload + 3 formulaires publics, et **le scénario explicite demandé** (modification en admin → vérification publique → redémarrage complet de l'application et de PostgreSQL → toutes les données et fichiers toujours présents).

## Vulnérabilités restantes

`postcss-selector-parser` (modéré, build-time uniquement, risque réel faible) — détail et justification dans `SECURITY-REPORT.md`.

## Configurations manuelles nécessaires (ne peuvent pas être faites depuis cette session)

1. Commande effective du VPS chez UltaHost (confirmation RAM/OS/Node pré-installé).
2. Installation native de PostgreSQL sur ce VPS précis (`DATABASE-SETUP.md`).
3. Configuration réelle du proxy HestiaCP/Nginx/Caddy avec le vrai nom de domaine et émission du certificat Let's Encrypt.
4. DNS pointant réellement vers l'IP du serveur.
5. Génération et saisie des vrais secrets de production (`SESSION_SECRET`, mot de passe PostgreSQL, identifiants du compte propriétaire) — jamais les valeurs d'exemple utilisées pour les tests locaux de cette session.
6. Test de restauration de sauvegarde sur le serveur réel (le script a été relu et sa logique vérifiée, pas exécuté contre une vraie base UltaHost).

## Éléments bloquants

Aucun bloquant technique côté code. Le seul élément non contrôlable depuis cette session est l'accès réel au VPS UltaHost (identifiants root, état exact du panneau HestiaCP) — raison du statut CONDITIONALLY READY plutôt que READY FOR DEPLOYMENT.

## Limite assumée et documentée

Pas de réinitialisation de mot de passe par e-mail (aucun SMTP configuré dans ce projet). Procédure de secours en cas de mot de passe propriétaire perdu :

```bash
sudo -u postgres psql -d arcp -c "UPDATE admin_users SET password_hash = '<hash bcrypt généré>', failed_attempts = 0, locked_until = NULL;"
```

Générer le hash avec : `node -e "require('bcryptjs').hash(process.argv[1], 12).then(console.log)" "NOUVEAU_MOT_DE_PASSE"`.

## Emplacement de l'archive finale

`ULTAHOST-PRODUCTION.zip`, à la racine du projet — contenu détaillé et instructions exactes dans `DEPLOYMENT-ULTAHOST.md`.
