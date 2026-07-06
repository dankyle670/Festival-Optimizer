/**
 * Utilitaires temporels et de distance.
 *
 * Le temps est manipule en minutes depuis minuit (entier), plus simple a comparer
 * et a additionner que des chaines "HH:MM".
 */

import type { Exhibition, Slot, Venue } from "./types";

/** Cout fixe d'un deplacement (prise de repere, entree...), en minutes. */
export const BASE_TRAVEL_MINUTES = 5;

/** Cout de trajet par kilometre parcouru, en minutes (marche + transports). */
export const MINUTES_PER_KM = 4;

/** Convertit "HH:MM" en minutes depuis minuit. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Convertit des minutes depuis minuit en "HH:MM". */
export function toHHMM(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}`;
}

/**
 * Estime le temps de trajet entre deux lieux a partir de la distance euclidienne
 * sur la grille fictive. Depuis un point de depart inconnu (`from` absent), on
 * suppose que le visiteur commence directement sur place (trajet nul).
 */
export function travelMinutes(from: Venue | undefined, to: Venue): number {
  if (!from) return 0;
  const dx = from.coord.x - to.coord.x;
  const dy = from.coord.y - to.coord.y;
  const km = Math.sqrt(dx * dx + dy * dy);
  return Math.round(BASE_TRAVEL_MINUTES + km * MINUTES_PER_KM);
}

/** Retourne le creneau de l'exposition qui contient l'instant `minute`, s'il existe. */
export function slotAt(
  exhibition: Exhibition,
  minute: number,
): Slot | undefined {
  return exhibition.slots.find(
    (s) => toMinutes(s.start) <= minute && minute < toMinutes(s.end),
  );
}

/** Indique si un creneau chevauche une fenetre de disponibilite. */
export function slotOverlapsWindow(
  slot: Slot,
  windowStart: number,
  windowEnd: number,
): boolean {
  return toMinutes(slot.start) < windowEnd && toMinutes(slot.end) > windowStart;
}
