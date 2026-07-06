/**
 * Heuristique de construction de parcours (itineraire de visite).
 *
 * Approche : greedy (glouton) par score. A chaque etape, parmi les expositions
 * non encore visitees et faisables a l'instant courant, on choisit celle qui
 * maximise le score du visiteur, puis on avance l'horloge (trajet + visite).
 * On s'arrete quand le budget temps est epuise, le nombre max de visites atteint,
 * ou qu'aucune exposition n'est plus faisable.
 *
 * L'affluence prise en compte est celle du creneau qui contient l'heure d'arrivee
 * estimee : le parcours "s'adapte" donc naturellement aux pics de frequentation.
 *
 * Limite assumee : un glouton ne garantit pas l'itineraire globalement optimal
 * (voir docs/HYPOTHESES.md). Il est en revanche rapide, deterministe et explicable.
 */

import { getVenue } from "../data/festival";
import type {
  Exhibition,
  ScoreBreakdown,
  Slot,
  Thresholds,
  Visitor,
  Weights,
} from "../domain/types";
import { slotAt, toHHMM, toMinutes, travelMinutes } from "../domain/time";
import { DEFAULT_THRESHOLDS, DEFAULT_WEIGHTS } from "./config";
import { scoreExhibitionAtSlot } from "./scoring";

/** Une etape retenue dans l'itineraire. */
export interface ItineraryStep {
  order: number;
  exhibitionId: string;
  title: string;
  venue: string;
  /** Heure d'arrivee estimee (format "HH:MM"). */
  arrival: string;
  /** Heure de fin de visite estimee (format "HH:MM"). */
  departure: string;
  /** Creneau effectivement retenu (celui contenant l'heure d'arrivee). */
  slot: Slot;
  /** Temps de trajet depuis l'etape precedente, en minutes. */
  travelMinutes: number;
  /** Duree de visite, en minutes. */
  visitDuration: number;
  score: ScoreBreakdown;
}

/** Une exposition ecartee du parcours, avec la raison. */
export interface SkippedExhibition {
  exhibitionId: string;
  title: string;
  reason: string;
}

/** Resultat complet d'une recommandation de parcours. */
export interface Itinerary {
  steps: ItineraryStep[];
  skipped: SkippedExhibition[];
  totals: {
    visits: number;
    timeUsedMinutes: number;
    timeBudgetMinutes: number;
    averageScore: number;
  };
}

interface Candidate {
  exhibition: Exhibition;
  arrival: number;
  travel: number;
  slot: Slot;
  score: ScoreBreakdown;
}

export interface ItineraryOptions {
  weights?: Weights;
  thresholds?: Thresholds;
}

/**
 * Evalue si une exposition est faisable a l'instant courant et, si oui, renvoie
 * le candidat (creneau, score, trajet, arrivee). Sinon, renvoie la raison du rejet.
 */
function evaluateCandidate(
  visitor: Visitor,
  exhibition: Exhibition,
  currentTime: number,
  currentVenueId: string | undefined,
  remainingBudget: number,
  availabilityEnd: number,
  weights: Weights,
  thresholds: Thresholds,
): Candidate | { reason: string } {
  const venue = getVenue(exhibition.venueId);
  const fromVenue = currentVenueId ? getVenue(currentVenueId) : undefined;
  const travel = travelMinutes(fromVenue, venue);
  const arrival = currentTime + travel;

  const slot = slotAt(exhibition, arrival);
  if (!slot) {
    return { reason: `Fermee a ${toHHMM(arrival)} (aucun creneau disponible)` };
  }

  const score = scoreExhibitionAtSlot(
    visitor,
    exhibition,
    slot,
    weights,
    thresholds,
  );
  if (!score.feasible) {
    return {
      reason: `Complet sur le creneau ${slot.start}-${slot.end} a l'arrivee (${toHHMM(arrival)})`,
    };
  }

  const cost = travel + exhibition.visitDuration;
  if (arrival + exhibition.visitDuration > availabilityEnd) {
    return {
      reason: `Fin de visite (${toHHMM(arrival + exhibition.visitDuration)}) au-dela de votre depart (${toHHMM(availabilityEnd)})`,
    };
  }
  if (cost > remainingBudget) {
    return {
      reason: `Budget temps insuffisant (${cost} min requises, ${remainingBudget} min restantes)`,
    };
  }

  return { exhibition, arrival, travel, slot, score };
}

/**
 * Construit un itineraire greedy pour un visiteur parmi les expositions fournies.
 */
export function buildItinerary(
  visitor: Visitor,
  exhibitions: Exhibition[],
  options: ItineraryOptions = {},
): Itinerary {
  const weights = options.weights ?? DEFAULT_WEIGHTS;
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;

  const availabilityStart = toMinutes(visitor.availability.start);
  const availabilityEnd = toMinutes(visitor.availability.end);
  const maxVisits = visitor.maxVisits ?? exhibitions.length;

  const steps: ItineraryStep[] = [];
  const visited = new Set<string>();
  // Raison de rejet la plus recente par exposition non retenue.
  const rejectionReasons = new Map<string, string>();

  let currentTime = availabilityStart;
  let currentVenueId: string | undefined;
  let remainingBudget = Math.min(
    visitor.timeBudget,
    availabilityEnd - availabilityStart,
  );

  while (visited.size < maxVisits) {
    let best: Candidate | undefined;

    for (const exhibition of exhibitions) {
      if (visited.has(exhibition.id)) continue;

      const evaluation = evaluateCandidate(
        visitor,
        exhibition,
        currentTime,
        currentVenueId,
        remainingBudget,
        availabilityEnd,
        weights,
        thresholds,
      );

      if ("reason" in evaluation) {
        rejectionReasons.set(exhibition.id, evaluation.reason);
        continue;
      }

      // Departage deterministe : score, puis ordre de definition (id).
      if (
        !best ||
        evaluation.score.total > best.score.total ||
        (evaluation.score.total === best.score.total &&
          evaluation.exhibition.id < best.exhibition.id)
      ) {
        best = evaluation;
      }
    }

    if (!best) break; // plus aucune exposition faisable

    visited.add(best.exhibition.id);
    rejectionReasons.delete(best.exhibition.id);
    const departure = best.arrival + best.exhibition.visitDuration;

    steps.push({
      order: steps.length + 1,
      exhibitionId: best.exhibition.id,
      title: best.exhibition.title,
      venue: getVenue(best.exhibition.venueId).name,
      arrival: toHHMM(best.arrival),
      departure: toHHMM(departure),
      slot: best.slot,
      travelMinutes: best.travel,
      visitDuration: best.exhibition.visitDuration,
      score: best.score,
    });

    remainingBudget -= best.travel + best.exhibition.visitDuration;
    currentTime = departure;
    currentVenueId = best.exhibition.venueId;
  }

  // Expositions non retenues : celles jamais visitees, avec leur derniere raison.
  const skipped: SkippedExhibition[] = exhibitions
    .filter((e) => !visited.has(e.id))
    .map((e) => ({
      exhibitionId: e.id,
      title: e.title,
      reason:
        rejectionReasons.get(e.id) ??
        (visited.size >= maxVisits
          ? "Nombre maximum de visites atteint"
          : "Non prioritaire (score inferieur aux expositions retenues)"),
    }));

  const timeUsed = steps.reduce(
    (sum, s) => sum + s.travelMinutes + s.visitDuration,
    0,
  );
  const averageScore =
    steps.length === 0
      ? 0
      : steps.reduce((sum, s) => sum + s.score.total, 0) / steps.length;

  return {
    steps,
    skipped,
    totals: {
      visits: steps.length,
      timeUsedMinutes: timeUsed,
      timeBudgetMinutes: Math.min(
        visitor.timeBudget,
        availabilityEnd - availabilityStart,
      ),
      averageScore,
    },
  };
}
