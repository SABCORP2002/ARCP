# Sauvegarde et restauration

## Quoi sauvegarder

1. **Base PostgreSQL** (`arcp`) — tout le contenu éditorial, les comptes, les demandes reçues.
2. **`media/`** — toutes les images et PDF téléversés depuis l'administration.
3. **`.env.local`** — secrets, dans un coffre séparé du serveur (jamais dans la même sauvegarde que le reste, jamais sur un stockage public).

## Sauvegarde automatique

```bash
./scripts/backup.sh
```

Produit `arcp-db-<date>.dump` (`pg_dump -Fc`, cohérent sans verrouiller la base) et `arcp-media-<date>.tgz`, sous `/var/backups/arcp` par défaut (`BACKUP_DIR` pour changer). Conserve 14 jours glissants.

Cron quotidien (3h du matin) :

```cron
0 3 * * * BACKUP_DIR=/var/backups/arcp /var/www/arcp/scripts/backup.sh >> /var/log/arcp-backup.log 2>&1
```

Copier ensuite `/var/backups/arcp` vers un stockage hors du serveur (autre VPS, S3, etc.) — une sauvegarde qui reste sur le même disque ne protège pas d'une panne disque.

## Restauration

### Base de données

```bash
sudo systemctl stop arcp
sudo -u postgres pg_restore --clean --if-exists -d arcp /var/backups/arcp/arcp-db-AAAA-MM-JJ.dump
sudo systemctl start arcp
```

### Médias

```bash
tar xzf /var/backups/arcp/arcp-media-AAAA-MM-JJ.tgz -C /var/www/arcp/
```

## Test de restauration

À faire **avant** la mise en production définitive, et périodiquement ensuite :

1. Restaurer le dernier dump sur une base PostgreSQL de test (pas la base de production).
2. Démarrer l'application contre cette base de test (`DATABASE_URL` pointant dessus).
3. Se connecter à `/admin`, vérifier que le contenu et les comptes sont corrects.

Une sauvegarde jamais restaurée n'est pas une sauvegarde vérifiée.
