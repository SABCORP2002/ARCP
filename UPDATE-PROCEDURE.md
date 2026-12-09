# Procédure de mise à jour

Sans perte de données : le contenu (base PostgreSQL) et les médias (`media/`) ne sont jamais touchés par une mise à jour du code.

## 1. Sauvegarder d'abord

```bash
./scripts/backup.sh
```

Voir `BACKUP-RESTORE.md`.

## 2. Déployer la nouvelle version

### Depuis une nouvelle archive `.zip`

```bash
sudo systemctl stop arcp
cd /var/www/arcp
unzip -q /chemin/vers/arcp-nouvelle-version.zip -d /tmp/arcp-src
rsync -a --delete \
  --exclude '.env.local' \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude 'media' \
  /tmp/arcp-src/arcp/ /var/www/arcp/
rm -rf /tmp/arcp-src
chown -R arcp:arcp /var/www/arcp
sudo -u arcp node scripts/deploy.mjs
sudo systemctl start arcp
```

### Depuis Git (si le projet est déployé depuis un dépôt)

```bash
cd /var/www/arcp
sudo -u arcp git pull
sudo -u arcp node scripts/deploy.mjs
sudo systemctl restart arcp
```

## 3. Ne jamais redémarrer en cas d'échec

`scripts/deploy.mjs` s'arrête à la première erreur (préflight, migration, build). Ne (re)démarrer `arcp` que si la commande se termine sans erreur — un redémarrage sur un build en échec remettrait en ligne l'ancienne version de façon incohérente (code neuf partiellement en place, ancien processus toujours actif).

## 4. Vérifier après coup

```text
https://VOTRE-DOMAINE/api/health   → 200, "database":"ok"
https://VOTRE-DOMAINE/admin        → écran de connexion
```

Se connecter à l'admin, confirmer que le contenu existant est intact.

## 5. En cas de problème

Voir `ROLLBACK-PROCEDURE.md`.
