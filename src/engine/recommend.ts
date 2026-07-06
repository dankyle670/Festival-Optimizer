/**
 * Point d'entree de haut niveau du moteur.
 *
 * - `recommend`      : produit une recommandation complete (parcours + remarques).
 * - `recommendSlot`  : recommande le meilleur creneau pour une exposition donnee.
 *
 * Ces deux fonctions couvrent les deux livrables attendus par le sujet :
 * un ordre de visite et un choix de creneau adapte.
 */

import { exhibitions as defaultExhibitions } from "../data/festival";
import type {
  Exhibition,
  ScoreBreakdown,
  Slot,
  Thresholds,
  Visitor,
  Weights,
} from "../domain/types";
import { slotOverlapsWindow, toMinutes } from "../domain/time";
import { DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS } from "./config";
import {
  buildItinerary,
  type Itinerary,
  type ItineraryOptions,
} from "./itinerary";
import { scoreExhibitionAtSlot } from "./scoring";

/** Recommandation complete renvoyee au visiteur. */
export interface Recommendation {
  visitor: {
    id: string;
    name: string;
    availability: { start: string; end: string };
    timeBudgetMinutes: number;
    crowdAversion: number;
    maxVisits?: number;
  };
  itinerary: Itinerary;
  /** Remarques globales sur la situation (fenetre chargee, peu d'options...). */
  notes: string[];
}

/** Produit une recommandation de parcours pour un visiteur. */
export function recommend(
  visitor: Visitor,
  exhibitions: Exhibition[] = defaultExhibitions,
  options: ItineraryOptions = {},
): Recommendation {
  const itinerary = buildItinerary(visitor, exhibitions, options);
  const notes = buildNotes(visitor, itinerary, exhibitions, options);

  return {
    visitor: {
      id: visitor.id,
      name: visitor.name,
      availability: visitor.availability,
      timeBudgetMinutes: visitor.timeBudget,
      crowdAversion: visitor.crowdAversion,
      maxVisits: visitor.maxVisits,
    },
    itinerary,
    notes,
  };
}

/** Un creneau candidat avec son score, pour la recommandation de creneau. */
export interface SlotRecommendation {
  slot: Slot;
  score: ScoreBreakdown;
}

/**
 * Recommande le meilleur creneau d'une exposition pour un visiteur : le creneau
 * faisable (non complet) qui chevauche sa disponibilite et maximise le score.
 * Renvoie aussi le classement complet des creneaux, pour la transparence.
 */
export function recommendSlot(
  visitor: Visitor,
  exhibition: Exhibition,
  weights: Weights = DEFAULT_WEIGHTS,
  thresholds: Thresholds = DEFAULT_THRESHOLDS,
): { best: SlotRecommendation | null; ranking: SlotRecommendation[] } {
  const windowStart = toMinutes(visitor.availability.start);
  const windowEnd = toMinutes(visitor.availability.end);

  const ranking = exhibition.slots
    .filter((slot) => slotOverlapsWindow(slot, windowStart, windowEnd))
    .map((slot) => ({
      slot,
      score: scoreExhibitionAtSlot(
        visitor,
        exhibition,
        slot,
        weights,
        thresholds,
      ),
    }))
    .sort((a, b) => {
      // Faisables d'abord, puis meilleur score.
      if (a.score.feasible !== b.score.feasible) {
        return a.score.feasible ? -1 : 1;
      }
      return b.score.total - a.score.total;
    });

  const best = ranking.find((r) => r.score.feasible) ?? null;
  return { best, ranking };
}

/** Genere des remarques globales explicables sur la recommandation. */
function buildNotes(
  visitor: Visitor,
  itinerary: Itinerary,
  exhibitions: Exhibition[],
  options: ItineraryOptions,
): string[] {
  const notes: string[] = [];
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const windowStart = toMinutes(visitor.availability.start);
  const windowEnd = toMinutes(visitor.availability.end);

  // Fenetre de visite globalement chargee ?
  const overlappingSlots = exhibitions.flatMap((e) =>
    e.slots.filter((s) => slotOverlapsWindow(s, windowStart, windowEnd)),
  );
  if (overlappingSlots.length) {
    const avgOccupancy =
      overlappingSlots.reduce((sum, s) => sum + s.estimatedOccupancy, 0) /
      overlappingSlots.length;
    if (avgOccupancy >= thresholds.saturationWarn) {
      notes.push(
        `Votre fenetre de visite tombe sur un pic d'affluence (occupation moyenne ${Math.round(avgOccupancy * 100)} %) : le parcours privilegie les expositions les moins chargees.`,
      );
    }
  }

  if (itinerary.steps.length === 0) {
    notes.push(
      "Aucune exposition n'a pu etre planifiee dans vos contraintes : elargissez votre fenetre horaire ou votre budget temps.",
    );
  } else if (
    visitor.maxVisits &&
    itinerary.steps.length < visitor.maxVisits &&
    itinerary.totals.timeUsedMinutes < itinerary.totals.timeBudgetMinutes
  ) {
    notes.push(
      `Il reste du temps disponible (${itinerary.totals.timeBudgetMinutes - itinerary.totals.timeUsedMinutes} min) mais les expositions restantes sont saturees ou fermees sur ce creneau.`,
    );
  }

  // Expositions phares evitees pour cause de saturation.
  const skippedForFull = itinerary.skipped.filter((s) =>
    s.reason.toLowerCase().includes("complet"),
  );
  for (const s of skippedForFull) {
    notes.push(
      `« ${s.title} » a ete ecartee : ${s.reason.toLowerCase()}. Essayez un creneau plus calme (matin ou fin de journee).`,
    );
  }

  return notes;
}
