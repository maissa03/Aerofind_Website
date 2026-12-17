# AeroFind — Plateforme Intelligente de Gestion des Objets Perdus & Trouvés

![Node.js](https://img.shields.io/badge/Node.js-20.19%2B_ESM-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.3.0-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9.11-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Security](https://img.shields.io/badge/Auth-JWT_%2B_MFA_%2B_RBAC-143454?style=flat-square)
![Architecture](https://img.shields.io/badge/Architecture-Layered_%26_Modular-12484B?style=flat-square)

**Retrouver un objet perdu en aéroport et le remettre à son propriétaire légitime.** AeroFind rapproche automatiquement les déclarations des voyageurs des objets enregistrés par les agents au sol grâce à une architecture backend sécurisée, une recherche multimodale et un moteur de rapprochement explicable.

```mermaid
flowchart LR
    A["Voyageur · Sac noir perdu"] --> C["AeroFind · Comparer les indices"]
    B["Agent · Sac noir retrouvé"] --> C
    C --> D{"Propriété vérifiée ?"}
    D -->|Oui| E["Restituer le sac"]
    D -->|À confirmer| F["Demander un détail distinctif"]
    classDef input fill:#143454,stroke:#669BD0,color:#FFFFFF
    classDef match fill:#12484B,stroke:#56BDB3,color:#FFFFFF
    classDef review fill:#49371B,stroke:#DEB563,color:#FFFFFF
    class A,B input
    class C,E match
    class D,F review
```

[1. Démarrage & Installation](#1-démarrage--installation) · [2. Contexte & Problématique](#2-contexte--problématique-métier) · [3. Architecture du Système](#3-architecture-du-système) · [4. Justification des Choix](#4-justification-des-choix-techniques--architecturaux) · [5. Répartition des 4 Binômes](#5-répartition-détaillée-du-projet-4-binômes)

---

## 1. Démarrage & Installation

### 1.1 Prérequis

- **Node.js** : version `20.19` ou supérieure (support natif des ES Modules)
- **npm** : gestionnaire de paquets associé
- **MongoDB** : instance locale (v6+) ou cluster MongoDB Atlas accessible

### 1.2 Installation et configuration

1. **Installer les dépendances** depuis la racine du projet contenant `package.json` :

   ```bash
   npm i
   ```

2. **Démarrer le serveur** :

   ```bash
   # Mode développement (rechargement automatique)
   npm run dev

   # Mode production
   npm start
   ```

---

## 2. Contexte & Problématique Métier

### 2.1 Le domaine aéroportuaire

Dans un aéroport international (ex. **Tunis-Carthage `TUN`**, **Paris-Charles-de-Gaulle `CDG`**), un voyageur transite par une succession de zones opérationnelles distinctes : l'enregistrement (`CHECKIN`), le contrôle de sûreté (`SECURITY`), les zones commerciales (`SHOP`), les portes d'embarquement (`GATE`) et la livraison des bagages (`BAGGAGE_CLAIM`). La perte d'un effet personnel (passeport, smartphone, ordinateur portable, bagage cabine) mobilise simultanément les passagers, les agents d'accueil au sol et les superviseurs.

### 2.2 Les cinq défis opérationnels résolus par AeroFind

| Défi terrain                                | Impact opérationnel sans solution                                                                                                                      | Réponse apportée par AeroFind                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hétérogénéité des objets**                | Un smartphone, un passeport et une valise rigide n'ont pas les mêmes attributs descriptifs, rendant les schémas rigides inadaptés.                     | Modélisation orientée documents extensible associée à des caractéristiques dynamiques (`colors`, `distinctiveFeatures`, `signals`).             |
| **Descriptions imprécises sous le stress**  | Un passager pressé ou stressé décrit son objet en une phrase libre, par message vocal ou via une photo similaire plutôt que par des filtres complexes. | Moteur de recherche multimodal unifiant critères structurés, langage naturel (NLP), voix et empreintes visuelles.                               |
| **Risque de fausses réclamations (fraude)** | Afficher publiquement les détails distinctifs d'un objet trouvé permet à des tiers malveillants de le revendiquer frauduleusement.                     | Sérialisation différenciée selon le rôle (`formatPublicView` vs `formatAgentView`) et processus de vérification de propriété avant restitution. |
| **Cloisonnement géographique**              | Absence de lien entre le parcours du passager dans le terminal et les zones où les agents collectent réellement les objets.                            | Référentiel géospatial `2dsphere` par terminal/zone et prédiction probabiliste basée sur l'itinéraire et l'historique glissant sur 90 jours.    |
| **Exigence de traçabilité & conformité**    | Difficulté à suivre l'état physique d'un objet (consigne, dossier, livraison) et à auditer les actions sensibles.                                      | Cycle de vie complet avec consignes (`StorageLocation`), dossiers (`Case`), livraisons (`Delivery`) et journal d'audit immuable (`AuditLog`).   |

---

## 3. Architecture du Système

### 3.1 Architecture en couches (_Layered Architecture_)

AeroFind applique une séparation stricte des responsabilités (_Separation of Concerns_). Chaque requête traverse une chaîne déterministe de contrôle avant d'atteindre la couche métier et la persistance :

```text
Requête Client
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. Couche Sécurité Globale (src/app.js)                                 │
│    En-têtes HTTP sécurisés (Helmet), politique CORS, limite JSON 100 Ko │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. Couche Routage Modulaire (src/routes/*.js)                           │
│    Découpage fonctionnel par domaine métier                             │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. Couche Middlewares & Contrôle d'Accès (src/middlewares/*.js)         │
│    • Limitation de débit ciblée (auth, MFA, public, médias, exports)    │
│    • Authentification JWT, RBAC (traveler / staff / admin), Premium     │
│    • Contrôle de propriété sur les ressources                           │
│    • Validation Joi stricte & blocage d'injections NoSQL                │
│    • Traitement des médias en mémoire vive (RAM uniquement, 5 Mo max)   │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 4. Couche Contrôleurs (src/controllers/*.js)                            │
│    Orchestration légère : extraction des entrées validées, appel service │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 5. Couche Services Métier (src/services/*.js)                           │
│    Logique pure : NLP, empreintes visuelles, scoring, prédiction, KPI   │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 6. Couche Persistance (src/models/*.js — Mongoose / MongoDB)            │
│    Modèles de données, contraintes d'intégrité, index ESR & 2dsphere    │
└─────────────────────────────────────────────────────────────────────────┘
       │
       ▼ (en cas d'erreur)
┌─────────────────────────────────────────────────────────────────────────┐
│ Gestionnaire Centralisé (errorHandler.js + shared/error-codes.json)     │
│ Réponses d'erreur normalisées sans fuite d'informations internes        │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Organisation du code source (`src/`)

| Répertoire / Module                | Responsabilité architecturale                                                                                                                                                                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app.js` & `src/server.js`     | Configuration du serveur Express 5, politiques de sécurité globales, montage des modules, gestion centralisée des erreurs et connexion à MongoDB.                                                                                             |
| `src/routes/` & `src/controllers/` | Points d'entrée modulaires et contrôleurs sans logique métier lourde, garantissant la testabilité et la lisibilité du code.                                                                                                                   |
| `src/middlewares/`                 | Gardiens transversaux : authentification, contrôle d'accès par rôle et par abonnement Premium, validation des entrées, upload mémoire et journalisation d'audit.                                                                              |
| `src/validators/`                  | Règles de validation déclaratives (Joi) rejetant tout champ non attendu et protégeant contre les injections NoSQL.                                                                                                                            |
| `src/services/search/`             | Moteur de recherche multimodale : filtrage avancé, analyseur en langage naturel, empreintes visuelles, transcription vocale, recherche géospatiale et sérialisation par rôle.                                                                 |
| `src/services/matching/`           | Intelligence décisionnelle : calcul du score de rapprochement multi-signaux, cycle de vie des correspondances, vérification de propriété, prédiction de zones et questionnaire guidé.                                                         |
| `src/services/analyticsService.js` | Pipelines d'agrégation analytique pour le suivi des taux de restitution, des délais et de la performance du matching.                                                                                                                         |
| `src/models/`                      | Entités du domaine : `User`, `Declaration`, `FoundObject`, `Airport`, `Zone`, `Match`, `LocationPrediction`, `PremiumConversation`, `ImageFingerprint`, `Claim`, `Case`, `Delivery`, `StorageLocation`, `Report`, `Notification`, `AuditLog`. |
| `shared/error-codes.json`          | Référentiel unique des codes d'erreur métier standardisés (`UPPER_SNAKE_CASE`) et de leurs statuts HTTP associés.                                                                                                                             |

---

## 4. Justification des Choix Techniques & Architecturaux

### 4.1 Synthèse des décisions d'ingénierie

| Axe technique                   | Choix retenu                                                   | Justification métier & technique                                                                                                                                                                                                                                                                                |
| ------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Runtime & Framework**         | **Node.js (ESM natif) + Express `5.3.0`**                      | Architecture événementielle non-bloquante idéale pour les opérations d'entrées/sorties (base de données, envoi d'e-mails, transcription audio). Express 5 propage nativement les erreurs asynchrones vers le gestionnaire centralisé sans code répétitif.                                                       |
| **Base de données**             | **MongoDB + Mongoose `9.11.4`**                                | Modèle orienté documents parfaitement adapté aux objets perdus hétérogènes aux attributs dynamiques, tout en offrant nativement les requêtes géospatiales (`2dsphere`), la recherche plein texte (`$text`) et les pipelines d'agrégation analytique.                                                            |
| **Sécurité & Contrôle d'accès** | **JWT + Refresh Token + MFA + RBAC + Premium**                 | Défense en profondeur : jetons d'accès à durée courte (15 min), rotation des jetons de rafraîchissement, authentification à deux facteurs obligatoire, séparation des rôles (`traveler`, `staff`, `admin`), vérification de propriété sur chaque ressource et contrôle d'abonnement (`requirePremium`).         |
| **Protection Anti-Fraude**      | **Sérialisation différenciée (`visibility.js`)**               | Empêche les fausses réclamations : la vue publique (`formatPublicView`) tronque la description à **120 caractères** et masque les signes distinctifs (`distinctiveFeatures`), l'identité du déclarant et l'emplacement de consigne, réservés aux agents assermentés (`formatAgentView`).                        |
| **Validation & Intégrité**      | **Joi `18.3.2` + `checkNoSqlInjection`**                       | Rejet strict de tout champ inconnu (`allowUnknown: false`), stockage des données assainies dans `req.validated` (respectant l'immutabilité de `req.query` sous Express 5) et blocage récursif des opérateurs MongoDB (`$` et `.`).                                                                              |
| **Performance & Scalabilité**   | **Index ESR, `$text`, `2dsphere` & Pagination hybride**        | Évite les parcours complets de collection (`COLLSCAN`) grâce aux index composés, aux empreintes visuelles pré-calculées (`ImageFingerprint`), au bornage strict des tailles de page (1 à 50), au comptage plafonné (`totalCapped` à 10 000) et à la pagination par curseur (`nextCursor`) en complexité $O(1)$. |
| **IA Hybride & Résilience**     | **NLP déterministe, Groq Whisper + repli, Scoring explicable** | Principe de _Graceful Degradation_ : le système reste 100 % opérationnel même en l'absence de clé API externe ou en cas de latence réseau, grâce à des mécanismes de repli déterministes.                                                                                                                       |
| **Médias & Conformité RGPD**    | **Multer `memoryStorage` + Validation _Magic Bytes_**          | Les fichiers audio et image (5 Mo max) sont traités exclusivement en mémoire vive (zéro stockage résiduel sur disque) après vérification de leur signature binaire réelle (`JPEG`, `PNG`, `WEBP`, `WAV`, `MP3`, `OGG`, `FLAC`, `M4A`).                                                                          |

### 4.2 Focus sur le moteur de rapprochement explicable

Afin d'éviter l'effet « boîte noire » et de permettre aux agents aéroportuaires de comprendre immédiatement pourquoi deux déclarations sont rapprochées, AeroFind calcule un **score pondéré déterministe** borné sur $[0, 1]$, accompagné de la liste explicite des critères concordants (`matchedFeatures`) :

$$\text{Score} = 0.35 \times \text{Catégorie} + 0.15 \times \text{Couleur} + 0.15 \times \text{Marque} + 0.15 \times \text{Lieu} + 0.10 \times \text{Date} + 0.10 \times \text{Texte}$$

<details>
<summary><strong>Exemple concret · Pourquoi deux sacs obtiennent-ils un score de 50/100 ?</strong></summary>

La catégorie représente **35 points** et la couleur **15 points**. Si les seules caractéristiques communes entre la déclaration de perte et l'objet trouvé sont « sac » et « noir », le score atteint **50/100** (niveau de confiance `MEDIUM`). La marque et la zone aéroportuaire peuvent apporter **15 points** chacun, tandis que la proximité temporelle et la similarité textuelle apportent **10 points** chacun.

</details>

### 4.3 Gestion des situations limites (_Edge Cases_)

L'architecture anticipe nativement les scénarios critiques rencontrés en production :

- **Suppression de compte (RGPD)** : anonymisation et désactivation du profil avec révocation immédiate des jetons actifs, tout en préservant l'intégrité historique des dossiers et journaux d'audit.
- **Suppression d'une déclaration liée à une correspondance** : suppression logique (_soft delete_ via `deletedAt`) retirant immédiatement l'annonce des recherches et invalidant les correspondances actives sans perte d'historique.
- **Réclamations multiples sur un même objet** : plusieurs voyageurs peuvent initier une réclamation, mais la validation finale est exclusive et conditionnée à la vérification d'un détail distinctif masqué (`VerificationRequest`).
- **Signalement abusif d'une annonce légitime** : un signalement ne supprime jamais automatiquement l'annonce ; il déclenche une revue humaine tracée dans le journal d'audit.
- **Objet retrouvé longtemps après sa perte** : la pondération temporelle (10 %) reste non bloquante, permettant à des objets conservés en consigne de remonter si la catégorie, la marque et la couleur correspondent.
