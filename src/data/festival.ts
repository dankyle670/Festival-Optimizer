/**
 * Jeu de donnees fictif du festival.
 *
 * 6 lieux parisiens, 8 expositions et des creneaux horaires de 2 h avec une
 * affluence estimee qui suit un profil realiste : faible le matin, pic en debut
 * d'apres-midi (13 h - 15 h), retour au calme en fin de journee. Les expositions
 * les plus populaires sont globalement plus frequentees.
 *
 * Ces valeurs sont choisies a la main pour rester lisibles et pour illustrer les
 * scenarios de test (creneau sature, exposition presque complete, etc.).
 */

import type { Exhibition, Venue } from "../domain/types";

export const venues: Venue[] = [
  {
    id: "grand-palais",
    name: "Grand Palais Ephemere",
    district: "7e",
    capacity: 400,
    coord: { x: 2, y: 1 },
  },
  {
    id: "bnf",
    name: "BnF - Site Francois-Mitterrand",
    district: "13e",
    capacity: 250,
    coord: { x: 5, y: 6 },
  },
  {
    id: "le-bal",
    name: "Le Bal",
    district: "18e",
    capacity: 120,
    coord: { x: 3, y: -4 },
  },
  {
    id: "mep",
    name: "Maison Europeenne de la Photographie",
    district: "4e",
    capacity: 200,
    coord: { x: 4, y: 2 },
  },
  {
    id: "jeu-de-paume",
    name: "Jeu de Paume",
    district: "1er",
    capacity: 180,
    coord: { x: 1, y: 1 },
  },
  {
    id: "fondation-cartier",
    name: "Fondation Cartier",
    district: "14e",
    capacity: 220,
    coord: { x: 2, y: 5 },
  },
];

/**
 * Grille horaire commune : 5 creneaux de 2 h entre 9 h et 19 h.
 * Sert de base ; chaque exposition definit sa propre affluence par creneau.
 */
const SLOT_TIMES = [
  { start: "09:00", end: "11:00" },
  { start: "11:00", end: "13:00" },
  { start: "13:00", end: "15:00" },
  { start: "15:00", end: "17:00" },
  { start: "17:00", end: "19:00" },
] as const;

/** Construit les creneaux d'une expo a partir des 5 taux d'occupation fournis. */
function slots(occupancies: [number, number, number, number, number]) {
  return SLOT_TIMES.map((t, i) => ({
    start: t.start,
    end: t.end,
    estimatedOccupancy: occupancies[i],
  }));
}

export const exhibitions: Exhibition[] = [
  {
    id: "regards-de-rue",
    title: "Regards de rue",
    venueId: "le-bal",
    themes: ["street", "documentaire"],
    popularity: 0.7,
    visitDuration: 45,
    slots: slots([0.3, 0.5, 0.85, 0.7, 0.4]),
  },
  {
    id: "visages-du-monde",
    title: "Visages du monde",
    venueId: "mep",
    themes: ["portrait", "photojournalisme"],
    popularity: 0.9,
    visitDuration: 60,
    // Exposition phare : quasi complete au pic de 13 h - 15 h (0.95).
    slots: slots([0.5, 0.75, 0.95, 0.9, 0.6]),
  },
  {
    id: "terres-sauvages",
    title: "Terres sauvages",
    venueId: "fondation-cartier",
    themes: ["nature"],
    popularity: 0.8,
    visitDuration: 50,
    slots: slots([0.4, 0.6, 0.8, 0.7, 0.45]),
  },
  {
    id: "lignes-et-beton",
    title: "Lignes & Beton",
    venueId: "jeu-de-paume",
    themes: ["architecture", "experimental"],
    popularity: 0.5,
    visitDuration: 40,
    slots: slots([0.2, 0.35, 0.5, 0.4, 0.25]),
  },
  {
    id: "front-lines",
    title: "Front Lines",
    venueId: "bnf",
    themes: ["photojournalisme", "documentaire"],
    popularity: 0.85,
    visitDuration: 55,
    slots: slots([0.45, 0.7, 0.9, 0.85, 0.5]),
  },
  {
    id: "haute-couture-en-lumiere",
    title: "Haute Couture en lumiere",
    venueId: "grand-palais",
    themes: ["mode", "portrait"],
    popularity: 0.75,
    visitDuration: 45,
    slots: slots([0.5, 0.7, 0.88, 0.8, 0.55]),
  },
  {
    id: "experimentations-argentiques",
    title: "Experimentations argentiques",
    venueId: "jeu-de-paume",
    themes: ["experimental"],
    popularity: 0.4,
    visitDuration: 35,
    slots: slots([0.15, 0.3, 0.45, 0.35, 0.2]),
  },
  {
    id: "paris-intime",
    title: "Paris intime",
    venueId: "mep",
    themes: ["street", "architecture"],
    popularity: 0.6,
    visitDuration: 40,
    slots: slots([0.35, 0.55, 0.8, 0.65, 0.4]),
  },
];

/** Recherche un lieu par identifiant (leve une erreur si absent). */
export function getVenue(venueId: string): Venue {
  const venue = venues.find((v) => v.id === venueId);
  if (!venue) throw new Error(`Lieu introuvable : ${venueId}`);
  return venue;
}

/** Recherche une exposition par identifiant (leve une erreur si absente). */
export function getExhibition(exhibitionId: string): Exhibition {
  const exhibition = exhibitions.find((e) => e.id === exhibitionId);
  if (!exhibition) throw new Error(`Exposition introuvable : ${exhibitionId}`);
  return exhibition;
}
