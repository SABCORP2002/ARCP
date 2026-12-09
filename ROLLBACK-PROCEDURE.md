# Procédure de retour arrière

## Principe

Les migrations (`db/migrations/*.sql`) sont **additives et irréversibles automatiquement** : aucune d'elles ne supprime jamais de colonne, de table ou de ligne. Revenir à une version de code antérieure est donc toujours sûr vis-à-vis du schéma actuel — le code plus ancien continue de fonctionner contre une base qui a, au pire, des colonnes qu'il n'utilise pas encore.

**Aucune opération destructive n'est automatisée.** Si une version récente a vraiment besoin d'un schéma antérieur (cas rare — suppression d'une colonne, par exemple), cela doit être un script SQL écrit et relu manuellement, jamais exécuté automatiquement.

## Retour arrière du code

```bash
./scripts/rollback.sh <tag-ou-commit-precedent>
```

Le script demande confirmation, arrête le service, bascule sur la référence Git demandée, réinstalle, reconstruit, puis redémarre — sans jamais toucher à la base de données.

Si le déploiement ne vient pas d'un dépôt Git mais d'archives `.zip` successives : conserver l'archive précédente avant chaque mise à jour (`UPDATE-PROCEDURE.md`) et la redéployer de la même façon qu'une mise à jour normale.

## Retour arrière de la base (cas exceptionnel)

Seulement si une donnée a été corrompue par un bug, jamais par automatisme :

```bash
sudo systemctl stop arcp
sudo -u postgres pg_restore --clean --if-exists -d arcp /var/backups/arcp/arcp-db-AAAA-MM-JJ.dump
sudo systemctl start arcp
```

Ceci restaure l'état complet de la base à la date de la sauvegarde choisie — toute donnée créée après cette date est perdue. À utiliser en connaissance de cause, jamais en premier réflexe.

## Vérification après retour arrière

```text
https://VOTRE-DOMAINE/api/health   → 200
https://VOTRE-DOMAINE/admin        → connexion possible, contenu visible
```
