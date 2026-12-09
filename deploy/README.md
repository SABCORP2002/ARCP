# deploy/ — modèles pour la mise en production

Cible : **un VPS Linux** (Ubuntu 22.04/24.04, ou HestiaCP comme chez UltaHost) faisant tourner l'application ARCP (site public + `/admin`, un seul processus Node) derrière un proxy HTTPS.

| Fichier | Rôle |
|---|---|
| `systemd/arcp.service` | Service unique — `127.0.0.1:3000`, redémarrage auto, accès disque limité à `media/` et `.next/` |
| `Caddyfile` | Proxy inverse + HTTPS **automatique** (recommandé sur un Ubuntu nu). Remplacer le domaine. |
| `nginx/arcp.conf.example` | Alternative Nginx (TLS via certbot). Remplacer le domaine. |
| `hestiacp/proxy.nginx` | Directives à coller dans HestiaCP (serveur déjà géré par HestiaCP : **pas de Caddy**). |

La procédure complète est dans **[`../DEPLOYMENT-ULTAHOST.md`](../DEPLOYMENT-ULTAHOST.md)** : base serveur → secrets → `node scripts/deploy.mjs` → service systemd → domaine/HTTPS → contrôles de santé → sauvegardes.

Hypothèses des modèles (à adapter si besoin) :

- projet dans `/var/www/arcp` ;
- utilisateur système `arcp` ;
- port `3000` fermé au public, joignable uniquement par le proxy en `127.0.0.1`.
