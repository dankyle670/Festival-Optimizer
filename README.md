# Festival Optimizer

> Sujet de rattrapage **WEB3 - HETIC** — bloc **Optimisation IA**

Module d'aide a la decision pour un **Festival international de photographie a Paris**.
A partir de donnees fictives mais realistes (expositions, lieux, creneaux, capacites,
affluence estimee et preferences du visiteur), il recommande **un parcours de visite**
et **un creneau adapte**, avec une recommandation **argumentee et explicable**.

L'objectif n'est pas une IA complexe, mais une **logique d'optimisation claire,
testable et justifiable** : chaque recommandation est accompagnee du detail de son
score et des regles metier appliquees.

---

## Sommaire

- [Ce que fait le module](#ce-que-fait-le-module)
- [Installation](#installation)
- [Utilisation — CLI](#utilisation--cli)
- [Utilisation — API HTTP](#utilisation--api-http)
- [Comment la recommandation est calculee](#comment-la-recommandation-est-calculee)
- [Scenarios de test](#scenarios-de-test)
- [Structure du projet](#structure-du-projet)
- [Tests](#tests)
- [Hypotheses et limites](#hypotheses-et-limites)

---

## Ce que fait le module

- **Donnees fictives** : 6 lieux parisiens, 8 expositions, des creneaux de 2 h avec
  affluence estimee, et 4 profils de visiteurs contrastes.
- **Scoring explicable** : un score `[0, 1]` par exposition/creneau, somme ponderee
  de 3 criteres (interet, affluence, popularite), personnalisee par visiteur.
- **Heuristique de parcours** : construction gloutonne d'un ordre de visite qui
  respecte disponibilite, budget temps, rythme et saturation des lieux.
- **Recommandation de creneau** : le meilleur creneau d'une exposition donnee.
- **Explications** : chaque etape detaille son score, ses raisons et ses avertissements ;
  les expositions ecartees sont listees avec leur motif.
- **Scenarios & tests** : 4 scenarios types + 20 tests unitaires.

---

## Installation

```bash
npm install
```

Prerequis : **Node.js >= 18**. Le projet est en **TypeScript**, execute directement
via [`tsx`](https://github.com/privatenumber/tsx) (aucune etape de build necessaire).

---

## Utilisation — CLI

```bash
# Tous les scenarios, avec parcours, scores detailles et explications
npm run cli

# Un scenario precis
npm run cli -- pressee
npm run cli -- theme
npm run cli -- anti-foule
npm run cli -- flaneur

# Lister les scenarios
npm run cli -- --list

# Sortie JSON brute (integration / debug)
npm run cli -- --json
```

Extrait de sortie :

```
Parcours recommande :

  1. Front Lines  (BnF - Site Francois-Mitterrand)
     Arrivee 09:00 -> 09:55  |  trajet 0 min  |  visite 55 min  |  score 0.83
     Affluence [#####-----] 45 %  (creneau 09:00-11:00)
     Detail : interet 0.93x0.59=0.55 | affluence 0.55x0.23=0.13 | popularite 0.85x0.18=0.15
       - Correspond a votre interet pour « photojournalisme » (0.95)
       - Exposition incontournable (popularite 0.85)
```

---

## Utilisation — API HTTP

```bash
npm run serve            # http://localhost:3000  (PORT configurable)
```

| Methode | Route                   | Description                                            |
| ------- | ----------------------- | ------------------------------------------------------ |
| `GET`   | `/health`               | Etat du service                                        |
| `GET`   | `/data`                 | Jeu de donnees (lieux + expositions)                   |
| `GET`   | `/scenarios`            | Liste des scenarios predefinis                         |
| `GET`   | `/scenarios/:id`        | Recommandation d'un scenario predefini                 |
| `POST`  | `/recommendations`      | **Recommandation de parcours** pour un visiteur fourni |
| `POST`  | `/recommendations/slot` | Meilleur creneau pour une exposition donnee            |

### Exemple — `POST /recommendations`

```bash
curl -X POST http://localhost:3000/recommendations \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada",
    "interests": { "nature": 0.9, "experimental": 0.6 },
    "availability": { "start": "10:00", "end": "13:00" },
    "timeBudget": 120,
    "crowdAversion": 0.8,
    "maxVisits": 2
  }'
```

Reponse (extrait) :

```json
{
  "visitor": { "name": "Ada", "...": "..." },
  "itinerary": {
    "steps": [
      {
        "order": 1,
        "title": "Terres sauvages",
        "arrival": "10:00",
        "slot": { "start": "09:00", "end": "11:00", "estimatedOccupancy": 0.4 },
        "score": {
          "total": 0.76,
          "subScores": { "interest": 0.9, "crowd": 0.6, "popularity": 0.8 },
          "reasons": ["Correspond a votre interet pour « nature » (0.90)"]
        }
      }
    ],
    "skipped": [{ "title": "...", "reason": "..." }],
    "totals": { "visits": 2, "timeUsedMinutes": 111, "averageScore": 0.69 }
  },
  "notes": []
}
```

### Champs attendus d'un visiteur

| Champ           | Type                  | Requis  | Description                         |
| --------------- | --------------------- | ------- | ----------------------------------- |
| `interests`     | `{ [theme]: number }` | non     | Interets ponderes `[0,1]` par theme |
| `availability`  | `{ start, end }`      | **oui** | Fenetre de presence `"HH:MM"`       |
| `timeBudget`    | `number`              | **oui** | Temps disponible (minutes)          |
| `crowdAversion` | `number`              | **oui** | Aversion a la foule `[0,1]`         |
| `maxVisits`     | `number`              | non     | Nombre max d'expositions            |

Themes disponibles : `photojournalisme`, `portrait`, `nature`, `street`,
`architecture`, `mode`, `documentaire`, `experimental`.

---

## Comment la recommandation est calculee

Pour chaque exposition, sur un creneau donne :

```
score = w_interet   x interet
      + w_affluence  x affluence      (= 1 - taux d'occupation)
      + w_popularite x popularite
```

- **interet** = `0.7 x meilleure affinite thematique + 0.3 x affinite moyenne` ;
- **affluence** = `1 - taux d'occupation` (moins c'est rempli, mieux c'est) ;
- **popularite** = notoriete de l'exposition (bonus secondaire).

Les poids de base (`0.50 / 0.35 / 0.15`) sont **personnalises** : plus le visiteur
fuit la foule, plus l'affluence pese lourd ; les poids sont ensuite **renormalises**
(somme = 1), donc le score final reste dans `[0, 1]`.

Le **parcours** est construit par une **heuristique gloutonne** : a chaque etape on
choisit l'exposition faisable au meilleur score, puis on avance l'horloge (trajet +
visite) jusqu'a epuisement du budget ou du nombre de visites.

Contraintes dures : creneau non complet (`< 95 %`), exposition ouverte a l'arrivee,
visite terminee avant le depart, budget temps suffisant.

> Detail complet, formules et justifications : **[docs/HYPOTHESES.md](docs/HYPOTHESES.md)**.

---

## Scenarios de test

| Id           | Profil  | Ce qu'il illustre                                                |
| ------------ | ------- | ---------------------------------------------------------------- |
| `pressee`    | Camille | Fenetre courte en plein pic de midi, budget serre, 2 visites max |
| `theme`      | Idris   | Interet tres marque pour un theme, tolerant a l'affluence        |
| `anti-foule` | Lea     | Fuit la foule mais disponible **seulement** pendant le pic       |
| `flaneur`    | Marco   | Journee complete, profil equilibre                               |

Ces scenarios couvrent les cas demandes par le sujet : visiteur presse, visiteur
oriente sur un theme, creneau tres frequente, et exposition presque complete
(« Visages du monde » est a 95 % au pic de 13 h - 15 h et se retrouve ecartee).

---

## Structure du projet

```
src/
├── domain/
│   ├── types.ts        Modele de donnees (Visitor, Exhibition, Slot, ScoreBreakdown...)
│   └── time.ts         Utilitaires temps + estimation des trajets
├── data/
│   └── festival.ts     Jeu de donnees fictif (lieux, expositions, creneaux)
├── engine/
│   ├── config.ts       Poids et seuils (parametres metier explicites)
│   ├── scoring.ts      Calcul du score explicable d'une expo sur un creneau
│   ├── itinerary.ts    Heuristique gloutonne de construction de parcours
│   └── recommend.ts    Point d'entree : parcours + meilleur creneau + remarques
├── scenarios/
│   └── scenarios.ts    Profils de visiteurs (scenarios de test)
├── cli.ts              Interface en ligne de commande (affichage detaille)
└── server.ts           API Express (/recommendations)
tests/
├── scoring.test.ts     Tests du scoring
└── itinerary.test.ts   Tests du parcours et des scenarios
docs/
└── HYPOTHESES.md       Hypotheses, choix de ponderation et limites
```

---

## Tests

```bash
npm test          # 20 tests unitaires (Vitest)
npm run typecheck # verification TypeScript stricte
npm run lint      # ESLint (typescript-eslint, type-checked)
npm run format    # Prettier : formate le code (format:check pour verifier)
```

Les tests verifient notamment : normalisation des poids, effet de l'aversion a la
foule, score borne dans `[0, 1]`, exclusion des creneaux satures, respect du budget
et de la fenetre de disponibilite, determinisme, et le comportement attendu sur les
scenarios (expo presque complete ecartee, visiteur presse plafonne a 2 visites).

---

## Hypotheses et limites

Resume (detail dans **[docs/HYPOTHESES.md](docs/HYPOTHESES.md)**) :

- **Pas d'optimalite garantie** : le glouton est rapide et explicable mais peut manquer le parcours globalement optimal.
- **Ponderations arbitraires** : poids et seuils sont des choix metier, non appris.
- **Pas de temps reel** : l'affluence est une estimation statique.
- **Trajets simplifies** : distance a vol d'oiseau, sans reseau de transport reel.
- **Un visiteur a la fois** : pas de gestion de la concurrence entre visiteurs.

---

## Stack

TypeScript · Node.js · Express · Vitest · tsx. Aucune dependance d'IA externe :
toute la logique d'optimisation est implementee et documentee dans le depot.
