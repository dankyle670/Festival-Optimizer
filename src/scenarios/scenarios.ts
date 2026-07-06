/**
 * Scenarios de test : des profils de visiteurs contrastes qui illustrent le
 * comportement du moteur dans les situations demandees par le sujet.
 *
 *  - camille   : visiteuse pressee, fenetre courte en plein pic de midi.
 *  - idris     : passionne d'un theme precis (photojournalisme), tolerant a la foule.
 *  - lea       : fuit la foule mais n'est disponible que pendant le pic.
 *  - marco     : flaneur, journee complete, profil equilibre.
 */

import type { Visitor } from "../domain/types";

export interface Scenario {
  id: string;
  label: string;
  /** Ce que le scenario cherche a illustrer. */
  focus: string;
  visitor: Visitor;
}

export const scenarios: Scenario[] = [
  {
    id: "pressee",
    label: "Camille - visiteuse pressee",
    focus:
      "Fenetre courte (12h-14h30) en plein pic de midi, budget serre, 2 visites max.",
    visitor: {
      id: "camille",
      name: "Camille",
      interests: { street: 0.8, portrait: 0.6, documentaire: 0.5 },
      availability: { start: "12:00", end: "14:30" },
      timeBudget: 90,
      crowdAversion: 0.3,
      maxVisits: 2,
    },
  },
  {
    id: "theme",
    label: "Idris - passionne de photojournalisme",
    focus:
      "Interet tres marque pour un theme, journee large, tolerant a l'affluence.",
    visitor: {
      id: "idris",
      name: "Idris",
      interests: { photojournalisme: 0.95, documentaire: 0.8 },
      availability: { start: "09:00", end: "18:00" },
      timeBudget: 240,
      crowdAversion: 0.2,
      maxVisits: 4,
    },
  },
  {
    id: "anti-foule",
    label: "Lea - fuit la foule",
    focus:
      "Forte aversion a la foule mais disponible uniquement pendant le pic (12h-16h).",
    visitor: {
      id: "lea",
      name: "Lea",
      interests: { nature: 0.7, architecture: 0.6, experimental: 0.5 },
      availability: { start: "12:00", end: "16:00" },
      timeBudget: 180,
      crowdAversion: 0.9,
      maxVisits: 3,
    },
  },
  {
    id: "flaneur",
    label: "Marco - flaneur",
    focus: "Journee complete, profil equilibre, aucune contrainte forte.",
    visitor: {
      id: "marco",
      name: "Marco",
      interests: { portrait: 0.6, mode: 0.7, street: 0.5, nature: 0.4 },
      availability: { start: "10:00", end: "19:00" },
      timeBudget: 300,
      crowdAversion: 0.5,
      maxVisits: 5,
    },
  },
];

/** Recherche un scenario par identifiant. */
export function getScenario(id: string): Scenario | undefined {
  return scenarios.find((s) => s.id === id);
}
