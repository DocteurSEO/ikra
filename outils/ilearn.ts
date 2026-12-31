// ilearn : mémoire du dossier. Aucune dépendance. bun outils/ilearn.ts <nouveau|ouvrir|preuve|cloturer|paquet>, ou la même chose avec node
import { readFileSync as lire, writeFileSync, renameSync, appendFileSync, existsSync, readdirSync, mkdirSync, rmdirSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";

const R = process.env.ILEARN ?? resolve(import.meta.dirname, "..");
const A = join(R, "apprenant");
const JOUR = 864e5;
const auj = process.env.ILEARN_DATE ?? new Date().toLocaleDateString("sv"); // AAAA-MM-JJ, heure locale
const txt = (p: string) => lire(p, "utf8");
const liste = (p: string) => (existsSync(p) ? readdirSync(p).sort() : []);
const ecrire = (p: string, s: string) => { writeFileSync(p + ".tmp", s); renameSync(p + ".tmp", p); }; // jamais de fichier à moitié écrit
const plus = (j: string, n: number) => new Date(Date.parse(j) + n * JOUR).toISOString().slice(0, 10);
const alertes: string[] = [];

type Preuve = { id: string; t: string; act?: string; comp: string[]; ctx: string; geste: string; res: string; aide: number; pari?: string; min?: number; juge: string; obs: string; ref?: string };
const jour = (p: Preuve) => p.t.slice(0, 10);
const ecart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / JOUR;
const note = (p: Preuve) => p.res !== "question" && p.juge !== "apprenant";

function preuves(): Preuve[] {
  const out: Preuve[] = [];
  for (const f of liste(join(A, "preuves")).filter((f) => f.endsWith(".jsonl")))
    txt(join(A, "preuves", f)).split("\n").forEach((l, i) => {
      if (!l.trim()) return;
      try { out.push(JSON.parse(l)); } catch { alertes.push(`preuves/${f}:${i + 1} illisible, ligne ignorée`); }
    });
  return out.sort((a, b) => (a.t < b.t ? -1 : 1));
}

// Règles de equipe/examinateur.md, rejouées dans l'ordre. Changer une règle recalcule tout l'historique.
export function niveau(ps: Preuve[]) {
  let n = 0, rates = 0, controle = "", serie = 0, der: Preuve | undefined;
  for (const p of ps.filter(note)) {
    const lit = p.geste === "lire";
    if (p.res === "ok") {
      n = Math.max(n, lit || p.aide > 3 ? 1 : 2);
      if (!lit) rates = 0;
      if (p.aide === 0 && (!der || serie === 0 || jour(der) !== jour(p))) serie++;
      if (p.ctx === "controle" && p.aide === 0 && !lit) {
        if (!controle) { controle = jour(p); n = Math.max(n, 3); }
        else if (ecart(controle, jour(p)) >= 21) n = Math.max(n, 4);
        if (n === 4 && p.geste === "reparer") n = 5;
      }
    } else {
      n = Math.max(n, 1); serie = 0;
      if (!lit && ++rates === 2) { n = Math.max(1, n - 1); rates = 0; controle = n >= 3 ? jour(p) : ""; }
    }
    if (p.aide === 5) { n = Math.min(n, 2); controle = ""; }
    der = p;
  }
  return { n, der, revoir: der ? plus(jour(der), [1, 3, 7, 21, 60][Math.min(serie, 4)]) : "" };
}

// Ce qui tient : après avoir travaillé une compétence sous une forme, le premier essai sans aide au moins 3 jours plus tard réussit-il ?
export function retention(ps: Preuve[], forme: (act: string) => string) {
  const out: Record<string, { faites: number; rappels: number; tenus: number }> = {};
  const e = ps.filter(note);
  e.forEach((p, i) => {
    if (!p.act || !["decouverte", "projet"].includes(p.ctx)) return;
    const o = (out[forme(p.act)] ??= { faites: 0, rappels: 0, tenus: 0 });
    o.faites++;
    const suite = e.slice(i + 1).find((q) => ["rappel", "controle"].includes(q.ctx) && ecart(jour(p), jour(q)) >= 3 && q.comp.some((c) => p.comp.includes(c)));
    if (suite) { o.rappels++; if (suite.res === "ok" && suite.aide === 0) o.tenus++; }
  });
  return out;
}

function auto(p: string, contenu: string) {
  const s = txt(p), re = /<!-- auto -->[\s\S]*?<!-- \/auto -->/;
  if (!re.test(s)) return void alertes.push(`${p.slice(R.length + 1)} : bloc auto absent`);
  const neuf = s.replace(re, () => `<!-- auto -->\n${contenu.trim()}\n<!-- /auto -->`);
  if (neuf !== s) ecrire(p, neuf);
}

const NOMS = ["pas vu", "lit", "fait avec aide", "fait seul", "tient", "répare et juge"];
const entete = (s: string, c: string) => s.match(new RegExp(`^${c}: *(.+)$`, "m"))?.[1].trim() ?? "";
function regenerer() {
  const ps = preuves(), resume: string[] = [];
  const connues = new Set<string>(), formes: Record<string, string> = {};
  for (const s of liste(join(A, "sujets"))) {
    const d = join(A, "sujets", s);
    const comps = JSON.parse(txt(join(d, "competences.json"))).map((c: any) => (connues.add(c.id), { ...c, ...niveau(ps.filter((p) => p.comp.includes(c.id))) }));
    const due = comps.filter((c: any) => c.n && c.revoir <= auj).sort((a: any, b: any) => a.n - b.n || (a.revoir < b.revoir ? -1 : 1));
    const lignes = [5, 4, 3, 2, 1, 0].map((n) => [n, comps.filter((c: any) => c.n === n)] as const).filter(([, c]) => c.length)
      .map(([n, c]) => `- **${n} ${NOMS[n]}** : ` + c.map((x: any) => `\`${x.id}\`` + (n === 1 || n === 2 ? ` (${x.der.id} ${x.der.res})` : "")).join(", "));
    const fiches = liste(join(d, "notions")).map((f) => `- [${txt(join(d, "notions", f)).split("\n")[0].replace(/^# /, "")}](notions/${f})`);
    auto(join(d, "index.md"), `${lignes.join("\n")}\n- **À revoir** : ${due.slice(0, 5).map((c: any) => `\`${c.id}\``).join(", ") || "rien"}${due.length > 5 ? ` et ${due.length - 5} autres` : ""}\n\nFiches :\n${fiches.join("\n") || "aucune"}`);
    const acts = liste(join(d, "activites")).filter((f) => f !== "index.md").reverse().map((f) => {
      const cons = join(d, "activites", f, "consigne.md");
      if (!existsSync(cons)) return void alertes.push(`activité ${f} : consigne.md absent`);
      const c = txt(cons), e = entete(c, "ecran"), manque = { quiz: "questions.json", jeu: "page.html" }[e];
      if (!e) alertes.push(`activité ${f} : « ecran » absent de l'en-tête (pratiquer, quiz, jeu, examen, projet ou aucun)`);
      if (manque && !existsSync(join(d, "activites", f, manque))) alertes.push(`activité ${f} : ${manque} absent`);
      if (["pratiquer", "examen", "projet"].includes(e) && !entete(c, "fichier")) alertes.push(`activité ${f} : « fichier » absent de l'en-tête`);
      const faits = ps.filter((p) => p.act === f);
      formes[f] = entete(c, "forme");
      return `- \`${f}\` ${formes[f]}, ${entete(c, "comp")} : ` + (faits.length ? `${faits.length} essai${faits.length > 1 ? "s" : ""}, dernier ${faits.at(-1)!.res} aide ${faits.at(-1)!.aide}` : "à faire");
    }).filter(Boolean);
    if (acts.length) auto(join(d, "activites", "index.md"), acts.slice(0, 40).join("\n") + (acts.length > 40 ? `\n- ${acts.length - 40} plus anciennes : \`ls\` ou \`grep\`` : ""));
    resume.push(`- [${s}](sujets/${s}/index.md) : ` + [5, 4, 3, 2, 1].map((n) => [n, comps.filter((c: any) => c.n === n).length]).filter(([, k]) => k).map(([n, k]) => `${k} au niveau ${n}`).concat(`sur ${comps.length}`).join(", ") + `. À revoir : ${due.slice(0, 3).map((c: any) => `\`${c.id}\``).join(", ") || "rien"}`);
  }
  const sem = ps.filter((p) => p.t.slice(0, 10) > plus(auj, -7));
  resume.push(`- 7 derniers jours : ${sem.length} preuves, ${new Set(sem.map((p) => p.t.slice(0, 10))).size} jours, ${Math.round(sem.reduce((t, p) => t + (p.min ?? 0), 0) / 6) / 10} h`);
  auto(join(A, "index.md"), resume.join("\n"));
  const w = liste(join(A, "widgets")).filter((f) => f !== "index.md").map((f) => JSON.parse(txt(join(A, "widgets", f, "widget.json"))));
  const tient = Object.entries(retention(ps, (a) => formes[a] ?? "inconnue")).sort((a, b) => b[1].rappels - a[1].rappels);
  auto(join(A, "profil.md"), tient.map(([f, o]) => `- ${f} : ${o.faites} fois, ` + (o.rappels < 5 ? `trop tôt pour conclure (${o.rappels} rappel${o.rappels > 1 ? "s" : ""})` : `${o.tenus} rappels réussis sur ${o.rappels}`)).join("\n") || "aucune activité");
  if (existsSync(join(A, "widgets", "index.md"))) auto(join(A, "widgets", "index.md"), w.map((x) => `- \`${x.id}\` : ${x.resume} ${x.raison}`).join("\n") || "aucun");
  for (const p of ps) for (const c of p.comp) if (!connues.has(c)) alertes.push(`preuve ${p.id} : compétence inconnue ${c}`);
  for (const p of ps) if (p.act && !formes[p.act]) alertes.push(`preuve ${p.id} : activité introuvable ${p.act}`);
  return ps;
}

const BUDGET: Record<string, number> = { "AGENTS.md": 800, "apprenant/index.md": 700, "apprenant/profil.md": 600 }; // tokens, octets / 4
function verifier(ps: Preuve[]) {
  const ids = new Set(ps.map((p) => p.id));
  if (ids.size !== ps.length) alertes.push("identifiants de preuve en double");
  const sujets = liste(join(A, "sujets")).flatMap((s) => [`apprenant/sujets/${s}/index.md`, ...liste(join(A, "sujets", s, "notions")).map((f) => `apprenant/sujets/${s}/notions/${f}`)]);
  for (const f of ["AGENTS.md", "apprenant/index.md", "apprenant/profil.md", ...sujets]) {
    const s = txt(join(R, f)), t = Math.round(Buffer.byteLength(s) / 4), max = BUDGET[f] ?? (f.includes("/notions/") ? 400 : 900);
    if (t > max) alertes.push(`${f} : ${t} tokens, budget ${max}. Résume.`);
    for (const [, l] of s.matchAll(/\]\((?!https?:)([^)#]+)\)/g)) if (!existsSync(join(R, dirname(f), l))) alertes.push(`${f} : lien mort ${l}`);
    for (const [ligne, d] of s.matchAll(/^- \[(\d{4}-\d\d-\d\d)\].*$/gm)) {
      if (Date.parse(auj) - Date.parse(d) > 30 * JOUR) alertes.push(`${f} : interprétation du ${d} à revérifier ou retirer`);
      const cite = ligne.match(/\b\d{6}-\d+\b/g) ?? [];
      if (!cite.length) alertes.push(`${f} : interprétation du ${d} sans preuve citée`);
      for (const c of cite) if (!ids.has(c)) alertes.push(`${f} : preuve citée introuvable ${c}`);
    }
  }
}

function baseIntacte() { // muet sans git ; apprenant/ est ignoré par git, donc tout ce qui sort ici est un fichier de base
  const g = spawnSync("git", ["-C", R, "status", "--porcelain", "--untracked-files=all", "--", "."], { encoding: "utf8" });
  if (g.status === 0) for (const l of g.stdout.split("\n").filter(Boolean)) alertes.push(`${l.slice(3)} : fichier de base modifié, déplace ce changement dans apprenant/`);
}

function sousVerrou(fn: () => void) { // mkdir est atomique sur tous les systèmes
  const v = join(A, ".verrou");
  for (let i = 0; ; i++) {
    try { mkdirSync(v); break; } catch { if (i > 100) throw new Error("verrou bloqué : supprime apprenant/.verrou"); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }
  }
  try { fn(); } finally { rmdirSync(v); }
}

function preuve(json: string) {
  const p = JSON.parse(json);
  const faute = !Array.isArray(p.comp) || !p.comp.length ? "comp" : !["ok", "partiel", "echec", "question"].includes(p.res) ? "res" : ![0, 1, 2, 3, 4, 5].includes(p.aide) ? "aide"
    : !["tests", "ia", "externe", "apprenant"].includes(p.juge) ? "juge" : !["decouverte", "projet", "rappel", "controle"].includes(p.ctx) ? "ctx" : !["lire", "faire", "reparer"].includes(p.geste) ? "geste" : !p.obs ? "obs" : "";
  if (faute) throw new Error(`champ invalide : ${faute}`);
  sousVerrou(() => {
    const f = join(A, "preuves", auj.slice(0, 7) + ".jsonl"), pre = auj.slice(2).replaceAll("-", "");
    const n = existsSync(f) ? txt(f).split("\n").filter((l) => l.startsWith(`{"id":"${pre}-`)).length + 1 : 1;
    const t = `${auj}T${new Date().toLocaleTimeString("sv").slice(0, 5)}`;
    appendFileSync(f, JSON.stringify({ id: `${pre}-${n}`, t, ...p }) + "\n");
    console.log(`${pre}-${n}`);
  });
}

const MODELE = (nom: string) => `# ${nom}\n\n<!-- auto -->\n<!-- /auto -->\n`;
function nouveau(sujet: string) { // crée ce qui manque, n'écrase jamais rien
  if (!/^[a-z0-9-]+$/.test(sujet ?? "")) throw new Error("nom de sujet attendu en minuscules, chiffres et tirets : nouveau javascript");
  const d = `sujets/${sujet}`, crees: string[] = [];
  const poser = (f: string, s: string) => { const p = join(A, f); mkdirSync(dirname(p), { recursive: true }); if (!existsSync(p)) { writeFileSync(p, s); crees.push("apprenant/" + f); } };
  mkdirSync(join(A, "preuves"), { recursive: true });
  mkdirSync(join(A, "projets"), { recursive: true });
  poser("index.md", `---\nmaj: ${auj}\nschema: 1\nsujet_actif: ${sujet}\n---\n# État\n**But** : …\n**Projet** : …\n**Rythme** : …\n**Lui parler** : …\n\n## Reprendre ici\n…\n\n## Lecture de l'IA\n\n## Niveau\n<!-- auto -->\n<!-- /auto -->\n`);
  poser("profil.md", "# Profil\n**Qui** : …\n**But** : …\n**Pourquoi ce sujet** : …\n**Cadence réelle** : …\n**Intérêts** : …\n**Risque d'abandon** : …\n\n## Ce qui tient, par forme\n<!-- auto -->\n<!-- /auto -->\n\n## Ce qui marche, ce qui bloque\n\n## Ses consignes, mot pour mot\n");
  poser("widgets/index.md", MODELE("Widgets faits pour lui"));
  poser(`journal/${auj.slice(0, 7)}.md`, `# Journal ${auj.slice(0, 7)}\n`);
  poser(`${d}/index.md`, `# ${sujet}\n**Étape en cours** : … Détail : [programme](programme.md)\n\n## Lecture de l'IA\n\n## Compétences\n<!-- auto -->\n<!-- /auto -->\n`);
  poser(`${d}/programme.md`, "# Programme\n**Livrable final** : …\n\n## Étape 1\n");
  poser(`${d}/competences.json`, "[]\n");
  poser(`${d}/activites/index.md`, MODELE("Activités"));
  console.log(crees.length ? crees.join("\n") : "rien à créer");
}

const verrouSeance = join(A, ".seance.json");
const sujetActif = () => txt(join(A, "index.md")).match(/^sujet_actif: (.+)$/m)![1].trim();
const contexte = () => ["apprenant/index.md", `apprenant/sujets/${sujetActif()}/index.md`];
const montrer = (fs: string[]) => fs.map((f) => `<!-- ${f} -->\n${txt(join(R, f)).trim()}`).join("\n\n");

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "nouveau") nouveau(arg);
  else if (cmd && !existsSync(join(A, "index.md"))) console.log("Premier lancement : lis equipe/coach.md, puis lance « nouveau <sujet> ».");
  else if (cmd === "preuve") preuve(arg);
  else if (cmd === "ouvrir") {
    if (existsSync(verrouSeance) && Date.now() - statSync(verrouSeance).mtimeMs < 4 * 36e5) console.log(`ATTENTION : une séance est déjà ouverte (${txt(verrouSeance)}). Demande à l'apprenant avant d'écrire.`);
    writeFileSync(verrouSeance, JSON.stringify({ depuis: new Date().toISOString() }));
    regenerer();
    console.log(montrer(contexte()));
  } else if (cmd === "cloturer") {
    verifier(regenerer());
    baseIntacte();
    rmSync(verrouSeance, { force: true });
    console.log(alertes.length ? alertes.map((a) => "- " + a).join("\n") : "OK");
    process.exit(alertes.length ? 1 : 0);
  } else if (cmd === "paquet") {
    console.log(`Tu n'as pas accès aux fichiers. Voici le nécessaire. À la fin, rends deux blocs : les lignes de preuve en JSONL, puis le nouveau texte de la section « Reprendre ici ».\n\n${montrer(["AGENTS.md", "equipe/tuteur.md", ...contexte()])}`);
  } else console.log("nouveau <sujet> | ouvrir | preuve '<json>' | cloturer | paquet");
}
