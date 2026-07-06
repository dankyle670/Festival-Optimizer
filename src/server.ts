/**
 * API HTTP (Express) exposant le moteur de recommandation.
 *
 * Routes :
 *   GET  /health                       -> etat du service
 *   GET  /data                         -> jeu de donnees (lieux + expositions)
 *   GET  /scenarios                    -> liste des scenarios predefinis
 *   GET  /scenarios/:id                -> recommandation d'un scenario predefini
 *   POST /recommendations              -> recommandation pour un visiteur fourni
 *   POST /recommendations/slot         -> meilleur creneau pour une exposition
 *
 * La route principale demandee par le sujet est POST /recommendations.
 */

import express, { type Request, type Response } from "express";
import { exhibitions, venues, getExhibition } from "./data/festival";
import type { Visitor } from "./domain/types";
import { recommend, recommendSlot } from "./engine/recommend";
import { scenarios, getScenario } from "./scenarios/scenarios";

export const app = express();
app.use(express.json());

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "festival-optimizer" });
});

app.get("/data", (_req: Request, res: Response) => {
  res.json({ venues, exhibitions });
});

app.get("/scenarios", (_req: Request, res: Response) => {
  res.json(
    scenarios.map((s) => ({ id: s.id, label: s.label, focus: s.focus })),
  );
});

app.get("/scenarios/:id", (req: Request, res: Response) => {
  const scenario = getScenario(req.params.id);
  if (!scenario) {
    return res
      .status(404)
      .json({ error: `Scenario inconnu : ${req.params.id}` });
  }
  res.json({
    scenario: { id: scenario.id, label: scenario.label, focus: scenario.focus },
    recommendation: recommend(scenario.visitor),
  });
});

/** Valide sommairement le corps d'un visiteur envoye par le client. */
function validateVisitor(
  body: unknown,
): { visitor: Visitor } | { error: string } {
  if (typeof body !== "object" || body === null) {
    return { error: "Corps JSON attendu avec un objet visiteur." };
  }
  const v = body as Partial<Visitor>;
  if (!v.availability?.start || !v.availability?.end) {
    return {
      error: "Champ 'availability' { start, end } requis (format HH:MM).",
    };
  }
  if (typeof v.timeBudget !== "number") {
    return { error: "Champ 'timeBudget' (minutes) requis." };
  }
  if (typeof v.crowdAversion !== "number") {
    return { error: "Champ 'crowdAversion' (0..1) requis." };
  }
  const visitor: Visitor = {
    id: v.id ?? "anonyme",
    name: v.name ?? "Visiteur",
    interests: v.interests ?? {},
    availability: v.availability,
    timeBudget: v.timeBudget,
    crowdAversion: v.crowdAversion,
    maxVisits: v.maxVisits,
  };
  return { visitor };
}

app.post("/recommendations", (req: Request, res: Response) => {
  const parsed = validateVisitor(req.body);
  if ("error" in parsed) {
    return res.status(400).json({ error: parsed.error });
  }
  res.json(recommend(parsed.visitor));
});

app.post("/recommendations/slot", (req: Request, res: Response) => {
  const body = req.body as { exhibitionId?: string; visitor?: unknown };
  if (!body?.exhibitionId) {
    return res.status(400).json({ error: "Champ 'exhibitionId' requis." });
  }
  const parsed = validateVisitor(body.visitor);
  if ("error" in parsed) {
    return res.status(400).json({ error: parsed.error });
  }
  let exhibition;
  try {
    exhibition = getExhibition(body.exhibitionId);
  } catch {
    return res
      .status(404)
      .json({ error: `Exposition inconnue : ${body.exhibitionId}` });
  }
  res.json(recommendSlot(parsed.visitor, exhibition));
});

// Ne demarre le serveur que si le fichier est execute directement.
const isMain = process.argv[1]?.endsWith("server.ts");
if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(
      `Festival Optimizer API en ecoute sur http://localhost:${port}`,
    );
    console.log("Routes : GET /health, /data, /scenarios, /scenarios/:id");
    console.log("         POST /recommendations, /recommendations/slot");
  });
}
