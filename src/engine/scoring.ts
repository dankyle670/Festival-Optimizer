/**
 * Coeur du moteur : le scoring d'une exposition pour un visiteur sur un creneau.
 *
 * Le score final est une somme ponderee de trois sous-scores, tous normalises
 * dans [0, 1], ce qui garantit un score final dans [0, 1] et directement
 * comparable entre expositions. Chaque etape produit une justification lisible
 * (le tableau `reasons`) : c'est le coeur de l'explicabilite.
 */

import type {
  Exhibition,
  ScoreBreakdown,
  Slot,
  Theme,
  Thresholds,
  Visitor,
  Weights,
} from "../domain/types";
import {
  DEFAULT_THRESHOLDS,
  DEFAULT_WEIGHTS,
  INTEREST_BEST_MATCH_RATIO,
} from "./config";

/** Borne une valeur dans [0, 1]. */
function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/** Formate un ratio [0, 1] en pourcentage entier (ex : 0.85 -> "85 %"). */
function pct(x: number): string {
  return `${Math.round(x * 100)} %`;
}

/** Formate un score [0, 1] avec deux decimales. */
export function fmtScore(x: number): string {
  return x.toFixed(2);
}

/**
 * Personnalise les poids de base selon le profil du visiteur, puis les normalise
 * pour que leur somme vaille 1 (le score final reste ainsi dans [0, 1]).
 *
 * Seule l'aversion a la foule module les poids : plus le visiteur fuit la foule,
 * plus le critere d'affluence pese lourd (facteur 0.25x a 1.75x).
 */
export function effectiveWeights(
  visitor: Visitor,
  base: Weights = DEFAULT_WEIGHTS,
): Weights {
  const aversion = clamp01(visitor.crowdAversion);
  const raw = {
    interest: base.interest,
    crowd: base.crowd * (0.25 + 1.5 * aversion),
    popularity: base.popularity,
  };
  const sum = raw.interest + raw.crowd + raw.popularity;
  return {
    interest: raw.interest / sum,
    crowd: raw.crowd / sum,
    popularity: raw.popularity / sum,
  };
}

/**
 * Sous-score d'interet dans [0, 1].
 * Combine la meilleure affinite thematique (poids INTEREST_BEST_MATCH_RATIO) et
 * la couverture moyenne des themes de l'expo (poids complementaire).
 */
export function interestScore(visitor: Visitor, exhibition: Exhibition) {
  const matches = exhibition.themes.map((theme) => ({
    theme,
    weight: clamp01(visitor.interests[theme] ?? 0),
  }));
  const best = matches.reduce((acc, m) => (m.weight > acc.weight ? m : acc), {
    theme: undefined as Theme | undefined,
    weight: 0,
  });
  const avg =
    matches.reduce((sum, m) => sum + m.weight, 0) / Math.max(1, matches.length);
  const score =
    INTEREST_BEST_MATCH_RATIO * best.weight +
    (1 - INTEREST_BEST_MATCH_RATIO) * avg;
  return { score: clamp01(score), best, matches };
}

/**
 * Calcule le score detaille d'une exposition pour un visiteur sur un creneau donne.
 *
 * @returns un {@link ScoreBreakdown} contenant sous-scores, poids, contributions,
 *   score final, faisabilite (creneau non complet) et justifications lisibles.
 */
export function scoreExhibitionAtSlot(
  visitor: Visitor,
  exhibition: Exhibition,
  slot: Slot,
  weights: Weights = DEFAULT_WEIGHTS,
  thresholds: Thresholds = DEFAULT_THRESHOLDS,
): ScoreBreakdown {
  const w = effectiveWeights(visitor, weights);

  // --- Sous-score 1 : interet ---
  const interest = interestScore(visitor, exhibition);

  // --- Sous-score 2 : confort d'affluence (moins c'est rempli, mieux c'est) ---
  const crowd = clamp01(1 - slot.estimatedOccupancy);

  // --- Sous-score 3 : popularite / caractere incontournable ---
  const popularity = clamp01(exhibition.popularity);

  const contributions = {
    interest: w.interest * interest.score,
    crowd: w.crowd * crowd,
    popularity: w.popularity * popularity,
  };
  const total = clamp01(
    contributions.interest + contributions.crowd + contributions.popularity,
  );

  // --- Contraintes dures et avertissements ---
  const warnings: string[] = [];
  const isFull = slot.estimatedOccupancy >= thresholds.saturationFull;
  const feasible = !isFull;
  if (isFull) {
    warnings.push(
      `Creneau ${slot.start}-${slot.end} complet (${pct(slot.estimatedOccupancy)} d'occupation)`,
    );
  } else if (slot.estimatedOccupancy >= thresholds.saturationWarn) {
    warnings.push(
      `Proche de la saturation (${pct(slot.estimatedOccupancy)}) : preferer un autre creneau si possible`,
    );
  }

  // --- Justifications lisibles ---
  const reasons: string[] = [];
  if (interest.best.theme && interest.best.weight > 0) {
    reasons.push(
      `Correspond a votre interet pour « ${interest.best.theme} » (${fmtScore(interest.best.weight)})`,
    );
    const others = interest.matches
      .filter((m) => m.theme !== interest.best.theme && m.weight > 0)
      .map((m) => m.theme);
    if (others.length) {
      reasons.push(`Touche aussi : ${others.join(", ")}`);
    }
  } else {
    reasons.push("Hors de vos centres d'interet declares");
  }

  if (crowd >= 0.6) {
    reasons.push(
      `Creneau ${slot.start}-${slot.end} peu frequente (${pct(slot.estimatedOccupancy)} d'occupation)`,
    );
  } else if (crowd <= 0.3) {
    reasons.push(
      `Creneau ${slot.start}-${slot.end} tres frequente (${pct(slot.estimatedOccupancy)} d'occupation)`,
    );
  }

  if (popularity >= 0.8) {
    reasons.push(
      `Exposition incontournable (popularite ${fmtScore(popularity)})`,
    );
  }

  return {
    subScores: {
      interest: interest.score,
      crowd,
      popularity,
    },
    weights: w,
    contributions,
    total,
    feasible,
    reasons,
    warnings,
  };
}
