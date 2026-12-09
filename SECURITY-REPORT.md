# Rapport de sécurité

Revue réelle du code (pas une checklist générique) + exécution effective de `npm audit`. Dernière exécution : voir `TEST-REPORT.md` pour l'horodatage et l'environnement.

## Ce qui a été vérifié et est en place

| Point du cahier des charges | État | Preuve |
|---|---|---|
| **Injections SQL** | Aucun vecteur trouvé | Toutes les requêtes passent les valeurs en paramètres (`$1, $2…`). Les seuls fragments SQL interpolés par chaîne (nom de table/colonne) proviennent exclusivement d'un registre fixe (`lib/adminCollections.ts`, `ALLOWED_TABLES` dans `lib/cms-server.ts`, `TABLES` dans `pages/api/admin/requests*.ts`) — jamais d'une valeur de requête brute. Vérifié par recherche exhaustive de tous les appels `query(\`...${…}\`)`. |
| **XSS** | Aucun vecteur trouvé | Aucune utilisation de `dangerouslySetInnerHTML` dans tout le projet (React échappe tout le rendu par défaut). CSP stricte (`script-src 'self'`, pas d'`unsafe-eval`). |
| **CSRF** | Mitigé | Cookie de session `SameSite=Lax` + `HttpOnly` (`lib/adminAuth.ts`) : un navigateur n'envoie pas ce cookie sur une requête POST/PUT/DELETE inter-site (fetch, XHR, ni même un `<form>` POST inter-site), seulement sur une navigation GET de premier niveau — donc aucune requête de mutation inter-site ne peut être authentifiée. Les 3 formulaires publics vérifient en plus l'origine (`lib/form-api.ts`, `FORM_ALLOWED_ORIGINS`), **testé réellement** : origine non autorisée → 403, origine autorisée → 201. |
| **Accès non autorisés / permissions admin** | Vérifié | Toutes les routes `/api/admin/*` appellent `requireApiSession` avant toute opération ; `lib/withAdminPage.ts` fait de même pour les pages ; **testé réellement** : appel sans cookie → 401, après `logout` → 401. |
| **Téléversements malveillants** | Mitigé | `lib/storage.ts` : liste blanche stricte de types MIME (images courantes + PDF), nom de fichier **toujours régénéré côté serveur** (jamais le nom fourni par le client), plafond de taille par type (8 Mo images / 20 Mo PDF) vérifié deux fois (formidable puis `saveUpload`). **Testé réellement** : upload PNG et PDF acceptés, type non autorisé rejeté, upload sans session rejeté (401). |
| **Force brute** | Mitigé | Verrouillage du compte admin **en base de données** (`admin_users.failed_attempts`/`locked_until`, 8 tentatives puis 15 min) — volontairement pas en mémoire, qui ne résiste pas à un redémarrage de processus. Un seul compte existant au total (système mono-propriétaire), donc pas de contournement par essai sur d'autres comptes. |
| **Limitation de requêtes (formulaires publics)** | En place, limite documentée | Limiteur en mémoire (`lib/form-api.ts`, 5 requêtes/10 min par IP+route) — adapté à un unique processus Node sur un VPS (contrairement à du serverless multi-instance où la mémoire ne serait pas partagée). |
| **Stockage des mots de passe** | Sûr | `bcryptjs`, coût 12, jamais de mot de passe en clair stocké ou journalisé. |
| **CORS** | Pas de surface — par conception | Aucun en-tête `Access-Control-Allow-Origin` n'est défini nulle part dans le projet (vérifié par recherche) : les routes API sont same-origin par défaut, pas de API ouverte involontairement à d'autres domaines. |
| **Cookies et sessions** | Sûr | `HttpOnly`, `SameSite=Lax`, `Secure` en production, `Path=/`. Signature HMAC-SHA256 vérifiée en temps constant (`timingSafeEqual`). Rotation du mot de passe = invalidation immédiate de toutes les anciennes sessions (empreinte dérivée du hash courant). |
| **En-têtes de sécurité HTTP** | En place | `next.config.mjs` : CSP, `Referrer-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Strict-Transport-Security` (HSTS, préchargement). |
| **Exposition de fichiers sensibles** | Vérifié | `.env*` exclu de Git (`.gitignore`) et de l'archive de livraison ; aucun secret dans le code source (recherche effectuée) ; `/media/*` ne sert que des fichiers dont l'extension est explicitement autorisée (`pages/api/media/[...path].ts`), avec garde anti-traversée de chemin (`..` rejeté), **testé réellement**. |
| **Mode debug/développement** | Désactivé en production | `NODE_ENV=production` fixé par le service systemd ; `next build` + `next start` (pas `next dev`). |
| **Dépendances vulnérables** | Audité et corrigé | Voir ci-dessous. |

## `npm audit` — avant / après

**Avant correction** : 16 vulnérabilités (2 critiques, 5 hautes, 9 modérées), dont plusieurs CVE critiques dans `next@16.3.3` (RCE dans `next/og`, SSRF dans l'optimisation d'image, empoisonnement de cache SSG/ISR).

**Correction appliquée** : `npm audit fix` → `next` mis à jour `16.3.3 → 16.5.1`, `sharp` `→ 0.35.6`, plus `zod` et `source-map-js`. Build et suite de tests complets ré-exécutés avec succès après la mise à jour (voir `TEST-REPORT.md`).

**Après correction** :

```
2 moderate severity vulnerabilities
postcss-selector-parser <6.1.5 (via @tailwindcss/typography → tailwindcss)
```

Risque réel estimé **faible** : cette vulnérabilité (déni de service CPU par sélecteur CSS pathologique) ne s'exerce qu'au moment de la compilation du CSS du projet — aucune entrée utilisateur n'atteint ce code en production. La correction proposée par npm (`npm audit fix --force`) **rétrograderait** `@tailwindcss/typography` vers une version antérieure, un changement cassant non nécessaire ici. Laissé tel quel, documenté, à surveiller lors d'une prochaine mise à jour de Tailwind.

## Points non couverts (limites assumées, pas des failles silencieuses)

- **Pas de réinitialisation de mot de passe par e-mail** : aucun SMTP n'a jamais été configuré dans ce projet. Récupération en cas d'oubli : intervention manuelle en base (voir `PRODUCTION-READINESS.md`).
- **Un seul compte administrateur** : pas de gestion de rôles/permissions multiples — non demandé par le projet existant, cohérent avec un site à propriétaire unique.
- **Pas de pare-feu applicatif (WAF)** : repose sur le pare-feu système (UFW, ports 80/443/22 uniquement) et les en-têtes/validations ci-dessus — suffisant pour ce profil de trafic, à réévaluer si le trafic ou la surface d'attaque change significativement.
