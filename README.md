<div align="center">

# Chronos By LMT Media

**par Zeimacode**

**Au moins, tu n'auras plus l'excuse de dire, tu ne savais pas....**

Un espace commun pour organiser les disponibilités, préparer les épisodes, répartir les tâches et prévenir l’équipe sur Discord.

**Interface claire · Thème sombre · Connexion Discord · PostgreSQL sur Supabase**

[Utiliser Chronos](#utiliser-chronos) · [Installer son instance](#installer-son-instance) · [Configurer Discord](#configurer-discord) · [Déployer](#déployer-en-production) · [Dépannage](#dépannage)

</div>

---

## Présentation

Chronos By LMT Media est un dashboard collaboratif pour une équipe qui produit un podcast. Il rassemble les informations habituellement dispersées entre messages Discord, conversations et documents : qui est disponible, quelle émission arrive, quelles tâches restent à faire et où trouver les ressources.

L’application comprend cinq espaces :

| Espace             | À quoi il sert                                                                          |
| ------------------ | --------------------------------------------------------------------------------------- |
| **Vue d’ensemble** | Voir la prochaine émission, les retards, les créneaux communs et les documents utiles.  |
| **Disponibilités** | Renseigner ses heures et repérer les moments où l’équipe peut se retrouver.             |
| **Émissions**      | Préparer les épisodes, leurs tâches, leur fil conducteur et leurs ressources.           |
| **Équipe**         | Gérer les membres et, pour les admins, approuver les accès et consulter les connexions. |
| **Rappels**        | Préparer et envoyer un message Discord regroupant les tâches par personne.              |

**Le fonctionnement actuel est prévu pour une équipe par instance.** Tous les membres approuvés accèdent au même espace de travail. Pour héberger plusieurs équipes indépendantes, prévoir des instances et des bases distinctes ; il n’existe pas de gestion multi-organisation dans cette version.

## Sommaire

- [Utiliser Chronos](#utiliser-chronos)
- [Installer son instance](#installer-son-instance)
- [Configurer Supabase](#configurer-supabase)
- [Configurer Discord](#configurer-discord)
- [Variables de configuration](#variables-de-configuration)
- [Créer le premier admin](#créer-le-premier-admin)
- [Ajouter les données de démonstration](#ajouter-les-données-de-démonstration)
- [Déployer en production](#déployer-en-production)
- [Sauvegarder et restaurer](#sauvegarder-et-restaurer)
- [Mettre à jour une installation](#mettre-à-jour-une-installation)
- [Développement et tests](#développement-et-tests)
- [Architecture et API](#architecture-et-api)
- [Sécurité et données conservées](#sécurité-et-données-conservées)
- [Dépannage](#dépannage)
- [Limites actuelles](#limites-actuelles)
- [Licence](#licence)
- [Contribuer et signaler un problème](#contribuer-et-signaler-un-problème)
- [Documentation officielle](#documentation-officielle)

---

## Utiliser Chronos

Cette section concerne les membres d’une équipe. L’administrateur de l’instance s’occupe de l’installation et fournit l’adresse du site.

### 1. Se connecter

1. Ouvrir l’adresse de Chronos communiquée par l’équipe.
2. Cliquer sur **Continuer avec Discord**.
3. Autoriser l’application Discord à identifier le compte.
4. Lors d’une première visite, attendre la validation d’un admin.
5. Sur l’écran d’attente, cliquer sur **Vérifier mon accès** après validation.

Un compte en attente ne peut pas lire les données du dashboard. Avoir un compte Discord ou être présent sur le serveur Discord de l’équipe ne donne pas automatiquement accès à Chronos.

Pour quitter la session, utiliser le bouton de déconnexion dans l’en-tête. Les sessions expirent au bout de sept jours ; une nouvelle connexion sera alors nécessaire.

### 2. Consulter la vue d’ensemble

La page d’accueil rassemble :

- Le compte à rebours de la prochaine émission planifiée, avec sa date et son heure.
- Les émissions en préparation et le nombre de tâches terminées.
- Les tâches dont l’échéance est dépassée.
- Les créneaux communs de la semaine.
- Les disponibilités globales du jour par membre et par tranche.
- Les documents communs à l’équipe.
- La liste de toutes les tâches, y compris celles sans émission.

Une tâche est en retard lorsque son échéance est antérieure au jour courant et qu’elle n’est pas terminée. Dans les listes, les tâches terminées passent après les tâches ouvertes ; les tâches ouvertes sont triées par échéance.

### 3. Renseigner ses disponibilités

L’onglet **Disponibilités** s’ouvre sur la vue **Équipe**. L’adresse garde la vue et la semaine : `/?onglet=disponibilites&vue=horaire&semaine=2026-12-14` (le lundi). La vue équipe et la semaine courante n’ajoutent pas de paramètre.

- **Équipe** : une heatmap jour × matin / après-midi / soir. La couleur et le nombre indiquent combien de membres sont disponibles. Sous 1024 px, la même information devient une liste, une personne par bloc. Un clic ou Entrée sur une case liste qui est là, qui hésite et qui manque.
- **Par membre** : une ligne par personne, avec le statut en icône et en texte.
- **Plages horaires** : le planning au quart d’heure.
- **Ma saisie** : pour soi, les préréglages Matin (00:00–12:00), Après-midi (12:00–18:00), Soir (18:00–24:00) et Journée (00:00–24:00). Un clic fait le cycle Dispo → Peut-être → Indispo → effacer. **Copier la semaine précédente** et **Copier vers la semaine suivante** recopient ses propres plages.

Une plage déjà découpée (par exemple 09:00–11:00) n’est pas écrasée par le préréglage Matin : elle s’ouvre dans le planning horaire. La journée entière demande confirmation avant de remplacer les plages du jour.

Les anciennes réponses « matin / après-midi / soir », enregistrées à part, restent visibles sur la heatmap tant qu’aucune plage horaire ne couvre la tranche. Les nouvelles saisies passent par les plages horaires.

#### Planning horaire

1. Cliquer sur **Ajouter un créneau**.
2. Choisir une date, une heure de début, une heure de fin et une disponibilité.
3. Enregistrer.
4. Glisser le bloc pour changer son heure ou son jour dans la semaine affichée.
5. Tirer le bord supérieur ou inférieur pour changer le début ou la fin.

Les modifications sont sauvegardées après le glissement. Les horaires sont alignés sur des pas de **15 minutes**. Un créneau doit durer au moins 15 minutes et rester dans la même journée.

Exemples :

| Créneau       | Résultat                                           |
| ------------- | -------------------------------------------------- |
| 18:00 → 20:00 | Valide.                                            |
| 18:15 → 19:45 | Valide.                                            |
| 18:10 → 19:00 | Refusé : le début n’est pas aligné sur 15 minutes. |
| 22:00 → 24:00 | Valide : `24:00` désigne la fin de la journée.     |
| 23:00 → 01:00 | Créer deux plages, une sur chaque date.            |

Un double-clic sur une zone vide du calendrier préremplit une nouvelle plage. Le filtre permet d’afficher une personne ou toute l’équipe.

**Au clavier :** Entrée ou Espace ouvre le formulaire, Suppr demande la suppression, les flèches déplacent de 15 minutes ou d’un jour, Majuscule et flèche haut ou bas ajustent le début ou la fin. Les bords du bloc restent utilisables à la souris et au doigt. La colonne des heures reste visible pendant le défilement horizontal. **Maintenant** ramène la grille sur l’heure courante. Sur mobile, les boutons **Modifier** sous la grille restent disponibles.

Seuls ses propres créneaux sont modifiables. Deux plages d’une même personne ne peuvent pas se chevaucher, même si leurs statuts diffèrent. En cas de refus, vérifier les heures des plages déjà présentes.

#### Comprendre les créneaux communs

Le seuil est calculé avec les membres actifs :

```text
Seuil = maximum entre 2 et la moitié de l’équipe arrondie au supérieur
```

| Membres actifs | Personnes « Dispo » nécessaires         |
| -------------- | --------------------------------------- |
| 1              | 2 : aucun créneau commun possible seul. |
| 2              | 2                                       |
| 4              | 2                                       |
| 5              | 3                                       |
| 6              | 3                                       |
| 8              | 4                                       |

Dans le planning horaire, les heures doivent réellement se chevaucher. Trois personnes disponibles à trois heures différentes ne forment pas un créneau commun. Une personne n’est comptée qu’une fois ; les réponses « Peut-être » et « Indispo » ne comptent pas dans le seuil.

Les heures du planning sont conçues comme des heures locales **Europe/Paris**. Pour conserver des dates cohérentes entre utilisateurs et serveur, configurer aussi le serveur avec ce fuseau.

### 4. Préparer une émission

Dans **Émissions**, créer un épisode avec un titre, éventuellement un numéro, une date, une heure et une description.

Les statuts disponibles sont :

```text
Idée → En prépa → Prête → Enregistrée → Publiée
```

Le statut se modifie dans le formulaire de l’émission. Il n’est pas changé automatiquement lorsque toutes les tâches sont terminées.

Chaque émission possède :

- **Des tâches** : catégorie, personne assignée, échéance et statut.
- **Un fil conducteur** : séquences ordonnées, durée en minutes et notes.
- **Des documents** : liens vers un brief, un document de travail ou des ressources.

Pour les tâches, les catégories sont **À écrire**, **À préparer** et **À produire** ; les statuts sont **À faire**, **En cours** et **Fait**. Une tâche peut rester non assignée.

Pour réordonner le fil conducteur, glisser la poignée d’une séquence. Au clavier : sélectionner la poignée, appuyer sur **Espace**, utiliser les flèches, puis appuyer de nouveau sur **Espace**. La durée totale additionne les durées renseignées.

Seuls les admins peuvent valider le fil conducteur ou supprimer une émission. La suppression d’une émission supprime également ses tâches, ses séquences et ses documents liés.

La validation est une marque de validation enregistrée avec le nom de l’admin ; ce n’est pas un verrou d’édition ni une version figée du fil conducteur. Elle n’est pas automatiquement retirée lors d’une modification ultérieure : l’équipe doit organiser sa relecture.

### 5. Partager les documents

Ajouter les ressources communes depuis la vue d’ensemble et les ressources spécifiques depuis leur émission.

Les types proposés sont **Lien**, **Doc**, **Brief** et **Asset**. Les adresses doivent commencer par `http://` ou `https://`.

Chronos conserve le titre et le lien. Les fichiers restent sur le service utilisé par l’équipe : Drive, outil de documents, hébergement de ressources, etc. Il faut donc aussi donner aux collègues les permissions nécessaires sur ce service.

### 6. Gérer l’équipe et les accès

L’onglet **Équipe** sépare l’annuaire et la console d’accès.

- **Membres**, pour toute l’équipe : l’annuaire. Chacun peut modifier son nom, sa couleur et l’identifiant Discord de son propre compte.
- **Accès**, pour les admins seulement : demandes en attente, sessions actives et historique des connexions. Le nombre de demandes en attente est indiqué sur l’onglet Équipe et sur le sous-onglet Accès.

L’adresse `/?onglet=equipe&section=acces` ouvre Accès pour un admin. Un membre qui force cette adresse voit Membres, sans les données d’accès.

Un membre ne peut pas changer un rôle, ni le sien ni celui d’un autre, et ne peut pas modifier la fiche de quelqu’un d’autre. Un identifiant Discord déjà lié au compte connecté ne peut pas être remplacé par un autre : on peut l’enregistrer s’il correspond au compte authentifié, ou le laisser tel quel.

Pour approuver quelqu’un :

1. Vérifier le nom et l’identifiant Discord de la demande.
2. Choisir de créer un nouveau membre ou d’associer le compte à une fiche existante.
3. Cliquer sur **Approuver**.
4. Prévenir la personne, qui peut cliquer sur **Vérifier mon accès**.

Associer un compte à une fiche existante permet de retrouver les tâches et disponibilités déjà rattachées à cette fiche. Une fiche déjà liée à un autre compte ne peut pas être réattribuée par ce formulaire.

Ajouter une fiche membre manuellement ne suffit pas à connecter la personne : elle doit encore effectuer sa connexion Discord et obtenir son accès.

Un admin peut modifier le nom, la couleur, l’identifiant Discord, le rôle et l’état actif/inactif d’un membre. Les rôles s’affichent « Admin » et « Membre ». Désactiver un membre bloque son accès à l’API. Le dernier admin actif ne peut pas être supprimé, désactivé ou rétrogradé.

Pour conserver l’historique des tâches et des disponibilités, préférer la désactivation à la suppression. La suppression retire les disponibilités du membre et laisse ses tâches non assignées. Le compte Discord lié perd son lien vers la fiche membre et ne peut plus accéder au dashboard.

**Attention au refus d’une demande :** le formulaire actuel traite seulement les comptes en attente. Il n’existe pas encore de bouton pour réexaminer un compte refusé ; une correction de son état nécessite une intervention contrôlée en base.

#### Qui peut faire quoi ?

| Action                                    | Membre approuvé et actif | Admin approuvé et actif |
| ----------------------------------------- | :----------------------: | :---------------------: |
| Consulter le dashboard et les ressources  |           Oui            |           Oui           |
| Modifier ses disponibilités               |           Oui            |           Oui           |
| Modifier celles d’un autre membre         |           Non            |           Non           |
| Créer et modifier les émissions           |           Oui            |           Oui           |
| Gérer les tâches, séquences et documents  |           Oui            |           Oui           |
| Valider le fil conducteur                 |           Non            |           Oui           |
| Supprimer une émission                    |           Non            |           Oui           |
| Modifier son nom, sa couleur et son ID Discord | Oui | Oui |
| Modifier la fiche ou le rôle d’un autre membre | Non | Oui |
| Approuver ou refuser les demandes d’accès |           Non            |           Oui           |
| Consulter les demandes, les connexions et la présence | Non | Oui |
| Configurer le webhook Discord             |           Non            |           Oui           |
| Générer et copier un rappel               |           Oui            |           Oui           |
| Publier un rappel dans le salon Discord   |           Non            |           Oui           |

La présence correspond à une activité de session dans les cinq dernières minutes. Elle ne correspond pas au statut en ligne sur Discord. Le navigateur vérifie la session chaque minute. Les demandes d’accès se chargent à l’ouverture, puis après chaque décision ou avec le bouton d’actualisation.

### 7. Envoyer un rappel Discord

#### Configurer le salon, une seule fois

Un admin doit :

1. Créer un webhook dans les intégrations du salon Discord concerné, avec les permissions Discord adaptées.
2. Copier son URL.
3. Dans **Rappels**, renseigner l’URL et le nom du salon.
4. Enregistrer la configuration.
5. Utiliser **Tester le webhook enregistré**.

Le bouton de test publie réellement un message dans le salon. Le nom du salon renseigné dans Chronos est un libellé ; c’est l’URL du webhook qui détermine la destination réelle.

#### Préparer et envoyer le message

1. Choisir toutes les tâches ou celles d’une émission.
2. Cliquer sur **Générer le message**.
3. Relire et modifier l’aperçu si nécessaire.
4. Cliquer sur **Copier**. Un admin peut aussi cliquer sur **Envoyer sur Discord**.

Le message regroupe les tâches non terminées par personne, triées par échéance. Les tâches sans personne assignée sont listées séparément.

Une personne avec un ID Discord renseigné est mentionnée avec `<@ID>`. Sinon, son nom apparaît sous la forme `@Nom`, sans garantie de notification Discord. La réception effective dépend aussi des réglages de notification de chacun.

**Limites de l’envoi :**

- Le webhook publie dans un salon, pas en message privé. Seuls les admins peuvent l’utiliser.
- Le message est refusé au-delà de **1 900 caractères** (la limite Discord est de 2 000, la marge laisse de la place aux mentions). L’aperçu affiche le compteur.
- Les mentions globales `@everyone` et `@here` ne sont pas activées par l’application.
- L’envoi est manuel : il n’existe pas de planification automatique des rappels.
- Changer la source des tâches ne régénère pas le texte : cliquer à nouveau sur **Générer le message**.

#### Envoyer des messages privés (bot Discord)

Les admins disposent dans **Rappels → Messages privés** d’un panneau dédié aux relances individuelles en DM :

- **Disponibilités à renseigner** : membres actifs sans disponibilité saisie pour les émissions `PREP`/`READY` à venir (sous 30 jours).
- **Tâches en attente** : membres ayant des tâches ouvertes sans échéance ou à échéance proche/en retard (sous 14 jours).
- **Publication à valider** : admins actifs lorsque des publications sont au statut **En attente de validation**.
- **Publication à paraître** : responsables des publications validées ou programmées dans les 7 prochains jours.

Les destinataires et les textes sont calculés côté serveur. Chaque envoi nécessite `DISCORD_BOT_TOKEN` (un bot invité sur le serveur partagé avec les membres) et un ID Discord renseigné sur la fiche du membre ; les membres sans ID Discord sont ignorés et tracés dans le journal `DmLog`.

Les envois partent par groupes d’au plus 20 destinataires, en petits lots parallèles séparés d’une pause, pour rester dans le temps d’une fonction Vercel et sous les limites de débit de Discord. Si le temps ou le débit interrompt l’envoi, la réponse indique qui a été contacté et qui ne l’a pas été.

### 8. Organiser le calendrier éditorial (Publications)

L’onglet **Publications** centralise la communication réseaux sociaux de LMT-Media :

- **Vues Liste et Calendrier** : suivi groupé par statut ou par grille mensuelle, avec filtres par réseau, statut et responsable.
- **Workflow de validation** : `Brouillon` → `En préparation` → `En attente de validation` → `Validée` (admin uniquement) → `Programmée` (date requise, responsable ou admin) → `Publiée` ou `Annulée`. Seul le responsable ou un admin peut modifier le contenu, la date, le responsable ou le statut, y compris programmer la publication. Les autres membres approuvés peuvent la consulter et la commenter. La validation et les retours en arrière depuis un statut déjà engagé restent réservés aux admins. Une modification de contenu par le responsable, s’il n’est pas admin, sur une publication déjà validée ou programmée la renvoie automatiquement en validation.
- **Médias et collaboration** : ajout de liens HTTP(S) (image, vidéo, miniature, lien), liaison optionnelle à une émission et fil de commentaires internes.

---

## Installer son instance

Cette section s’adresse à une personne qui souhaite mettre Chronos en place pour sa propre équipe.

### Ce qu’il faut préparer

| Élément                                      | Utilité                                               |
| -------------------------------------------- | ----------------------------------------------------- |
| Le code du projet et son `package-lock.json` | Installer les mêmes dépendances.                      |
| Node.js et npm                               | Exécuter Next.js et les commandes du projet.          |
| Un projet Supabase                           | Héberger PostgreSQL et les données de l’équipe.       |
| Une application Discord Developer            | Permettre la connexion OAuth2.                        |
| Un compte Discord personnel                  | Activer le premier admin.                             |
| Un hébergement Node.js pour la production    | Faire fonctionner les pages, les API et les sessions. |
| Un domaine avec HTTPS pour la production     | Exposer l’application et sécuriser les cookies.       |
| Un webhook Discord, facultatif               | Envoyer les rappels dans un salon.                    |

Utiliser une version LTS de Node.js encore prise en charge : **22**, **24** ou **26**. La LTS active est Node.js 26 (fichier `.nvmrc`). Vérifier les versions avec :

```bash
node --version
npm --version
```

Les instructions shell ci-dessous utilisent Bash. Sous Windows, utiliser un environnement compatible ou adapter les commandes de copie et les variables d’environnement à PowerShell.

### Installation locale, dans l’ordre

Récupérer le dépôt depuis son emplacement réel puis ouvrir son dossier. Les exemples utilisent le nom `Chronos` pour ce dossier ; l’URL du dépôt dépend de l’endroit où le projet est distribué.

```bash
cd Chronos
npm ci
cp .env.example .env.local
```

La copie du fichier d’exemple concerne une **installation neuve**. Si `.env.local` existe déjà, le conserver et compléter seulement les variables manquantes.

Ensuite :

1. [Configurer Supabase](#configurer-supabase).
2. [Configurer Discord](#configurer-discord).
3. Choisir une méthode de [création du premier admin](#créer-le-premier-admin).
4. Compléter `.env.local` avec ses propres valeurs.
5. Préparer la base et démarrer :

```bash
npm run db:generate
npm run db:validate
npm run db:status
npm run db:deploy
npm run dev
```

Sur une base neuve, `db:status` peut signaler que les migrations ne sont pas encore appliquées et terminer avec un code non nul : c’est précisément l’étape suivante qui les applique.

Ouvrir **http://localhost:3000**. Éviter de mélanger `localhost` et `127.0.0.1` pendant les essais OAuth.

### Installation pour une autre équipe

Chaque installation doit disposer de ses propres :

- Projet Supabase et chaînes de connexion PostgreSQL.
- Application Discord, Client ID, Client Secret et URI de retour.
- Code d’initialisation ou liste d’admins initiaux.
- Domaine de production et valeur `APP_URL`.
- Webhook de rappel si cette fonctionnalité est utilisée.

Ne pas distribuer une copie de `.env.local` avec ses identifiants personnels. Deux installations utilisant la même base et le même schéma `studio` partageraient les données et les accès ; ce ne seraient pas deux équipes isolées.

---

## Configurer Supabase

### 1. Créer ou choisir le projet

Créer un projet dans le [dashboard Supabase](https://supabase.com/dashboard), conserver le mot de passe de la base et attendre que le projet soit accessible.

Si le projet héberge déjà d’autres applications, identifier leurs schémas avant toute migration. Chronos réserve le schéma PostgreSQL **`studio`**, dont le nom technique reste présent malgré le changement de marque.

### 2. Récupérer la chaîne PostgreSQL

Depuis le projet, ouvrir **Connect**, puis récupérer une connexion **Session pooler**.

La chaîne ressemble à ceci, avec des valeurs fictives :

```dotenv
DATABASE_URL="postgresql://postgres.VOTRE_PROJET:MOT_DE_PASSE_ENCODE@VOTRE_HOTE_POOLER:5432/postgres?schema=studio&sslmode=require"
DIRECT_URL="postgresql://postgres.VOTRE_PROJET:MOT_DE_PASSE_ENCODE@VOTRE_HOTE_POOLER:5432/postgres?schema=studio&sslmode=require"
```

Remplacer le nom d’utilisateur, l’hôte et le mot de passe par ceux du projet. Ne pas recopier une région ou un hôte provenant d’une autre installation.

Le mot de passe est celui de **PostgreSQL**, pas le mot de passe du compte Supabase. Les caractères spéciaux doivent être encodés dans l’URI : par exemple, `@` devient `%40`. Effectuer cet encodage localement plutôt que de transmettre un mot de passe à un site tiers.

Les valeurs `https://...supabase.co`, `sb_publishable_...` et `sb_secret_...` sont des informations d’API HTTP. Elles ne remplacent pas une chaîne `postgresql://...` pour Prisma.

### 3. Choisir les connexions adaptées

| Variable       | Serveur Node persistant                                           | Plateforme avec de nombreuses instances courtes                                                           |
| -------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Pooler de session, généralement port 5432.                        | Pooler transactionnel, généralement port 6543, avec `pgbouncer=true` et une limite de connexions adaptée. |
| `DIRECT_URL`   | Pooler de session ou connexion directe compatible avec le réseau. | Pooler de session ou connexion directe ; pas le pooler transactionnel pour les migrations.                |

Pour un premier déploiement sur serveur Node, utiliser le pooler de session pour les deux variables simplifie la configuration. Les valeurs exactes et la disponibilité réseau sont à vérifier dans le panneau **Connect** et dans le [guide officiel Prisma de Supabase](https://supabase.com/docs/guides/database/prisma).

### 4. Appliquer les migrations

```bash
npm run db:generate
npm run db:validate
npm run db:deploy
npm run db:status
```

La migration crée les tables de Chronos dans `studio`. Elle active RLS et retire aux rôles `anon` et `authenticated` l’accès au schéma. Les requêtes passent par le serveur Chronos et ses contrôles d’accès, avec les identifiants PostgreSQL côté serveur.

Ces migrations sont préparées pour **Supabase** et ses rôles PostgreSQL. Sur un PostgreSQL générique, elles peuvent nécessiter une adaptation des instructions faisant référence à ces rôles.

Ne pas modifier une migration déjà appliquée sur une instance partagée. Ajouter une nouvelle migration pour faire évoluer la structure. Ne pas utiliser `prisma migrate reset` sur une base contenant des données à conserver.

---

## Configurer Discord

### 1. Créer l’application OAuth2

1. Ouvrir le [Discord Developer Portal](https://discord.com/developers/applications).
2. Créer ou sélectionner l’application dédiée à Chronos.
3. Dans la configuration OAuth2, relever le **Client ID**.
4. Générer ou récupérer le **Client Secret**.
5. Les renseigner dans `.env.local`, uniquement côté serveur.

```dotenv
DISCORD_CLIENT_ID="ID_NUMERIQUE_DE_L_APPLICATION"
DISCORD_CLIENT_SECRET="SECRET_DE_L_APPLICATION"
```

La connexion utilise OAuth2 avec le scope `identify`. Aucun bot Discord ni token de bot n’est nécessaire pour cette connexion.

### 2. Déclarer l’URI de retour

Dans **OAuth2 → Redirects**, ajouter exactement :

```text
http://localhost:3000/api/auth/discord/callback
```

Puis enregistrer les changements dans le portail Discord.

En production, ajouter également l’URI du domaine réel :

```text
https://chronos.example.com/api/auth/discord/callback
```

Les URI doivent correspondre exactement à l’adresse envoyée par Chronos : protocole, domaine, port et chemin. Ne pas ajouter de slash final au callback si l’application n’en envoie pas.

| Adresse publique de l’application | `APP_URL`                     | URI à enregistrer chez Discord                          |
| --------------------------------- | ----------------------------- | ------------------------------------------------------- |
| Local sur le port 3000            | `http://localhost:3000`       | `http://localhost:3000/api/auth/discord/callback`       |
| Local sur le port 3001            | `http://localhost:3001`       | `http://localhost:3001/api/auth/discord/callback`       |
| Production                        | `https://chronos.example.com` | `https://chronos.example.com/api/auth/discord/callback` |

Si Next démarre sur un autre port parce que le port 3000 est occupé, mettre aussi à jour `APP_URL` et les redirects Discord, ou libérer le port prévu.

### 3. Distinguer les trois identifiants

| Élément                | Exemple de forme  | Utilité                                                          |
| ---------------------- | ----------------- | ---------------------------------------------------------------- |
| Client ID              | Suite de chiffres | Identifie l’application OAuth2.                                  |
| Client Secret          | Chaîne secrète    | Permet au serveur d’échanger le code OAuth.                      |
| ID utilisateur Discord | Suite de chiffres | Identifie une personne pour les admins initiaux et les mentions. |

Un pseudo tel que `monpseudo` n’est pas un ID utilisateur. Pour copier son ID personnel, activer le mode développeur dans Discord puis utiliser l’action de copie de l’identifiant sur son profil.

---

## Variables de configuration

Le fichier de référence à distribuer est **[.env.example](.env.example)**. Les vraies valeurs restent dans `.env.local` ou dans le gestionnaire de secrets de l’hébergeur.

| Variable                               | Obligatoire                                   | Description                                                                                                               |
| -------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                         | Oui                                           | Connexion PostgreSQL utilisée par Prisma à l’exécution.                                                                   |
| `DIRECT_URL`                           | Oui pour les commandes Prisma de ce projet    | Connexion de migration, directe ou via pooler de session.                                                                 |
| `APP_URL`                              | À renseigner explicitement                    | Origine publique du site, sans chemin : le défaut local est `http://localhost:3000`.                                      |
| `DISCORD_CLIENT_ID`                    | Oui                                           | Identifiant de l’application Discord.                                                                                     |
| `DISCORD_CLIENT_SECRET`                | Oui                                           | Secret OAuth2, réservé au serveur.                                                                                        |
| `DISCORD_BOT_TOKEN`                    | Optionnel (requis pour les DM)                | Token du bot Discord invité sur le serveur pour envoyer des messages privés.                                              |
| `ADMIN_SETUP_TOKEN`                    | Si cette méthode d’initialisation est choisie | Code privé de 32 à 300 caractères pour activer le premier admin.                                                          |
| `ADMIN_DISCORD_IDS`                    | Si cette méthode d’initialisation est choisie | IDs utilisateurs numériques séparés par des virgules ; ces comptes en attente sont approuvés comme admins à la connexion. |
| `NEXT_PUBLIC_SUPABASE_URL`             | Non dans le fonctionnement actuel             | Réservé à une éventuelle intégration du client HTTP Supabase.                                                             |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Non dans le fonctionnement actuel             | Clé publique HTTP ; n’est pas utilisée par Prisma.                                                                        |
| `STUDIO_TEST_URL`                      | Pour les tests d’intégration                  | Adresse du serveur ciblé par les scripts de test.                                                                         |
| `TZ`                                   | Recommandé sur le serveur                     | Utiliser `Europe/Paris` pour aligner les calculs de dates locaux sur le planning.                                         |

Les variables préfixées par `NEXT_PUBLIC_` sont destinées au navigateur. Ne jamais préfixer un secret Discord, un mot de passe PostgreSQL ou le code admin de cette façon.

### Priorité des fichiers

- Next.js charge les fichiers d’environnement selon son mode ; les variables déjà fournies au processus ont priorité.
- Les commandes Prisma et les scripts lancés via `scripts/with-env.mjs` lisent `.env.local` puis `.env`, sans écraser les variables déjà fournies au processus.
- Éviter de dupliquer les mêmes variables dans plusieurs fichiers.
- Après une modification de configuration, redémarrer complètement le serveur.

Pour une installation neuve, garder les vraies valeurs dans un seul `.env.local` est le chemin le plus simple. Sous Linux, limiter son accès :

```bash
chmod 600 .env.local
```

---

## Créer le premier admin

Choisir **une des deux méthodes** avant d’ouvrir l’application à l’équipe.

### Méthode A — code de configuration privé

Générer un code aléatoire localement :

```bash
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'
```

Copier le résultat dans `.env.local` :

```dotenv
ADMIN_SETUP_TOKEN="VOTRE_CODE_ALEATOIRE_PRIVE"
```

Le code doit compter au moins 32 caractères. Le conserver privé : avant l’initialisation, toute personne connectée avec Discord qui le possède peut devenir le premier admin.

Puis :

1. Démarrer ou redémarrer Chronos.
2. Effectuer sa connexion Discord.
3. Sur l’écran d’attente, cliquer sur **Configurer le premier admin**.
4. Saisir le code.
5. Cliquer sur **Activer mon accès admin**.
6. Retirer `ADMIN_SETUP_TOKEN` de la configuration après activation et redémarrer le serveur.

Le formulaire refuse l’opération si un compte approuvé est déjà lié à un admin actif.

### Méthode B — liste d’IDs Discord initiaux

Renseigner les IDs personnels des administrateurs :

```dotenv
ADMIN_DISCORD_IDS="ID_PERSONNEL_1,ID_PERSONNEL_2"
```

Lors de sa connexion, un compte en attente figurant dans cette liste est approuvé et associé à un membre admin. Cette liste est une configuration d’accès de confiance : la vérifier avant déploiement.

### Après l’initialisation

- Faire connecter les collègues une première fois.
- Traiter leurs demandes dans **Équipe**.
- Prévoir un second admin pour éviter de dépendre d’une seule personne.
- Vérifier les rôles avant d’associer un compte à une fiche existante, notamment si cette fiche est admin.

Les fiches admins de démonstration ne sont pas, à elles seules, des comptes Discord connectés. Elles ne remplacent donc pas cette procédure d’initialisation.

---

## Ajouter les données de démonstration

Sur une base de démonstration vide, après les migrations et **avant la création du premier membre** :

```bash
npm run db:seed
```

Le script ajoute :

- Six membres, dont Léo et Karim en admins.
- Trois émissions : les épisodes 11, 12 et 13.
- Neuf tâches réparties, dont une sans émission.
- Cinq séquences pour le fil conducteur de l’épisode 12.
- Quatre documents, dont trois communs.
- Des disponibilités globales et horaires sur deux semaines.
- Les réglages Discord vides.

Les liens de démonstration pointent vers les pages d’accueil des services : les remplacer par de vrais documents d’équipe.

Le seed est facultatif et n’est pas exécuté automatiquement au démarrage. Si un membre existe déjà, il s’arrête sans ajouter de données. Il ne faut pas vider une base de travail pour pouvoir le relancer.

Une installation destinée à l’équipe peut démarrer sans seed : créer le premier admin puis ajouter les vraies émissions et ressources.

---

## Déployer en production

### Choisir un hébergement adapté

Chronos a besoin d’un environnement qui exécute le serveur Next.js et les routes API avec Node.js. Une simple publication HTML statique ne suffit pas pour OAuth, les sessions et Prisma.

Deux possibilités :

- Une plateforme qui prend en charge une application Next.js avec runtime Node.
- Un serveur administré par l’équipe, avec Node.js, un gestionnaire de processus et un reverse proxy HTTPS.

Le dépôt ne fournit pas actuellement de Dockerfile, de configuration Docker Compose ou de pipeline de déploiement automatique.

### Déployer depuis un dépôt GitHub privé sur Vercel

Le fichier `vercel.json` configure Next.js, `npm ci` et la commande `npm run build:vercel`. Cette commande régénère explicitement le client Prisma avant le build, y compris lorsque Vercel réutilise un cache de dépendances. Elle n’applique `prisma migrate deploy` que si `VERCEL_ENV` vaut `production`.

1. Créer le dépôt GitHub en **Private** et y pousser le code, `package-lock.json`, `vercel.json` et les migrations.
2. Vérifier que `.env`, `.env.local` et `.vercel/` ne sont pas suivis. Un fichier déjà suivi doit être retiré de l’index Git : l’ajouter au `.gitignore` ne suffit pas.
3. Dans Vercel, importer ce dépôt via l’intégration GitHub et autoriser l’accès au dépôt privé.
4. Choisir le preset **Next.js**, conserver le dossier racine du projet et les commandes de `vercel.json`. Aucun dossier de sortie personnalisé n’est nécessaire.
5. Dans les variables d’environnement **Production**, renseigner les valeurs ci-dessous.
6. Déployer, vérifier le domaine de production, puis enregistrer le callback exact dans Discord.
7. Si une variable est modifiée après le build, lancer un nouveau déploiement pour que le déploiement actif utilise la nouvelle configuration.

| Variable Vercel                            | Valeur attendue                                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                             | URI Supabase du **Transaction pooler**, généralement port 6543, avec `pgbouncer=true&connection_limit=1&schema=studio&sslmode=require`. |
| `DIRECT_URL`                               | URI du **Session pooler**, généralement port 5432, avec `schema=studio&sslmode=require`.                                                |
| `APP_URL`                                  | Origine HTTPS stable de production, par exemple `https://chronos.example.com` ou le domaine de production `.vercel.app`, sans chemin.   |
| `DISCORD_CLIENT_ID`                        | ID de l’application Discord de cette instance.                                                                                          |
| `DISCORD_CLIENT_SECRET`                    | Secret de cette application, réservé au serveur.                                                                                        |
| `DISCORD_BOT_TOKEN`                        | Optionnel : token du bot Discord pour activer l’envoi de messages privés.                                                               |
| `ADMIN_SETUP_TOKEN` ou `ADMIN_DISCORD_IDS` | Méthode d’initialisation choisie ; inutile de réinitialiser un admin déjà présent dans cette même base.                                 |
| `TZ`                                       | `Europe/Paris`.                                                                                                                         |

Copier les URI exactes depuis Supabase **Connect** ; adapter les paramètres à la capacité de la base et au nombre d’instances. Les variables publiques du client HTTP Supabase ne sont pas nécessaires à ce parcours Prisma.

Exemple de callback à déclarer dans Discord :

```text
https://chronos.example.com/api/auth/discord/callback
```

La commande `build:vercel` exécute `prisma generate`, puis `next build`. `prisma migrate deploy` n’est lancé que lorsque `VERCEL_ENV` vaut exactement `production` (`DIRECT_URL` doit donc être configurée sur Vercel pour la production). Les builds Preview et Development ne migrent pas : sur ce projet, `DATABASE_URL` et `DIRECT_URL` sont partagées avec la production, et un `migrate deploy` pendant une Preview modifierait la base de production avant la fusion. Pour appliquer les migrations à la main (hors build Vercel), utiliser `npm run db:deploy` contre la base voulue.

Pour les déploiements Preview, utiliser une base de test et une origine stable de préproduction avec son propre callback Discord, ou réserver les tests de connexion au déploiement de production. Une URL Preview aléatoire ne correspond pas automatiquement à `APP_URL` et ne devient pas une URI OAuth autorisée.

Un dépôt GitHub privé protège l’accès au code ; il ne rend pas automatiquement l’URL Vercel privée. Dans Chronos, la consultation des données reste protégée par Discord et l’approbation admin. Les protections d’accès supplémentaires au déploiement se règlent séparément dans Vercel.

Références : [builds Vercel](https://vercel.com/docs/builds), [variables d’environnement Vercel](https://vercel.com/docs/environment-variables), [Prisma avec Supabase](https://supabase.com/docs/guides/database/prisma).

### Configuration de production

Définir les variables côté hébergeur ou dans le fichier privé de configuration du serveur :

```dotenv
APP_URL="https://chronos.example.com"
TZ="Europe/Paris"
```

Ajouter les connexions PostgreSQL, les identifiants Discord et la méthode d’initialisation choisie. Enregistrer dans Discord l’URI HTTPS correspondante avant le premier essai.

Ne pas réutiliser le même projet Supabase pour les tests destructifs et l’équipe en production.

### Construire et démarrer

Sur le serveur ou dans les étapes de build de l’hébergeur :

```bash
npm ci
npm run db:generate
npm run db:validate
npm run db:deploy
npm run build
npm start
```

Les migrations doivent être exécutées de manière contrôlée sur la bonne base, une fois par déploiement, plutôt que par chaque instance lors de son démarrage.

Les dépendances de développement sont nécessaires pour générer Prisma et construire l’application : ne pas installer seulement les dépendances de production avant ces étapes. `npm start` démarre le build existant et ne le reconstruit pas.

### Exemple de service systemd sur un serveur Linux

Cet exemple suppose que :

- Le projet est installé dans `/srv/chronos` et le build a déjà réussi.
- Un utilisateur système `chronos` existe et peut lire le projet ainsi que son fichier de configuration.
- Node est disponible à `/usr/bin/node` ; adapter ce chemin à l’installation réelle.
- Le domaine HTTPS est servi par un reverse proxy vers `127.0.0.1:3000`.

Fichier `/etc/systemd/system/chronos.service` :

```ini
[Unit]
Description=Chronos By LMT Media
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=chronos
WorkingDirectory=/srv/chronos
Environment=NODE_ENV=production
Environment=TZ=Europe/Paris
ExecStart=/usr/bin/node /srv/chronos/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Ici, Next.js lit `.env.local` depuis le dossier de travail. Le fichier doit être lisible par l’utilisateur du service. Configurer séparément le reverse proxy, le domaine et les certificats HTTPS ; ce fichier systemd ne les crée pas.

Après installation du fichier de service :

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now chronos
sudo systemctl status chronos
```

Pour consulter les logs :

```bash
sudo journalctl -u chronos -n 100 --no-pager
sudo journalctl -u chronos -f
```

Ne pas publier intégralement des logs susceptibles de contenir des URL OAuth. Masquer les codes, cookies, tokens et identifiants sensibles avant de demander de l’aide.

### Vérifications avant ouverture à l’équipe

- [ ] L’adresse HTTPS répond et correspond à `APP_URL`.
- [ ] Le callback exact est enregistré chez Discord.
- [ ] Le premier admin a réellement effectué sa connexion.
- [ ] Le code d’initialisation est retiré après usage.
- [ ] Un nouvel utilisateur voit l’écran d’attente et ne peut pas lire le dashboard.
- [ ] L’admin peut approuver ce compte.
- [ ] Une disponibilité enregistrée reste présente après rafraîchissement.
- [ ] Le webhook a été testé dans le bon salon, s’il est utilisé.
- [ ] Une sauvegarde et une procédure de restauration sont prévues.
- [ ] Les secrets propres à l’installation n’ont pas été distribués avec le code.

---

## Sauvegarder et restaurer

### Quelles données sauvegarder ?

Les données actives sont dans PostgreSQL, dans le schéma `studio` : membres, comptes, émissions, tâches, disponibilités, séquences, documents, réglages et sessions.

Sauvegarder aussi, séparément et dans un emplacement protégé :

- Les variables et secrets nécessaires au serveur.
- La version du code déployée et les migrations correspondantes.
- Les fichiers des services externes si l’équipe veut les archiver ; leurs liens seuls sont dans Chronos.

Une éventuelle ancienne base `prisma/studio.db` correspond à la version SQLite historique. Copier ce fichier ne sauvegarde pas l’instance PostgreSQL actuelle.

### Sauvegardes Supabase

Vérifier les possibilités de sauvegarde et de restauration de l’offre utilisée dans le dashboard Supabase. Ne pas supposer qu’un projet gratuit dispose des mêmes sauvegardes automatiques qu’une offre payante. Supabase recommande des exports réguliers pour les projets gratuits dans sa [documentation des sauvegardes](https://supabase.com/docs/guides/platform/backups).

### Export manuel avec les outils PostgreSQL

L’exemple suivant demande un client PostgreSQL compatible avec la version du serveur. Utiliser la connexion directe ou le pooler de session, avec les valeurs du panneau Connect.

```bash
export PGHOST="VOTRE_HOTE_POOLER"
export PGPORT="5432"
export PGDATABASE="postgres"
export PGUSER="postgres.VOTRE_PROJET"
export PGSSLMODE="require"

pg_dump \
  --password \
  --schema=studio \
  --format=custom \
  --no-owner \
  --no-acl \
  --file=chronos-backup.dump
```

Le mot de passe est demandé dans le terminal. Pour automatiser les sauvegardes, utiliser un mécanisme protégé de gestion des identifiants, plutôt qu’un mot de passe en clair dans la commande ou l’historique du shell.

Les exports contiennent des données personnelles et des réglages sensibles, notamment le webhook : les protéger, les stocker hors du serveur et limiter leur accès.

### Vérifier une restauration

Restaurer d’abord dans une **base Supabase de test distincte**, sans données applicatives à conserver. Configurer les variables `PG*` vers cette cible, puis :

```bash
pg_restore \
  --password \
  --dbname=postgres \
  --no-owner \
  --no-acl \
  --exit-on-error \
  chronos-backup.dump
```

Ce guide ne fournit volontairement pas de commande qui écrase automatiquement une base de production existante. Une restauration sur une base déjà utilisée demande un plan spécifique pour les données et les migrations.

Après restauration, pointer une instance de test de Chronos vers cette base, vérifier `npm run db:status`, puis contrôler les émissions, les membres et les disponibilités. Conserver une trace de la date de sauvegarde et du résultat de cet essai.

---

## Mettre à jour une installation

1. Sauvegarder les données et relever la version actuellement déployée.
2. Lire les changements et les nouvelles variables éventuelles.
3. Récupérer la version voulue du code sans écraser `.env.local`.
4. Préparer les dépendances et le client Prisma.
5. Exécuter les contrôles et les migrations prévues.
6. Construire l’application et redémarrer le service.
7. Vérifier une connexion et une sauvegarde de disponibilité.

Commandes de préparation, à lancer depuis la version à déployer :

```bash
npm ci
npm run db:generate
npm run db:validate
npm run lint
npm run typecheck
npm test
npm run db:status
npm run db:deploy
npm run build
```

Pour l’exemple systemd précédent :

```bash
sudo systemctl restart chronos
sudo systemctl status chronos
```

Après une modification du schéma Prisma ou une régénération du client, **redémarrer complètement le processus Node**, y compris en développement. Le rechargement à chaud de Next ne suffit pas toujours à remplacer un module Prisma généré déjà chargé en mémoire.

Une migration de base n’est pas automatiquement annulée en remettant une ancienne version du code. Vérifier sa compatibilité avant tout retour en arrière ; une restauration se prépare et se teste sur une copie.

---

## Développement et tests

### Stack technique

| Partie                   | Technologie                           |
| ------------------------ | ------------------------------------- |
| Framework                | Next.js 16, App Router                |
| Interface                | React 19, TypeScript strict           |
| Styles                   | Tailwind CSS 4                        |
| Composants               | shadcn/ui, primitives Radix           |
| Base                     | PostgreSQL Supabase, Prisma 6         |
| Dates                    | date-fns et locale française          |
| Tri des séquences        | dnd-kit                               |
| Déplacement des horaires | Pointer Events avec pas de 15 minutes |
| Notifications            | Sonner                                |
| Icônes                   | Lucide                                |
| Tests navigateur         | Playwright / Chromium                 |

Le thème, les styles de base et l’animation audio sont dans `src/app/globals.css`. Les composants utilisent des utilitaires Tailwind. `components.json` décrit la configuration shadcn du projet.

### Commandes disponibles

| Commande               | Effet                                                         |
| ---------------------- | ------------------------------------------------------------- |
| `npm ci`               | Installe les dépendances à partir du lockfile.                |
| `npm run dev`          | Démarre Next en développement.                                |
| `npm run build:vercel` | Génère Prisma et construit Next.js. Migre la base seulement si `VERCEL_ENV=production`. |
| `npm run build`        | Crée le build de production.                                  |
| `npm start`            | Sert le build de production existant.                         |
| `npm run lint`         | Vérifie le code avec ESLint.                                  |
| `npm run typecheck`    | Vérifie les types TypeScript sans compilation de sortie.      |
| `npm test`             | Exécute les tests unitaires.                                  |
| `npm run db:generate`  | Génère le client Prisma.                                      |
| `npm run db:validate`  | Vérifie le schéma Prisma et sa configuration.                 |
| `npm run db:status`    | Compare l’état des migrations avec la base ciblée.            |
| `npm run db:deploy`    | Applique les migrations versionnées non encore appliquées.    |
| `npm run db:seed`      | Ajoute les données de démonstration si aucun membre n’existe. |
| `npm run test:api`     | Exécute les contrôles API avec les fixtures QA.               |
| `npm run test:ui`      | Exécute les contrôles navigateur avec les fixtures QA.        |

### Tests unitaires

```bash
npm run lint
npm run typecheck
npm test
```

Les tests unitaires couvrent les bornes et le déplacement des horaires, le redimensionnement, les créneaux communs, les règles des tâches, les rappels, la génération des jetons, le contrôle d’origine et le remplacement d’un ancien client Prisma en cache.

### Tests API et navigateur

**Utiliser une base de test distincte.** Ces scripts créent des comptes, des sessions et des données temporaires. Leur admin QA compte comme un admin existant ; ne pas les lancer pendant l’initialisation du premier admin d’une vraie équipe.

Configurer le terminal et les variables vers cette base de test, appliquer les migrations, puis construire le projet.

Premier terminal :

```bash
node scripts/with-env.mjs node scripts/qa-fixtures.mjs
APP_URL=http://localhost:3017 npm start -- --port 3017
```

Second terminal :

```bash
STUDIO_TEST_URL=http://localhost:3017 npm run test:api
npx playwright install chromium
STUDIO_TEST_URL=http://localhost:3017 npm run test:ui
```

Dans ce parcours, lancer `test:api` avant `test:ui` : les scripts utilisent le même jeu de fixtures et ses changements d’état. Le compte membre est déconnecté pendant le test API ; pour rejouer tout le parcours, repartir d’un nouveau jeu de fixtures après nettoyage.

Toujours nettoyer, y compris après un test en échec :

```bash
node scripts/with-env.mjs node scripts/qa-fixtures.mjs cleanup
```

Puis arrêter le serveur de test. Les fixtures de session sont enregistrées dans `/tmp/le-studio-auth-qa.json` avec des permissions `0600`. Éviter deux exécutions simultanées : elles utilisent ce même chemin temporaire.

Les captures sont enregistrées dans :

```text
/tmp/studio-planning-desktop.png
/tmp/studio-planning-mobile.png
```

Les tests d’intégration utilisent les routes et la base, sans publier de message Discord. Les sessions QA sont créées par les scripts : le consentement OAuth réel doit aussi être vérifié manuellement avec l’application Discord de l’équipe.

### Outils de diagnostic supplémentaires

| Commande                                                   | Portée                                                                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/with-env.mjs node scripts/inspect-db.mjs`    | Lit les tables applicatives, leur état RLS et le nombre de comptes QA.                                                    |
| `node scripts/with-env.mjs node scripts/check-session.mjs` | Crée une session temporaire, la vérifie contre le serveur local, contrôle la déconnexion puis supprime le compte de test. |

Le second outil modifie temporairement la base ; il ne s’agit pas d’un simple contrôle en lecture seule. Sa cible par défaut est `http://localhost:3000`, modifiable avec `STUDIO_TEST_URL`.

### Ajouter ou modifier une fonctionnalité

- Lire les consignes du dépôt dans `AGENTS.md`.
- Partir du schéma `prisma/schema.prisma` et du comportement réel de l’API.
- Ajouter les contrôles d’accès côté serveur, pas seulement des boutons conditionnels.
- Prévoir les états de chargement, les erreurs et les notifications utilisateur.
- Vérifier les formulaires sur mobile et au clavier.
- Ajouter des tests sur les nouvelles règles métier.
- Mettre à jour ce README et `.env.example` si la configuration évolue.

Le fichier `prompt-ia-dashboard-podcast.md` contient les spécifications et prompts historiques du projet. Le code actuel prévaut, notamment pour PostgreSQL, les sessions Discord et les disponibilités horaires.

---

## Architecture et API

### Organisation du dépôt

```text
src/
  app/
    layout.tsx                    Métadonnées, police et notifications
    page.tsx                      Session, chargement et navigation
    globals.css                   Thème Tailwind et styles de base
    api/
      auth/                       OAuth Discord, session et premier admin
      access/                     Demandes, approbations et connexions
      bootstrap/                  État global du dashboard
      availability/               Disponibilités par grandes tranches
      time-windows/               Disponibilités à heures précises
      members/                    Équipe et rôles
      emissions/                  Épisodes
      tasks/                      Tâches
      sequences/                  Fil conducteur et réordre
      docs/                       Ressources
      settings/                   Configuration Discord
      discord/send/               Envoi du webhook
  components/
    dashboard/                    Écrans et interactions métier
    ui/                           Composants shadcn et primitives réutilisables
  lib/                            Accès DB, sessions, validation et calculs
prisma/
  schema.prisma                   Modèle PostgreSQL
  migrations/                     Migrations SQL versionnées
scripts/                          Seed, environnement et diagnostics/tests
tests/                           Tests unitaires
.env.example                      Configuration sans secrets
components.json                   Configuration shadcn/ui
```

### Modèles de données

| Modèle         | Rôle                                                            |
| -------------- | --------------------------------------------------------------- |
| `Member`       | Fiche d’équipe, rôle, activité et lien Discord.                 |
| `User`         | Compte Discord, état de validation et lien vers un membre.      |
| `Session`      | Empreinte du jeton de session, expiration et dernière activité. |
| `LoginEvent`   | Événement de connexion ou de validation.                        |
| `Emission`     | Épisode, date, statut et validation du fil conducteur.          |
| `Task`         | Travail à réaliser, échéance, statut et assignation.            |
| `Sequence`     | Élément ordonné du fil conducteur.                              |
| `Doc`          | Lien global ou rattaché à une émission.                         |
| `Availability` | Déclaration matin / après-midi / soir.                          |
| `TimeWindow`   | Plage de minutes dans une journée.                              |
| `Setting`      | Réglages clé/valeur, dont le webhook.                           |

### Routes principales

Les routes métier demandent une session approuvée avec un membre actif. Les routes de gestion des accès et des réglages demandent aussi le rôle admin.

| Route                                           | Méthodes principales      | Usage                                                        |
| ----------------------------------------------- | ------------------------- | ------------------------------------------------------------ |
| `/api/auth/discord`                             | GET                       | Démarrer la connexion Discord.                               |
| `/api/auth/discord/callback`                    | GET                       | Vérifier le retour OAuth et créer une session.               |
| `/api/auth/me`                                  | GET                       | Lire l’état de sa propre session, y compris en attente.      |
| `/api/auth/logout`                              | POST                      | Supprimer sa session.                                        |
| `/api/auth/setup-admin`                         | POST                      | Activer le premier admin avec son code privé.                |
| `/api/access`                                   | GET                       | Demandes en attente, sessions et événements pour les admins. |
| `/api/access/[id]`                              | PATCH                     | Approuver ou refuser une demande.                            |
| `/api/bootstrap`                                | GET                       | Charger l’état global du dashboard.                          |
| `/api/members` et `/api/members/[id]`           | GET, POST / PATCH, DELETE | Consulter l’équipe. Un membre modifie sa fiche (nom, couleur, ID Discord). Un admin crée, modifie (y compris le rôle) et supprime. |
| `/api/emissions` et `/api/emissions/[id]`       | GET, POST / PATCH, DELETE | Préparer les émissions.                                      |
| `/api/tasks` et `/api/tasks/[id]`               | GET, POST / PATCH, DELETE | Gérer les tâches.                                            |
| `/api/availability`                             | POST, DELETE              | Modifier ses déclarations par tranche.                       |
| `/api/time-windows` et `/api/time-windows/[id]` | POST / PATCH, DELETE      | Gérer ses plages horaires.                                   |
| `/api/sequences` et `/api/sequences/[id]`       | POST / PATCH, DELETE      | Gérer les séquences.                                         |
| `/api/sequences/reorder`                        | POST                      | Enregistrer l’ordre dans une transaction.                    |
| `/api/docs` et `/api/docs/[id]`                 | GET, POST / PATCH, DELETE | Gérer les liens.                                             |
| `/api/settings`                                 | GET, POST                 | Lire et modifier les réglages, en admin.                     |
| `/api/discord/send`                             | POST                      | Publier un message dans le salon. Réservé aux admins, 1 900 caractères maximum. |

Les mutations vérifient l’en-tête `Origin` contre `APP_URL`. Un script externe ne peut pas s’authentifier en choisissant un simple `x-member-id` : l’identité provient de la session serveur. Les outils d’intégration doivent donc respecter les mêmes contraintes de session et d’origine.

---

## Sécurité et données conservées

### Mécanismes en place

- Vérification du paramètre OAuth `state`.
- Authentification Discord suivie d’une validation locale des accès.
- Jetons de session opaques et aléatoires ; seule leur empreinte SHA-256 est stockée.
- Cookie de session HttpOnly et SameSite=Lax ; Secure lorsque `APP_URL` utilise HTTPS.
- Expiration des sessions après sept jours.
- Contrôles d’origine sur les mutations.
- Contrôles d’accès et d’activité du membre côté API.
- Configuration et lecture du webhook réservées aux admins.
- Tables applicatives avec RLS et accès public au schéma retiré.
- Protection transactionnelle des actions sensibles, notamment le dernier admin.

Ces contrôles ne remplacent pas la configuration de l’hébergement : HTTPS, protection des secrets, mises à jour, sauvegardes et limitation des requêtes doivent aussi être gérés au niveau de l’infrastructure. Il n’existe pas actuellement de limiteur de débit applicatif dédié.

### Informations enregistrées

Chronos conserve notamment :

- L’ID Discord, le nom et la référence d’avatar retournés lors de la connexion.
- L’état du compte, son rattachement à un membre et les informations de validation.
- Les sessions, leurs dates et leur activité.
- Les événements de connexion/validation ; certains incluent le User-Agent du navigateur.
- Les données de préparation saisies par l’équipe.
- L’URL du webhook dans les réglages PostgreSQL.

Les tokens OAuth d’accès Discord ne sont pas conservés en base. Le webhook, en revanche, est un réglage sensible enregistré dans la base : protéger aussi les exports PostgreSQL.

L’interface affiche les 100 derniers événements de connexion ; cela ne signifie pas que les événements précédents sont effacés. Il n’existe pas de politique de purge automatique des journaux dans cette version. Les sessions expirées peuvent également rester en base jusqu’à leur nettoyage lors d’une connexion du compte concerné.

### Secrets et partage du projet

- Distribuer `.env.example`, jamais `.env.local`.
- Utiliser des identifiants différents pour les installations indépendantes.
- Renouveler un secret s’il a été publié ou transmis dans un espace non prévu pour cela.
- Ne pas inclure de cookies, codes OAuth ou tokens dans les tickets de support.
- Vérifier les fichiers suivis avant de publier le dépôt ; ignorer un fichier ne retire pas une ancienne copie déjà enregistrée dans l’historique Git.

### Dépendances

Contrôler l’état réel des dépendances avec `npm audit`. Prisma 6.19.3, dernière version 6, charge encore `deepmerge-ts` 7.1.5 et `effect` 3.21.0 à travers `@prisma/config` (outillage CLI, pas le client utilisé par l’application). Ces versions sont visées par [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) et [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). `package.json` les remplace uniquement sous `@prisma/config` par les versions corrigées `deepmerge-ts` 8.0.2 et `effect` 3.22.1. Prisma 7.10.1 met à jour `deepmerge-ts` mais conserve `effect` 3.20.0, donc l’alerte `effect` reste ; cette montée majeure n’est pas nécessaire pour fermer les deux avis.

Ne pas appliquer `npm audit fix --force` sans revue : il peut imposer une nouvelle version majeure de Prisma et demander une migration du code ou de la configuration.

---

## Dépannage

### « Configuration en cours » ou bouton Discord indisponible

Vérifier que le processus dispose de :

- `DATABASE_URL` commençant par `postgresql://` ou `postgres://`.
- `DISCORD_CLIENT_ID`.
- `DISCORD_CLIENT_SECRET`.

Vérifier aussi `DIRECT_URL` pour les commandes Prisma et la présence des migrations. Cet indicateur de configuration n’effectue pas à lui seul un test de connectivité PostgreSQL.

Redémarrer le serveur après modification de `.env.local`.

### Discord refuse le `redirect_uri`

Comparer l’URI de Discord avec :

```text
APP_URL + /api/auth/discord/callback
```

Points fréquents : mauvais port, `localhost` remplacé par `127.0.0.1`, domaine de prévisualisation différent, HTTP au lieu de HTTPS ou slash final supplémentaire.

### « La demande de connexion a expiré »

Revenir à la page d’accueil et cliquer de nouveau sur **Continuer avec Discord**. Ne pas rejouer manuellement une ancienne URL de callback.

Vérifier que le navigateur accepte les cookies du site, que les onglets utilisent la même origine et que l’application ne change pas de domaine pendant la connexion. Le cookie de vérification OAuth expire après dix minutes.

### Discord n’a pas pu confirmer la connexion

Vérifier le Client ID et le Client Secret de la même application Discord. Si le secret a été régénéré dans le portail, remplacer aussi sa valeur côté serveur, puis redémarrer.

Si le message indique que le serveur ne peut pas terminer l’échange avec Discord, vérifier l’accès HTTPS sortant vers Discord, le DNS et les éventuelles erreurs réseau dans les logs.

### Discord confirme l’identité, mais l’enregistrement de session échoue

L’échange OAuth a abouti, mais la partie base/session n’a pas terminé. Dans l’ordre :

1. Vérifier `DATABASE_URL` et `DIRECT_URL`.
2. Vérifier que le projet Supabase est disponible et accepte les connexions.
3. Exécuter `npm run db:status` et appliquer les migrations manquantes.
4. Régénérer le client Prisma.
5. Arrêter entièrement le serveur Node, puis le relancer.
6. Refaire une nouvelle connexion Discord.

```bash
npm run db:generate
npm run db:status
npm run db:deploy
```

En développement, arrêter `npm run dev` avec **Ctrl+C**, puis le relancer. En production, reconstruire si nécessaire et redémarrer le service.

Un ancien processus peut conserver un module Prisma généré qui ne connaît pas encore les modèles `User` ou `Session`, même après un rechargement à chaud. Le correctif de cache d’instance ne dispense pas du redémarrage après changement du module généré.

Les logs `[Discord OAuth]` indiquent l’étape (`token`, `profile` ou `database`) et des codes techniques limités. Ils n’incluent volontairement pas le code OAuth ni les tokens.

### Supabase refuse les connexions : « MaxClients » ou limite du pool atteinte

Un déploiement Vercel peut ouvrir plusieurs instances. Si `DATABASE_URL` utilise le pooler de session (5432), chaque instance peut conserver des connexions et atteindre la limite de ce pool.

Dans **Vercel → Settings → Environment Variables**, utiliser pour `DATABASE_URL` l’URI du **Transaction pooler** (6543), avec `pgbouncer=true&connection_limit=1&schema=studio&sslmode=require`. Garder `DIRECT_URL` sur le Session pooler (5432), puis redéployer les environnements concernés. La correction d’un `.env.local` sur son ordinateur ne modifie pas les variables déjà enregistrées sur Vercel.

Chronos renvoie désormais une réponse 503 explicite pour les pertes de connexion connues et la saturation. Une lecture peut être retentée une seule fois ; aucune écriture n’est rejouée automatiquement. Le cookie de session n’est pas supprimé lors d’une panne de base. L’écran d’indisponibilité permet de réessayer et de revérifier les droits à la reprise.

### Prisma ne se connecte pas à Supabase

Vérifier :

- Le mot de passe PostgreSQL et son encodage dans l’URI.
- Le nom d’utilisateur complet du pooler et la région du projet.
- Le type de pooler et le port.
- L’accès réseau du serveur aux ports PostgreSQL nécessaires.
- La présence de `schema=studio` et des paramètres TLS prévus.
- Une éventuelle variable `DATABASE_URL` déjà injectée par le shell ou l’hébergeur, qui prendrait le dessus sur le fichier local.

La commande `node scripts/with-env.mjs node scripts/inspect-db.mjs` peut aider une fois les tables créées. Elle ne remplace pas les logs d’erreur du serveur pour les autres étapes du parcours OAuth.

### L’accès reste en attente

Un admin doit traiter la demande dans **Équipe**. Créer une fiche membre avec le même nom ne suffit pas : la validation doit aussi lier le compte Discord à la bonne fiche.

Après validation, utiliser **Vérifier mon accès**. Si le membre est inactif ou si la fiche liée a été supprimée, l’accès reste bloqué.

### Le code du premier admin ne fonctionne pas

Vérifier que :

- `ADMIN_SETUP_TOKEN` est défini dans le processus serveur actuel.
- Le code saisi correspond exactement à cette valeur et contient au moins 32 caractères.
- Le compte a effectué sa connexion Discord et est encore en attente.
- Aucun compte approuvé n’est déjà lié à un admin actif.
- Des fixtures QA n’ont pas laissé un admin temporaire en base.

Ne pas retirer des comptes ou des rôles au hasard pour contourner ce contrôle. Sur une instance déjà initialisée, demander l’accès à un admin existant.

### « Origine de la requête refusée »

L’adresse réellement utilisée dans le navigateur ne correspond pas à `APP_URL`. Vérifier domaine, protocole et port, ainsi que la configuration du reverse proxy.

Utiliser une origine canonique pour le site. Si le domaine change, mettre à jour `APP_URL`, le redirect Discord et la configuration d’hébergement.

### Les changements d’horaires sont refusés

Vérifier que le créneau appartient à la personne connectée, que les heures sont alignées sur 15 minutes, que la fin suit le début et qu’aucune autre plage de cette personne ne chevauche l’intervalle.

Une indisponibilité existante compte aussi comme une plage : la modifier ou la déplacer plutôt que de créer un second bloc superposé.

### Discord reçoit un message incomplet ou ne notifie pas quelqu’un

Vérifier le compteur de 1 900 caractères, l’ID Discord du membre et ses préférences de notification. Un simple `@Nom` peut rester du texte sans mention réelle.

Vérifier aussi que le texte de l’aperçu a été régénéré après changement de source.

### Le webhook renvoie une erreur

Vérifier l’URL enregistrée, l’existence du webhook et le salon cible. En cas de suppression ou de régénération du webhook dans Discord, mettre à jour sa valeur dans Chronos.

L’API affiche le statut de l’erreur Discord avec un extrait de réponse. Ne pas publier l’URL du webhook pour demander de l’aide.

### L’application est accessible, mais un nouveau build n’apparaît pas

`npm start` sert le build déjà présent. Reconstruire avec `npm run build` puis redémarrer le bon processus. Vérifier qu’il n’existe pas un autre serveur Next sur un port voisin et que le navigateur utilise bien le domaine attendu.

---

## Limites actuelles

| Sujet                                                 | État actuel                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| Plusieurs équipes indépendantes dans un même espace   | Non pris en charge ; une équipe par instance.                                  |
| Connexion                                             | Discord direct ; pas de login Logto ni Supabase Auth dans ce parcours.         |
| Bot Discord et messages privés                        | Non implémentés.                                                               |
| Envoi automatique ou programmé des rappels            | Non implémenté.                                                                |
| Synchronisation entre les deux vues de disponibilités | Non implémentée ; données distinctes.                                          |
| Vue mensuelle des disponibilités                      | Non implémentée.                                                               |
| Gestion de fuseaux horaires par utilisateur           | Non implémentée.                                                               |
| Historique versionné du fil conducteur                | Non implémenté.                                                                |
| Statistiques mensuelles et archives dédiées           | Non implémentées ; les émissions publiées restent accessibles via leur statut. |
| Upload et stockage de fichiers                        | Non implémentés ; documents sous forme de liens.                               |
| Réexamen d’un compte refusé dans l’interface          | Non implémenté.                                                                |
| Purge automatique des événements de connexion         | Non implémentée.                                                               |
| Sauvegarde et restauration depuis l’interface         | Non implémentées ; à gérer avec PostgreSQL/Supabase.                           |

---

## Licence

Chronos By LMT Media par Zeimacode est créé et détenu par Zeimacode, pour l'association LMT Media. Le Logiciel est distribué sous la **Licence Source Disponible Chronos 1.0** (voir [LICENSE](LICENSE)). Ce n'est pas une licence open source.

- **Autorisé** : consulter, installer et utiliser le Logiciel non modifié, y compris pour un usage interne, commercial ou non commercial.
- **Interdit sans accord écrit préalable du Titulaire** : modifier, forker, créer une œuvre dérivée, redistribuer, revendre ou proposer le Logiciel en service hébergé.
- **Crédit obligatoire** : conserver et afficher « Chronos By LMT Media par Zeimacode » dans le README et dans l'interface de l'application.
- **Marque exclue** : les logos et éléments d'identité de LMT Media ne sont pas couverts par la licence.
- **Toute contribution** (y compris une proposition de modification) nécessite un accord écrit préalable.

Pour demander une autorisation de modification, de fork ou de distribution, contacter le Titulaire par écrit avant toute mise en œuvre, aux coordonnées publiées dans le dépôt officiel du projet.

---

## Contribuer et signaler un problème

Toute modification ou tout fork est soumis à l'accord écrit préalable du Titulaire (voir la [Licence](#licence)).

Pour proposer une modification :

1. Contacter le Titulaire et obtenir un accord écrit avant toute modification ou tout fork.
2. Décrire le besoin et le comportement attendu.
3. Travailler sur une branche ou une copie dédiée.
4. Utiliser une base de développement/test séparée.
5. Exécuter les contrôles adaptés au changement.
6. Documenter les migrations et les nouvelles variables.
7. Fournir les étapes pour vérifier le résultat.

Pour un signalement, indiquer :

- La version ou le commit du code utilisé.
- Le navigateur et le type d’appareil.
- L’onglet concerné et les étapes de reproduction.
- Le message affiché et l’heure approximative.
- Les erreurs serveur pertinentes, après masquage des informations sensibles.

La configuration privée d’une installation ne doit pas être jointe à un ticket. Les conditions de réutilisation et de diffusion sont fixées par la [Licence](#licence) ; toute modification ou tout fork nécessite l’accord écrit préalable du Titulaire.

## Documentation officielle

- [Next.js — Déploiement](https://nextjs.org/docs/app/getting-started/deploying)
- [Next.js — Auto-hébergement](https://nextjs.org/docs/app/guides/self-hosting)
- [Supabase — Connexion avec Prisma](https://supabase.com/docs/guides/database/prisma)
- [Supabase — Sauvegardes](https://supabase.com/docs/guides/platform/backups)
- [Discord — OAuth2](https://discord.com/developers/docs/topics/oauth2)
- [Discord Developer Portal](https://discord.com/developers/applications)

---

<div align="center">

**Chronos By LMT Media par Zeimacode**

Le collectif, au même endroit.

</div>
