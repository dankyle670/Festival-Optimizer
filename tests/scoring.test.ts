import { describe, expect, it } from "vitest";
import type { Exhibition, Slot, Visitor } from "../src/domain/types";
import {
  effectiveWeights,
  interestScore,
  scoreExhibitionAtSlot,
} from "../src/engine/scoring";

const visitor: Visitor = {
  id: "test",
  name: "Test",
  interests: { street: 0.9, portrait: 0.4 },
  availability: { start: "09:00", end: "19:00" },
  timeBudget: 300,
  crowdAversion: 0.5,
};

const expo: Exhibition = {
  id: "e",
  title: "Expo test",
  venueId: "mep",
  themes: ["street", "documentaire"],
  popularity: 0.8,
  visitDuration: 45,
  slots: [],
};

const calmSlot: Slot = {
  start: "09:00",
  end: "11:00",
  estimatedOccupancy: 0.2,
};
const busySlot: Slot = {
  start: "13:00",
  end: "15:00",
  estimatedOccupancy: 0.85,
};
const fullSlot: Slot = {
  start: "13:00",
  end: "15:00",
  estimatedOccupancy: 0.98,
};

describe("effectiveWeights", () => {
  it("normalise les poids a une somme de 1", () => {
    const w = effectiveWeights(visitor);
    expect(w.interest + w.crowd + w.popularity).toBeCloseTo(1, 6);
  });

  it("augmente le poids de l'affluence avec l'aversion a la foule", () => {
    const low = effectiveWeights({ ...visitor, crowdAversion: 0 });
    const high = effectiveWeights({ ...visitor, crowdAversion: 1 });
    expect(high.crowd).toBeGreaterThan(low.crowd);
  });
});

describe("interestScore", () => {
  it("reflete la meilleure correspondance thematique", () => {
    const r = interestScore(visitor, expo);
    expect(r.best.theme).toBe("street");
    expect(r.score).toBeGreaterThan(0.6);
  });

  it("renvoie 0 quand aucun theme ne correspond", () => {
    const r = interestScore({ ...visitor, interests: { nature: 0.9 } }, expo);
    expect(r.score).toBe(0);
    expect(r.best.weight).toBe(0);
  });
});

describe("scoreExhibitionAtSlot", () => {
  it("produit un score dans [0, 1]", () => {
    const s = scoreExhibitionAtSlot(visitor, expo, calmSlot);
    expect(s.total).toBeGreaterThanOrEqual(0);
    expect(s.total).toBeLessThanOrEqual(1);
  });

  it("favorise un creneau calme par rapport a un creneau charge", () => {
    const calm = scoreExhibitionAtSlot(visitor, expo, calmSlot);
    const busy = scoreExhibitionAtSlot(visitor, expo, busySlot);
    expect(calm.total).toBeGreaterThan(busy.total);
  });

  it("marque un creneau sature comme non faisable", () => {
    const s = scoreExhibitionAtSlot(visitor, expo, fullSlot);
    expect(s.feasible).toBe(false);
    expect(s.warnings.join(" ")).toMatch(/complet/i);
  });

  it("avertit sans bloquer un creneau proche de la saturation", () => {
    const s = scoreExhibitionAtSlot(visitor, expo, busySlot);
    expect(s.feasible).toBe(true);
    expect(s.warnings.join(" ")).toMatch(/saturation/i);
  });

  it("fournit des justifications lisibles", () => {
    const s = scoreExhibitionAtSlot(visitor, expo, calmSlot);
    expect(s.reasons.length).toBeGreaterThan(0);
    expect(s.reasons.join(" ")).toMatch(/street/);
  });

  it("verifie que sous-score x poids = contribution", () => {
    const s = scoreExhibitionAtSlot(visitor, expo, calmSlot);
    expect(s.contributions.interest).toBeCloseTo(
      s.subScores.interest * s.weights.interest,
      6,
    );
    expect(s.contributions.crowd).toBeCloseTo(
      s.subScores.crowd * s.weights.crowd,
      6,
    );
  });
});
