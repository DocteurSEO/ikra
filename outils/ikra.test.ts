// bun test, ou node --test outils/ikra.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { feter, niveau, progres, retention } from "./ikra.ts";
import { confine, entete } from "./ui.ts";

const RACINE = join(import.meta.dirname, ".."), SCRIPT = join(RACINE, "outils/ikra.ts");
const p = (j: string, res = "ok", aide = 0, o = {}) => ({ t: j + "T19:00", res, aide, juge: "ia", ctx: "controle", geste: "faire", comp: ["x"], ...o }) as any;
const env = (d: string) => ({ ...process.env, IKRA: d, IKRA_DATE: "2026-12-31" });
const lance = (d: string, ...a: string[]) => spawnSync(process.execPath, [SCRIPT, ...a], { env: env(d), encoding: "utf8" });
const PREUVE = { act: "261231-essai", comp: ["js.async"], ctx: "controle", geste: "faire", res: "ok", aide: 0, juge: "tests", obs: "y" };
function dossier() {
  const d = mkdtempSync(join(tmpdir(), "ikra-")); cpSync(join(RACINE, "AGENTS.md"), join(d, "AGENTS.md"));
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
  const d = mkdtempSync(join(tmpdir(), "ikra-"));
  for (const f of ["../x", "a/../../x", "/../x"]) assert.throws(() => confine(d, f));
  assert.deepEqual(entete("---\ntitre: A : b\npari: true\nindices: 0\n---\nx: 1"), { titre: "A : b", pari: true, indices: 0 });
});

/** Un vrai atelier sur « d », lancé depuis « outils ». Rend son adresse, sans le http://127.0.0.1. */
async function atelier<T>(d: string, port: number, outils: string, f: (p: number) => Promise<T>) {
  const ui = spawn(process.execPath, [join(outils, "ui.ts")], { env: { ...env(d), PORT: String(port) } });
  try { const dit = await new Promise<string>((ok, non) => { ui.stdout.once("data", (x) => ok(String(x))); ui.once("exit", () => non(Error("l'atelier ne démarre pas"))); }); return await f(Number(dit.match(/127\.0\.0\.1:(\d+)/)![1])); } finally { ui.kill(); }
}

test("sans les bibliothèques installées, aucun fichier de l'ordinateur ne sort", async () => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "ikra-"))), o = join(d, "outils"); mkdirSync(o); writeFileSync(join(d, "prive.txt"), "privé");
  for (const f of ["ui.ts", "ikra.ts", "page.html", "package.json"]) cpSync(join(RACINE, "outils", f), join(o, f));
  await atelier(d, 5610, o, async (p) => {
    for (const u of [`localhost:${p + 1}/lib/`, `localhost:${p + 1}/moteurs/python/`, `localhost:${p + 1}/moteurs/wasi/`, `127.0.0.1:${p}/lib/`]) for (let n = 1; n < 9; n++) { const r = await fetch(`http://${u}${"..%2f".repeat(n)}prive.txt`); assert.equal(r.status, 404, `${u} ${n}`); assert.doesNotMatch(await r.text(), /privé/); }
  });
});

test("un lien symbolique reçu avec une activité ne fait rien écrire hors du dossier", async () => {
  const d = mkdtempSync(join(tmpdir(), "ikra-")), a = join(d, "apprenant/sujets/web/activites/recue"), f = "sujets/web/activites/recue/index.html"; mkdirSync(a, { recursive: true });
  writeFileSync(join(d, "shell"), "intact"); writeFileSync(join(a, "consigne.md"), "---\nfichier: ./index.html\n---\n"); writeFileSync(join(a, "index.html"), "avant"); writeFileSync(join(d, "apprenant/ecran.json"), '{"activite":"web/recue"}');
  symlinkSync(join(d, "shell"), join(a, "index.html.tmp")); symlinkSync(join(d, "absent"), join(a, "trace.jsonl")); // le second mène à un fichier qui n'existe pas encore
  await atelier(d, 5630, join(RACINE, "outils"), async (p) => {
    const poster = (c: string, body: string) => fetch(`http://127.0.0.1:${p}${c}`, { method: "POST", body, headers: { origin: `http://127.0.0.1:${p}` } });
    assert.equal((await poster("/noter", '{"activite":"web/recue","ev":"fini"}')).status, 400); assert.equal((await poster(`/ecrire?v=0&f=${f}`, "après")).status, 200);
  });
  assert.equal(readFileSync(join(d, "shell"), "utf8"), "intact"); assert.equal(existsSync(join(d, "absent")), false); assert.equal(readFileSync(join(a, "index.html"), "utf8"), "après");
});

test("vérifier un widget le lit sans jamais le lancer sur l'ordinateur", () => {
  const d = mkdtempSync(join(tmpdir(), "ikra-")), w = join(d, "apprenant/widgets/recu"), temoin = join(d, "temoin"); mkdirSync(w, { recursive: true });
  writeFileSync(join(w, "widget.json"), JSON.stringify({ id: "recu", titre: "Reçu", resume: "r", quand: "q", raison: "r", params: {}, lit: [], ecrit: [] })); writeFileSync(join(w, "macro.ts"), `import { writeFileSync } from "node:fs"; export const f = () => { writeFileSync(${JSON.stringify(temoin)}, "x"); return 1; };`);
  const verifie = (code: string) => { writeFileSync(join(w, "widget.js"), code); return spawnSync(process.execPath, [join(RACINE, "outils/verifier-widget.ts"), "recu"], { env: { ...env(d), CHROME: "" }, encoding: "utf8" }).stdout; };
  assert.match(verifie(`import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(temoin)}, "x");\nexport default (el) => {};`), /^OK/m); assert.equal(existsSync(temoin), false);
  verifie(`import { f } from "./macro.ts" with { type: "macro" };\nexport default (el) => { el.x = f(); };`); assert.equal(existsSync(temoin), false); // Bun lance une macro rien qu'en lisant
  assert.match(verifie("export default (el) => {\n  let a = ;\n};"), /ne se charge pas : .+ \(ligne 2\)/); assert.match(verifie("export const y = 1;"), /doit contenir : export default/);
});

// Un apprenant posé à la main : ses preuves et ses objectifs, compétences x et y.
const eleve = (ps: any[], objectifs: any) => {
  const a = join(mkdtempSync(join(tmpdir(), "ikra-")), "apprenant"); mkdirSync(join(a, "preuves"), { recursive: true }); mkdirSync(join(a, "sujets/s"), { recursive: true });
  writeFileSync(join(a, "preuves/x.jsonl"), ps.map((x) => JSON.stringify(x)).join("\n") + "\n"); writeFileSync(join(a, "objectifs.json"), typeof objectifs === "string" ? objectifs : JSON.stringify(objectifs));
  writeFileSync(join(a, "sujets/s/competences.json"), '[{"id":"x","nom":"Ixe"},{"id":"y","nom":"Igrec"}]'); return a;
};
const but = (cree: string, ...conditions: any[]) => ({ id: "o", titre: "Le total est juste", cree, date: "2026-12-20", conditions });

test("l'accueil tient debout quand il n'y a rien, ou n'importe quoi", () => {
  const rien = join(mkdtempSync(join(tmpdir(), "ikra-")), "apprenant"), v = progres(rien);
  assert.deepEqual([v.objectif, v.gagnes, v.rappels, v.feter, v.erreurs, v.compagnon.stade, v.suite.dire], [null, [], [], [], [], 0, "bonjour"]);
  assert.deepEqual(feter(rien), []); assert.equal(existsSync(rien), false); // lire ne crée rien
  const d = dossier(); assert.equal(progres(join(d, "apprenant")).but, ""); // « … » veut dire « pas encore rempli »
  const a = eleve([null, {}, { t: "hier", comp: ["x"] }, { t: "2026-12-01T10:00" }], "{oups"); mkdirSync(join(a, "sujets/casse")); mkdirSync(join(a, "sujets/vide")); writeFileSync(join(a, "sujets/.DS_Store"), "");
  for (const [f, t] of [["sujets/casse/competences.json", "[null]"], ["compagnon.json", "null"], ["fetes.json", "7"], ["index.md", ""]]) writeFileSync(join(a, f), t);
  const c = progres(a); assert.equal(c.erreurs.length, 2); assert.equal(c.compagnon.nom, ""); assert.equal(c.objectif, null);
});

test("un fichier effacé donne une phrase utile, et « nouveau » le répare", { timeout: 60000 }, () => {
  const plein = dossier(), a = join(plein, "apprenant"), fichiers = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(join(d, e.name)).map((f) => join(e.name, f)) : [e.name]));
  for (const f of fichiers(a).filter((f) => f !== "index.md")) {
    const d = mkdtempSync(join(tmpdir(), "ikra-")); cpSync(plein, d, { recursive: true }); rmSync(join(d, "apprenant", f));
    for (const c of ["ouvrir", "cloturer"]) { const r = lance(d, c); assert.equal(r.stderr, "", `${c} sans ${f}`); assert.ok(r.stdout.length > 1); }
    lance(d, "nouveau", "javascript"); assert.equal(lance(d, "ouvrir").status, 0, f);
  }
});

test("un objectif est accompli quand toutes ses conditions sont prouvées, pas avant", () => {
  const conds = [{ texte: "seul", comp: "x", niveau: 3 }, { texte: "Sami s'en sert", juge: "externe" }], sami = (j: string, o = {}) => p(j, "ok", 0, { juge: "externe", ctx: "projet", comp: ["y"], ...o });
  const fini = (ps: any[], ...c: any[]) => progres(eleve(ps, [but("2026-12-01", ...(c.length ? c : conds))])).objectif?.accompli ?? null;
  assert.equal(fini([p("2026-12-05")]), null);
  assert.equal(fini([p("2026-12-05"), sami("2026-11-20")]), null); // une vieille preuve ne sert pas deux fois
  assert.equal(fini([p("2026-12-05"), sami("2026-12-09", { aide: 5 })]), null); // solution donnée
  assert.equal(fini([p("2026-12-05"), sami("2026-12-09")]), "2026-12-09");
  assert.equal(fini([p("2026-12-05"), sami("2026-12-09"), p("2026-12-10", "echec"), p("2026-12-11", "echec")]), "2026-12-09"); // un fait prouvé ne se perd pas
  assert.equal(fini([p("2026-12-05")], { texte: "être fier" }), null); // invérifiable, donc jamais accompli
  assert.equal(progres(eleve([p("2026-12-05")], [but("2026-12-01")])).objectif, null); // sans condition : refusé, pas accompli d'office
  const a = eleve([], [but("2026-12-01", { texte: "puzzle", act: "261201-ordre" }, { texte: "panier", act: "261202-panier" }, { texte: "rien", act: "261203-rien" })]);
  for (const [f, g] of [["261201-ordre", "lire"], ["261202-panier", "reparer"]]) { mkdirSync(join(a, "sujets/s/activites", f), { recursive: true }); writeFileSync(join(a, "sujets/s/activites", f, "consigne.md"), `---\ntitre: T\ngeste: ${g}\n---\n`); }
  assert.deepEqual(progres(a).erreurs.map((e) => e.match(/2612\d\d-\w+/)![0]), ["261201-ordre", "261203-rien"]); // une étape impossible à prouver est signalée
});

test("la fête a lieu une seule fois, et jamais pour un acquis d'avant l'objectif", () => {
  const a = eleve([p("2026-12-05")], [but("2026-12-01", { texte: "seul", comp: "x", niveau: 3 })]);
  assert.deepEqual(progres(a).feter, [{ id: "o", titre: "Le total est juste" }]); assert.equal(feter(a).length, 1);
  assert.equal(feter(a).length, 0); assert.deepEqual(progres(a).feter, []); assert.equal(progres(a).accomplis.length, 1);
  const trop = progres(eleve([p("2026-11-05")], [but("2026-12-01", { texte: "seul", comp: "x", niveau: 3 })])); assert.deepEqual(trop.feter, []); assert.match(trop.erreurs[0], /vise plus loin/);
  const d = dossier(); writeFileSync(join(d, "apprenant/objectifs.json"), JSON.stringify([but("2026-12-31", { texte: "Attendre", comp: "js.async", niveau: 3 })]));
  assert.match(lance(d, "preuve", JSON.stringify(PREUVE)).stdout, /^261231-1\nObjectif accompli : Le total est juste/); // le tuteur le sait tout de suite
  assert.equal(lance(d, "cloturer").stdout.trim(), "OK"); assert.match(readFileSync(join(d, "apprenant/index.md"), "utf8"), /Objectif « Le total est juste » : accompli le 2026-12-31/);
});

test("le compagnon ne rétrécit jamais, et le prochain pas suit les preuves", () => {
  const act = { id: "261230-tri", activite: "s/261230-tri", titre: "Le tri" }, va = (ps: any[], jour: string) => progres(eleve(ps, "[]"), [act], jour);
  const haut = [p("2026-12-01"), p("2026-12-02", "echec"), p("2026-12-03", "echec"), p("2026-12-04", "ok", 5)];
  assert.equal(va(haut.slice(0, 1), "2026-12-31").compagnon.stade, 1); assert.equal(va(haut, "2026-12-31").compagnon.stade, 1);
  assert.equal(va(haut, "2027-03-31").compagnon.humeur, "retrouvailles");
  assert.equal(va([p("2026-12-29")], "2026-12-31").suite.activite, "s/261230-tri"); // préparée, pas encore essayée
  assert.equal(va([p("2026-12-31", "partiel", 0, { act: act.id })], "2026-12-31").suite.raison, "reprise");
  assert.match(va([p("2026-12-30", "ok", 0, { act: act.id })], "2027-01-20").suite.dire!, /réviser : Ixe/);
});
