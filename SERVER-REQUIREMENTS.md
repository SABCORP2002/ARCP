# Configuration serveur requise

## Architecture réelle de l'application

Une seule application **Next.js 16** (Pages Router, React 19) regroupant :

- le site public (ISR, `revalidate: 60`) ;
- l'administration, intégrée au même processus, à `/admin` (pas d'app séparée, pas de port séparé).

Un seul processus Node écoute sur `127.0.0.1:3000`. Base de données **PostgreSQL** (accès via `pg`, pool natif). Fichiers téléversés (images, PDF) stockés sur **disque local** (`media/`), servis statiquement par le proxy. Aucune tâche planifiée (cron) interne à l'application — seules les sauvegardes sont plan planifiées côté serveur (cron système, voir `BACKUP-RESTORE.md`). Aucun service temps réel (pas de WebSocket). Aucun envoi d'e-mail (SMTP) n'est configuré dans le code — voir la limitation documentée dans `PRODUCTION-READINESS.md`.

## Type d'hébergement UltaHost nécessaire

**VPS Linux avec accès root SSH** — hébergement mutualisé et cPanel classique sont **incompatibles** : il faut un processus Node permanent (pas de simple CGI/FastCGI PHP), une base PostgreSQL installée nativement, et un reverse proxy configurable.

UltaHost fournit ses VPS avec le panneau **HestiaCP**. Dans ce cas (confirmé avec le support UltaHost) :
- HestiaCP installe Nginx comme unique serveur web sur 80/443 — **ne pas installer Caddy en plus** ;
- PostgreSQL n'est **pas** installé par défaut — l'installer nativement en ligne de commande (paquet `postgresql`), il n'est pas géré depuis le panneau HestiaCP ;
- la configuration du proxy vers l'app Node se fait via les « Nginx directives / custom template » du domaine (voir `deploy/hestiacp/proxy.nginx`).

Un VPS Ubuntu nu (sans HestiaCP) fonctionne aussi — variante Caddy fournie dans `DEPLOYMENT-ULTAHOST.md`.

Un serveur dédié n'est pas nécessaire pour ce volume de trafic.

## Ressources

| | Minimum | Recommandé |
|---|---|---|
| OS | Ubuntu 22.04 (ou la distribution derrière HestiaCP) | Ubuntu 24.04 LTS |
| RAM | 2 Go (1 Go fait échouer la compilation Next.js) | 4 Go |
| vCPU | 1 | 2 |
| Disque | 20 Go | 40 Go SSD/NVMe |
| Node.js | 20.19+ | **22.x** (épinglé par `.node-version`) |
| PostgreSQL | 14 | 16 |
| Accès | SSH root | idem |
| Réseau | 80/443 publics ; 3000 fermé au public (loopback uniquement) | idem |
| Panneau | HestiaCP (fourni par UltaHost) ou aucun | — |

## Logiciels à confirmer auprès de l'hébergeur

- Version de Node.js pré-installée sur le VPS (sinon, l'installer via NodeSource — voir `DEPLOYMENT-ULTAHOST.md`) ;
- disponibilité d'un accès shell root permanent (pas seulement un accès au panneau) ;
- politique de sauvegarde automatique côté hébergeur, en complément de `scripts/backup.sh`.

## Isolation si plusieurs sites partagent le serveur

- utilisateur Linux dédié `arcp` (pas root, pas de shell de connexion) ;
- base de données et rôle PostgreSQL dédiés (`arcp`/`arcp`), pas de partage avec un autre projet ;
- port d'écoute applicatif (`3000`) fermé au public, joignable uniquement par le proxy en loopback ;
- secrets (`.env.local`) lisibles uniquement par l'utilisateur `arcp` (`chmod 600`).
