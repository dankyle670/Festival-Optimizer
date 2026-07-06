/**
 * Interface en ligne de commande.
 *
 * Usage :
 *   npm run cli               -> execute tous les scenarios
 *   npm run cli -- pressee    -> execute un scenario precis
 *   npm run cli -- --list     -> liste les scenarios disponibles
 *   npm run cli -- --json     -> sortie JSON brute (tous les scenarios)
 *
 * L'affichage detaille le parcours recommande, le score de chaque etape avec sa
 * decomposition, les expositions ecartees et les remarques globales : tout est
 * fait pour rendre la recommandation comprehensible et justifiable.
 */

import { recommend, type Recommendation } from "./engine/recommend";
import { fmtScore } from "./engine/scoring";
import { scenarios, getScenario, type Scenario } from "./scenarios/scenarios";

// --- Petit utilitaire de couleurs ANSI (desactive hors terminal) ---
const useColor = process.stdout.isTTY;
const color = (code: string, s: string) =>
  useColor ? `\x1b[${code}m${s}\x1b[0m` : s;
const bold = (s: string) => color("1", s);
const dim = (s: string) => color("2", s);
const cyan = (s: string) => color("36", s);
const green = (s: string) => color("32", s);
const yellow = (s: string) => color("33", s);

function line(char = "-", n = 72): string {
  return char.repeat(n);
}

/** Rend une jauge textuelle d'occupation, ex : [#####-----] 50 %. */
function gauge(ratio: number, width = 10): string {
  const filled = Math.round(ratio * width);
  return `[${"#".repeat(filled)}${"-".repeat(width - filled)}] ${Math.round(ratio * 100)} %`;
}

function renderRecommendation(scenario: Scenario, rec: Recommendation): string {
  const out: string[] = [];
  const v = rec.visitor;

  out.push(bold(cyan(line("="))));
  out.push(bold(cyan(scenario.label)));
  out.push(dim(scenario.focus));
  out.push(bold(cyan(line("="))));
  out.push(
    `Disponibilite : ${v.availability.start}-${v.availability.end}` +
      ` | Budget : ${v.timeBudgetMinutes} min` +
      ` | Aversion foule : ${fmtScore(v.crowdAversion)}` +
      (v.maxVisits ? ` | Max visites : ${v.maxVisits}` : ""),
  );
  out.push("");

  const { steps, skipped, totals } = rec.itinerary;

  if (steps.length === 0) {
    out.push(yellow("Aucune exposition planifiable dans ces contraintes."));
  } else {
    out.push(bold("Parcours recommande :"));
    for (const step of steps) {
      out.push("");
      out.push(
        `  ${green(`${step.order}.`)} ${bold(step.title)}  ` +
          dim(`(${step.venue})`),
      );
      out.push(
        `     Arrivee ${step.arrival} -> ${step.departure}` +
          `  |  trajet ${step.travelMinutes} min  |  visite ${step.visitDuration} min` +
          `  |  ${bold(`score ${fmtScore(step.score.total)}`)}`,
      );
      out.push(
        `     Affluence ${gauge(step.slot.estimatedOccupancy)}` +
          `  (creneau ${step.slot.start}-${step.slot.end})`,
      );
      // Decomposition du score : sous-score x poids = contribution.
      const c = step.score.contributions;
      const s = step.score.subScores;
      const w = step.score.weights;
      out.push(
        dim(
          `     Detail : interet ${fmtScore(s.interest)}x${fmtScore(w.interest)}=${fmtScore(c.interest)}` +
            ` | affluence ${fmtScore(s.crowd)}x${fmtScore(w.crowd)}=${fmtScore(c.crowd)}` +
            ` | popularite ${fmtScore(s.popularity)}x${fmtScore(w.popularity)}=${fmtScore(c.popularity)}`,
        ),
      );
      for (const reason of step.score.reasons) {
        out.push(`       - ${reason}`);
      }
      for (const warn of step.score.warnings) {
        out.push(`       ${yellow("! " + warn)}`);
      }
    }

    out.push("");
    out.push(
      bold("Bilan : ") +
        `${totals.visits} visite(s), ` +
        `${totals.timeUsedMinutes}/${totals.timeBudgetMinutes} min utilises, ` +
        `score moyen ${fmtScore(totals.averageScore)}`,
    );
  }

  if (skipped.length) {
    out.push("");
    out.push(bold("Expositions ecartees :"));
    for (const sk of skipped) {
      out.push(`  - ${sk.title} : ${dim(sk.reason)}`);
    }
  }

  if (rec.notes.length) {
    out.push("");
    out.push(bold("Remarques :"));
    for (const note of rec.notes) {
      out.push(`  ${yellow("*")} ${note}`);
    }
  }

  out.push("");
  return out.join("\n");
}

function runScenario(scenario: Scenario): Recommendation {
  return recommend(scenario.visitor);
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes("--list")) {
    console.log(bold("Scenarios disponibles :"));
    for (const s of scenarios) {
      console.log(`  ${green(s.id.padEnd(12))} ${s.label} - ${dim(s.focus)}`);
    }
    return;
  }

  const asJson = args.includes("--json");
  const idArg = args.find((a) => !a.startsWith("--"));

  const selected = idArg
    ? [getScenario(idArg)].filter((s): s is Scenario => Boolean(s))
    : scenarios;

  if (idArg && selected.length === 0) {
    console.error(
      `Scenario inconnu : "${idArg}". Utilisez --list pour voir les scenarios.`,
    );
    process.exitCode = 1;
    return;
  }

  if (asJson) {
    const payload = selected.map((s) => ({
      scenario: { id: s.id, label: s.label, focus: s.focus },
      recommendation: runScenario(s),
    }));
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(
    bold(cyan("\nFESTIVAL OPTIMIZER - Recommandations de parcours\n")),
  );
  for (const scenario of selected) {
    console.log(renderRecommendation(scenario, runScenario(scenario)));
  }
}

main();
