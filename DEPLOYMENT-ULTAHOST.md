# Dossier de déploiement — UltaHost (VPS)

Ce document est autonome : il suffit, avec l'archive du projet, pour installer ARCP sur un VPS UltaHost de zéro jusqu'à la mise en ligne.

## 1. Architecture

Une seule application Node.js (Next.js) : site public **et** administration (`/admin`), un seul processus, écoutant sur `127.0.0.1:3000`. PostgreSQL en local. Fichiers téléversés sur disque (`media/`). Voir `SERVER-REQUIREMENTS.md` pour le détail des ressources et `DATABASE-SETUP.md` pour la base.

> Remplacer partout `africanrobotplatform.org` par le domaine réel : `deploy/Caddyfile` ou `deploy/hestiacp/proxy.nginx`, et `.env.local` (`NEXT_PUBLIC_SITE_URL`, `FORM_ALLOWED_ORIGINS`).

## 2. UltaHost — ce qu'il faut commander / demander

- **VPS Linux**, accès **root SSH** ;
- si le VPS est livré avec **HestiaCP** (cas standard UltaHost) : ne rien installer en plus pour le proxy (HestiaCP gère déjà Nginx + Let's Encrypt) ;
- demander au support : confirmation de la version de Node.js installée (sinon l'installer soi-même, étape 3) et que PostgreSQL peut être installé nativement en ligne de commande (il ne l'est pas par défaut, et n'est pas géré depuis HestiaCP).

## 3. Base du serveur (Ubuntu, en root)

```bash
apt update && apt -y upgrade
apt -y install git curl unzip ufw

# Pare-feu : seuls SSH et le proxy sont publics. 3000 reste privé.
ufw allow OpenSSH
ufw allow 80,443/tcp
ufw --force enable

# Node.js 22 (NodeSource) — sauter si déjà installé
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt -y install nodejs

# PostgreSQL natif (voir DATABASE-SETUP.md pour le détail)
apt -y install postgresql
sudo -u postgres psql -c "CREATE ROLE arcp LOGIN PASSWORD 'REMPLACER_PAR_UN_MOT_DE_PASSE_LONG';"
sudo -u postgres psql -c "CREATE DATABASE arcp OWNER arcp;"

# Utilisateur de service dédié (sans shell de connexion)
adduser --system --group --home /var/www/arcp arcp
```

> **Serveur HestiaCP : ne pas installer Caddy.** Nginx (déjà géré par HestiaCP) doit rester l'unique serveur web sur 80/443. Pour un Ubuntu nu sans panneau, installer Caddy à la place (section 6b).

## 4. Déposer le code

```bash
unzip -q /chemin/vers/ULTAHOST-PRODUCTION.zip -d /tmp/arcp-src
mkdir -p /var/www/arcp
cp -a /tmp/arcp-src/arcp/. /var/www/arcp/
rm -rf /tmp/arcp-src
cd /var/www/arcp
chown -R arcp:arcp /var/www/arcp
```

## 5. Secrets (`.env.local`)

Générer un secret de session :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Créer `/var/www/arcp/.env.local` :

```dotenv
NEXT_PUBLIC_SITE_URL=https://africanrobotplatform.org
DATABASE_URL=postgres://arcp:LE_MEME_MOT_DE_PASSE_QUE_ETAPE_3@127.0.0.1:5432/arcp
MEDIA_DIR=media
SESSION_SECRET=LE_SECRET_GENERE_CI_DESSUS
ADMIN_EMAIL=ADRESSE_EMAIL_DU_PROPRIETAIRE
ADMIN_PASSWORD=MOT_DE_PASSE_LONG_UNIQUE_DU_PROPRIETAIRE
FORM_ALLOWED_ORIGINS=https://africanrobotplatform.org
NEXT_PUBLIC_BASE_PATH=
NEXT_PUBLIC_MEMBERSHIP_FORM_ENDPOINT=/api/forms/join
NEXT_PUBLIC_CONTACT_FORM_ENDPOINT=/api/forms/contact
NEXT_PUBLIC_NEWSLETTER_FORM_ENDPOINT=/api/forms/newsletter
NODE_ENV=production
```

Ce fichier ne doit jamais être committé, archivé publiquement ou servi par le proxy.

```bash
chown arcp:arcp /var/www/arcp/.env.local
chmod 600 /var/www/arcp/.env.local
mkdir -p /var/www/arcp/media
chown -R arcp:arcp /var/www/arcp/media
```

## 6. Installation, migration et build

```bash
sudo -u arcp bash -lc 'cd /var/www/arcp && node scripts/deployment-preflight.mjs && node scripts/deploy.mjs'
```

`deployment-preflight.mjs` refuse de continuer si un secret, une URL ou `media/` (inscriptible) manque. `deploy.mjs` enchaîne ensuite, en s'arrêtant à la première erreur : `npm ci` → migration PostgreSQL (`npm run db:migrate`, idempotente) → contenu initial (`npm run db:seed`, idempotent, ne touche jamais à un compte/contenu existant) → compilation (`next build`).

## 6b. Service permanent (systemd)

```bash
sudo cp deploy/systemd/arcp.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now arcp
sudo systemctl status arcp --no-pager
```

Le port 3000 reste fermé au public (UFW) ; seul le proxy y accède en `127.0.0.1`.

## 7. Domaine, proxy et HTTPS

DNS attendus : `@` et `www` → IP du serveur.

### Variante HestiaCP (standard chez UltaHost)

1. Créer le domaine dans HestiaCP, activer **Let's Encrypt**.
2. Coller le contenu de `deploy/hestiacp/proxy.nginx` dans les « Nginx directives / custom template » du domaine.
3. Vérifier qu'aucun autre service n'écoute déjà sur le port 3000 (`ss -ltnp | grep 3000`).

### Variante Ubuntu nu + Caddy

```bash
apt -y install debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update && apt -y install caddy
# remplacer le domaine dans deploy/Caddyfile d'abord
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

### Variante Nginx manuel (sans HestiaCP ni Caddy)

`deploy/nginx/arcp.conf.example` → `/etc/nginx/sites-available/arcp.conf`, activer, puis `certbot --nginx -d africanrobotplatform.org -d www.africanrobotplatform.org`.

## 8. Contrôles après mise en ligne

```text
https://africanrobotplatform.org/api/health   → 200, "database":"ok"
https://africanrobotplatform.org/admin        → écran de connexion
https://africanrobotplatform.org/sitemap.xml  → XML
```

Puis, connecté à l'administration : créer/modifier/supprimer un contenu de chaque type, téléverser une image et un PDF, soumettre les 3 formulaires publics et vérifier qu'ils apparaissent dans « Requests ». Un contenu publié apparaît sur le site public en ~60 secondes (ISR), sans redémarrage.

## 9. Mise à jour

Voir `UPDATE-PROCEDURE.md`.

## 10. Sauvegardes

Voir `BACKUP-RESTORE.md`.

## 11. Retour arrière

Voir `ROLLBACK-PROCEDURE.md`.

## 12. Stockage objet (S3) — option non activée par défaut

Le stockage des images/PDF est actuellement **disque local uniquement** (`lib/storage.ts`, dossier `media/`). Si un bucket S3-compatible (Cloudflare R2, Backblaze B2, AWS S3) est souhaité plus tard pour répartir la charge sur plusieurs serveurs, cela demande d'ajouter un client S3 et un nouveau backend dans `lib/storage.ts` — non implémenté ici faute de compte S3 fourni ; le disque local suffit pour un serveur unique.
