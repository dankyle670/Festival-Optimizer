import { describe, expect, it } from "vitest";
import { exhibitions } from "../src/data/festival";
import type { Visitor } from "../src/domain/types";
import { buildItinerary } from "../src/engine/itinerary";
import { recommend, recommendSlot } from "../src/engine/recommend";
import { toMinutes } from "../src/domain/time";
import { getScenario } from "../src/scenarios/scenarios";

const flaneur: Visitor = {
  id: "f",
  name: "Flaneur",
  interests: { portrait: 0.6, mode: 0.7, street: 0.5, nature: 0.4 },
  availability: { start: "10:00", end: "19:00" },
  timeBudget: 300,
  crowdAversion: 0.5,
  maxVisits: 5,
};

describe("buildItinerary", () => {
  it("respecte le nombre maximum de visites", () => {
    const it = buildItinerary({ ...flaneur, maxVisits: 2 }, exhibitions);
    expect(it.steps.length).toBeLessThanOrEqual(2);
  });

  it("ne planifie jamais deux fois la meme exposition", () => {
    const it = buildItinerary(flaneur, exhibitions);
    const ids = it.steps.map((s) => s.exhibitionId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("reste dans la fenetre de disponibilite", () => {
    const it = buildItinerary(flaneur, exhibitions);
    const end = toMinutes(flaneur.availability.end);
    for (const step of it.steps) {
      expect(toMinutes(step.departure)).toBeLessThanOrEqual(end);
    }
  });

  it("ne depasse pas le budget temps", () => {
    const it = buildItinerary(flaneur, exhibitions);
    expect(it.totals.timeUsedMinutes).toBeLessThanOrEqual(
      it.totals.timeBudgetMinutes,
    );
  });

  it("classe les etapes par score decroissant (glouton)", () => {
    const it = buildItinerary(flaneur, exhibitions);
    const scores = it.steps.map((s) => s.score.total);
    const sorted = [...scores].sort((a, b) => b - a);
    expect(scores).toEqual(sorted);
  });

  it("est deterministe pour une meme entree", () => {
    const a = buildItinerary(flaneur, exhibitions);
    const b = buildItinerary(flaneur, exhibitions);
    expect(a.steps.map((s) => s.exhibitionId)).toEqual(
      b.steps.map((s) => s.exhibitionId),
    );
  });

  it("n'inclut aucun creneau complet dans le parcours", () => {
    const it = buildItinerary(flaneur, exhibitions);
    for (const step of it.steps) {
      expect(step.score.feasible).toBe(true);
      expect(step.slot.estimatedOccupancy).toBeLessThan(0.95);
    }
  });
});

describe("scenario visiteuse pressee", () => {
  it("plafonne a 2 visites malgre le pic de midi", () => {
    const scenario = getScenario("pressee")!;
    const rec = recommend(scenario.visitor);
    expect(rec.itinerary.steps.length).toBeLessThanOrEqual(2);
    expect(rec.itinerary.totals.timeUsedMinutes).toBeLessThanOrEqual(90);
  });
});

describe("scenario exposition presque complete", () => {
  it("evite 'Visages du monde' sur le creneau 13h-15h sature", () => {
    // Visiteur disponible seulement pendant le pic ou l'expo phare est a 95 %.
    const visitor: Visitor = {
      id: "peak",
      name: "Peak",
      interests: { portrait: 0.9, photojournalisme: 0.8 },
      availability: { start: "13:00", end: "15:00" },
      timeBudget: 120,
      crowdAversion: 0.5,
      maxVisits: 1,
    };
    const rec = recommend(visitor);
    const visited = rec.itinerary.steps.map((s) => s.exhibitionId);
    expect(visited).not.toContain("visages-du-monde");
    const skipped = rec.itinerary.skipped.find(
      (s) => s.exhibitionId === "visages-du-monde",
    );
    expect(skipped?.reason).toMatch(/complet/i);
  });
});

describe("recommendSlot", () => {
  it("recommande un creneau plus calme pour un visiteur anti-foule", () => {
    const visitor: Visitor = {
      id: "l",
      name: "Lea",
      interests: { portrait: 0.8 },
      availability: { start: "09:00", end: "19:00" },
      timeBudget: 120,
      crowdAversion: 0.9,
    };
    const expo = exhibitions.find((e) => e.id === "visages-du-monde")!;
    const { best } = recommendSlot(visitor, expo);
    expect(best).not.toBeNull();
    // Le meilleur creneau evite le pic (occupation elevee).
    expect(best!.slot.estimatedOccupancy).toBeLessThan(0.8);
  });
});
