// bun test, ou node --test outils/ilearn.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { niveau, retention } from "./ilearn.ts";
import { confine, entete } from "./ui.ts";

const RACINE = join(import.meta.dirname, ".."), SCRIPT = join(RACINE, "outils/ilearn.ts");
const p = (j: string, res = "ok", aide = 0, o = {}) => ({ t: j + "T19:00", res, aide, juge: "ia", ctx: "controle", geste: "faire", comp: ["x"], ...o }) as any;
const env = (d: string) => ({ ...process.env, ILEARN: d, ILEARN_DATE: "2026-12-31" });
const lance = (d: string, ...a: string[]) => spawnSync(process.execPath, [SCRIPT, ...a], { env: env(d), encoding: "utf8" });
const PREUVE = { act: "261231-essai", comp: ["js.async"], ctx: "controle", geste: "faire", res: "ok", aide: 0, juge: "tests", obs: "y" };
function dossier() {
  const d = mkdtempSync(join(tmpdir(), "ilearn-")); cpSync(join(RACINE, "AGENTS.md"), join(d, "AGENTS.md"));
  assert.match(lance(d, "ouvrir").stdout, /Premier lancement/);
  assert.match(lance(d, "nouveau", "javascript").stdout, /competences\.json/);
  const s = join(d, "apprenant/sujets/javascript");
  writeFileSync(join(s, "competences.json"), '[{"id":"js.async","nom":"Attendre","prerequis":[],"etape":1}]');
  mkdirSync(join(s, "activites/261231-essai")); writeFileSync(join(s, "activites/261231-essai/consigne.md"), "---\ntitre: Essai\nforme: oral\ncomp: js.async\necran: aucun\n---\nFais.\n");
  return d;
}

test("le niveau se déduit des preuves", () => {
  const n = (...ps: any[]) => niveau(ps).n, a = p("2026-11-01"), b = p("2026-11-25");
  assert.equal(n(), 0);
  assert.equal(n(p("2026-11-01", "ok", 0, { geste: "lire" })), 1); // un QCM parfait ne dépasse pas « lit »
  assert.equal(n(p("2026-11-01", "ok", 0, { ctx: "projet" })), 2); // réussir en projet ne suffit pas
  assert.equal(n(a), 3);
  assert.equal(n(a, p("2026-11-10")), 3); // 21 jours exigés
  assert.equal(n(a, b), 4);
  assert.equal(n(a, b, p("2026-11-26", "ok", 0, { geste: "reparer" })), 5);
  assert.equal(n(a, b, p("2026-11-26", "echec")), 4);
  assert.equal(n(a, b, p("2026-11-26", "echec"), p("2026-11-27", "partiel", 1)), 3); // deux ratés de suite
  assert.equal(n(a, p("2026-11-02", "ok", 5, { ctx: "projet" })), 2); // solution donnée
  assert.equal(n(p("2026-11-01", "ok", 0, { juge: "apprenant" })), 0); // se déclarer bon ne compte pas
});

test("ce qui tient se mesure au premier rappel, 3 jours plus tard au moins", () => {
  const jeu = p("2026-11-01", "ok", 0, { ctx: "decouverte", act: "j" }), r = (...s: any[]) => retention([jeu, ...s], () => "jeu").jeu;
  assert.deepEqual(r(p("2026-11-02")), { faites: 1, rappels: 0, tenus: 0 });
  assert.deepEqual(r(p("2026-11-02"), p("2026-11-05")), { faites: 1, rappels: 1, tenus: 1 });
  assert.deepEqual(r(p("2026-11-05", "ok", 2)), { faites: 1, rappels: 1, tenus: 0 });
});

test("vingt écritures simultanées : aucune perte, aucun doublon", async () => {
  const d = dossier();
  await Promise.all(Array.from({ length: 20 }, () => new Promise((ok) => spawn(process.execPath, [SCRIPT, "preuve", JSON.stringify(PREUVE)], { env: env(d), stdio: "ignore" }).on("exit", ok))));
  const ids = readFileSync(join(d, "apprenant/preuves/2026-12.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).id);
  assert.equal(ids.length, 20); assert.equal(new Set(ids).size, 20);
});

test("cloturer recalcule les index et signale ce qui a dérivé", () => {
  const d = dossier(), idx = join(d, "apprenant/index.md");
  assert.equal(lance(d, "preuve", JSON.stringify(PREUVE)).stdout.trim(), "261231-1");
  assert.equal(lance(d, "cloturer").stdout.trim(), "OK");
  assert.match(readFileSync(idx, "utf8"), /1 au niveau 3, sur 1/);
  assert.equal(lance(d, "nouveau", "javascript").stdout.trim(), "rien à créer"); // n'écrase jamais
  const c = join(d, "apprenant/sujets/javascript/activites/261231-essai/consigne.md"); writeFileSync(c, readFileSync(c, "utf8").replace("aucun", "jeu"));
  assert.match(lance(d, "cloturer").stdout, /page\.html absent/); // une activité impossible à afficher est signalée
  appendFileSync(join(d, "apprenant/preuves/2026-12.jsonl"), '{"id":"261231-2","t":\n');
  appendFileSync(idx, "\n- [2026-11-02] vieille idée (preuves : 261101-9) [x](rien.md)\n");
  const s = lance(d, "cloturer").stdout;
  for (const m of ["illisible", "à revérifier", "introuvable 261101-9", "lien mort rien.md"]) assert.ok(s.includes(m), m);
});

test("une preuve ou un sujet invalide est refusé", () => {
  const d = dossier();
  assert.notEqual(lance(d, "preuve", JSON.stringify({ ...PREUVE, res: "super" })).status, 0);
  assert.notEqual(lance(d, "nouveau", "../evasion").status, 0);
});

test("l'atelier reste dans le dossier et lit l'en-tête d'une consigne", () => {
  const d = mkdtempSync(join(tmpdir(), "ilearn-"));
  for (const f of ["../x", "a/../../x", "/../x"]) assert.throws(() => confine(d, f));
  assert.deepEqual(entete("---\ntitre: A : b\npari: true\nindices: 0\n---\nx: 1"), { titre: "A : b", pari: true, indices: 0 });
});
