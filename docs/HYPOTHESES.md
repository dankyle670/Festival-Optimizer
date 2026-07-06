# Hypotheses, choix de conception et limites

Ce document explicite **comment** la recommandation est calculee, **pourquoi** elle
est pertinente, et **quelles sont ses limites**. Il fait partie integrante du rendu
du bloc _Optimisation IA_.

---

## 1. Modele de donnees et hypotheses

| Element             | Hypothese retenue                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Affluence**       | Fournie a l'avance par creneau (`estimatedOccupancy` dans `[0, 1]`). Ce n'est **pas** un flux temps reel : c'est une estimation statique.                         |
| **Temps de trajet** | Estime a partir d'une distance euclidienne sur une grille fictive : `5 min + 4 min/km`. Pas de vrai reseau de transport.                                          |
| **Duree de visite** | Valeur moyenne fixe par exposition, identique pour tous les visiteurs.                                                                                            |
| **Creneau retenu**  | Dans le parcours, on applique l'affluence du creneau **contenant l'heure d'arrivee estimee**. Une visite qui deborde sur le creneau suivant n'est pas re-evaluee. |
| **Point de depart** | Le visiteur commence sa journee directement sur le premier lieu (trajet initial nul).                                                                             |
| **Interets**        | Ponderes par theme dans `[0, 1]`. Un theme non declare = interet nul.                                                                                             |

---

## 2. Le score : une somme ponderee de 3 criteres

Pour un triplet _(visiteur, exposition, creneau)_, on calcule trois **sous-scores**
normalises dans `[0, 1]`, puis une **somme ponderee**. Le score final reste donc
dans `[0, 1]` et est directement comparable entre expositions.

```
score = w_interet   x  interet
      + w_affluence  x  affluence
      + w_popularite x  popularite
```

### Sous-score d'interet

```
interet = 0.7 x (meilleure affinite thematique) + 0.3 x (affinite moyenne des themes)
```

On privilegie une forte affinite sur un theme, tout en creditant legerement les
expositions qui touchent plusieurs centres d'interet.

### Sous-score d'affluence (confort)

```
affluence = 1 - taux_occupation
```

Moins le creneau est rempli, meilleur est le score.

### Sous-score de popularite

```
popularite = notoriete de l'exposition (0..1)
```

Bonus secondaire pour les expositions "incontournables".

### Poids par defaut (choix metier explicite)

| Critere    | Poids de base |
| ---------- | ------------- |
| Interet    | 0.50          |
| Affluence  | 0.35          |
| Popularite | 0.15          |

**Personnalisation :** le poids de l'affluence est module par l'aversion a la foule
du visiteur (facteur `0.25x` a `1.75x`), puis les trois poids sont **renormalises**
pour que leur somme reste egale a 1. Un visiteur qui fuit la foule verra donc le
critere d'affluence peser davantage dans **son** score.

> Tension volontaire : une exposition tres populaire est souvent tres frequentee.
> La popularite pousse le score vers le haut, l'affluence le pousse vers le bas.
> L'arbitrage emerge naturellement du score, ce qui est realiste.

---

## 3. Contraintes dures (faisabilite)

Une exposition est **infaisable** (ecartee) si l'un de ces points echoue :

- **Saturation :** `taux_occupation >= 0.95` -> creneau considere complet.
- **Ouverture :** aucun creneau ne contient l'heure d'arrivee estimee.
- **Disponibilite :** la fin de visite depasse l'heure de depart du visiteur.
- **Budget temps :** `trajet + duree_visite` depasse le temps restant.

Un avertissement (sans blocage) est emis a partir de `0.80` d'occupation
("proche de la saturation").

---

## 4. L'heuristique de parcours : glouton (greedy)

A chaque etape :

1. on evalue toutes les expositions non encore visitees et **faisables** a l'instant courant ;
2. on retient celle au **meilleur score** (departage deterministe par identifiant) ;
3. on avance l'horloge : `arrivee + duree_visite`, on decremente le budget, on change de lieu ;
4. on s'arrete quand le budget est epuise, le nombre max de visites atteint, ou plus aucune exposition faisable.

**Avantages :** rapide, deterministe, entierement explicable (chaque choix est justifie).

---

## 5. Limites du modele (assumees)

1. **Pas d'optimalite globale garantie.** Le glouton peut manquer un meilleur parcours
   d'ensemble : un excellent choix immediat peut fermer l'acces a deux expositions
   ideales juste apres. Un algorithme exact (programmation dynamique, recherche
   exhaustive sur un petit nombre d'expos) donnerait l'optimum au prix de la lisibilite.
2. **Ponderations arbitraires.** Les poids (0.50 / 0.35 / 0.15) et les seuils
   (0.80 / 0.95) sont des choix metier, pas des valeurs apprises sur des donnees.
3. **Pas de temps reel.** L'affluence est une estimation statique ; aucune remontee
   de capteur ou de billetterie en direct.
4. **Trajets simplifies.** Distance a vol d'oiseau, sans reseau de transport reel,
   sans horaires ni correspondances.
5. **Visite mono-creneau.** L'affluence d'une visite qui chevauche deux creneaux
   n'est evaluee que sur le creneau d'arrivee.
6. **Donnees manquantes.** Un theme non declare est traite comme un interet nul,
   ce qui peut sous-estimer des expositions pertinentes.
7. **Un seul visiteur a la fois.** Le moteur ne gere pas la concurrence entre
   visiteurs (l'affluence n'est pas mise a jour quand on "envoie" quelqu'un quelque part).

---

## 6. Pistes d'amelioration

- Remplacer le glouton par une recherche exacte / un beam search sur les petits jeux.
- Apprendre les poids a partir de retours visiteurs (evaluation, satisfaction).
- Brancher une source d'affluence temps reel (billetterie, comptage).
- Modeliser un vrai graphe de transport (metro, marche) pour les trajets.
- Prendre en compte l'accessibilite (PMR), les pauses, la restauration.
