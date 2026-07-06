/**
 * Parametres du moteur d'optimisation.
 *
 * IMPORTANT (limite assumee) : ces poids et seuils sont des choix metier
 * arbitraires mais explicites. Ils sont regroupes ici pour etre facilement
 * ajustables et documentes, et pour pouvoir etre surcharges dans les tests
 * ou via l'API.
 */

import type { Thresholds, Weights } from "../domain/types";

/**
 * Poids de base des trois criteres de scoring.
 * L'interet du visiteur domine, l'affluence est un critere fort de confort,
 * la popularite n'est qu'un bonus secondaire ("incontournables").
 * Ces poids sont ensuite personnalises par visiteur puis normalises (somme = 1).
 */
export const DEFAULT_WEIGHTS: Weights = {
  interest: 0.5,
  crowd: 0.35,
  popularity: 0.15,
};

/** Seuils de saturation appliques a l'affluence estimee. */
export const DEFAULT_THRESHOLDS: Thresholds = {
  saturationWarn: 0.8, // >= 80 % : avertissement "proche de la saturation"
  saturationFull: 0.95, // >= 95 % : creneau considere complet (infaisable)
};

/**
 * Poids relatif de la meilleure correspondance thematique par rapport a la
 * couverture moyenne, dans le calcul du sous-score d'interet.
 * 0.7 => on privilegie une forte affinite sur un theme, tout en creditant un peu
 * les expositions qui touchent plusieurs centres d'interet.
 */
export const INTEREST_BEST_MATCH_RATIO = 0.7;
