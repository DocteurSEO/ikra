// ikra : mémoire du dossier. Aucune dépendance. bun outils/ikra.ts <nouveau|ouvrir|preuve|cloturer|paquet>, ou la même chose avec node
import { readFileSync as lire, writeFileSync, renameSync, appendFileSync, existsSync, readdirSync, mkdirSync, rmdirSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";

const R = process.env.IKRA ?? resolve(import.meta.dirname, "..");
const A = join(R, "apprenant");
const JOUR = 864e5;
const aujourdhui = () => process.env.IKRA_DATE ?? new Date().toLocaleDateString("sv"); // AAAA-MM-JJ, heure locale
const auj = aujourdhui();
const txt = (p: string) => lire(p, "utf8");
const liste = (p: string) => (existsSync(p) ? readdirSync(p).filter((f) => !f.startsWith(".")).sort() : []);
const ecrire = (p: string, s: string) => { rmSync(p + ".tmp", { force: true }); writeFileSync(p + ".tmp", s, { flag: "wx" }); renameSync(p + ".tmp", p); }; // jamais de fichier à moitié écrit, jamais à travers un lien
const plus = (j: string, n: number) => new Date(Date.parse(j) + n * JOUR).toISOString().slice(0, 10);
const alertes: string[] = [];

type Preuve = { id: string; t: string; act?: string; comp: string[]; ctx: string; geste: string; res: string; aide: number; pari?: string; min?: number; juge: string; obs: string; ref?: string };
const jour = (p: Preuve) => p.t.slice(0, 10);
const ecart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / JOUR;
const note = (p: Preuve) => p.res !== "question" && p.juge !== "apprenant";
const fait = (p: Preuve) => p.res === "ok" && p.geste !== "lire" && p.aide <= 3; // produit par lui, au pire avec un indice 3

function preuves(a = A, dire = alertes): Preuve[] {
  const out: Preuve[] = [];
  for (const f of liste(join(a, "preuves")).filter((f) => f.endsWith(".jsonl")))
    txt(join(a, "preuves", f)).split("\n").forEach((l, i) => {
      if (!l.trim()) return;
      try { const p = JSON.parse(l); if (!Array.isArray(p.comp) || isNaN(Date.parse(p.t.slice(0, 10)))) throw 0; out.push(p); } catch { dire.push(`preuves/${f}:${i + 1} illisible, ligne ignorée`); }
    });
  return out.sort((a, b) => (a.t < b.t ? -1 : 1));
}

// Règles de equipe/examinateur.md, rejouées dans l'ordre. Changer une règle recalcule tout l'historique.
export function niveau(ps: Preuve[]) {
  let n = 0, rates = 0, controle = "", serie = 0, der: Preuve | undefined;
  const depuis: Record<number, string> = {}; // premier jour où chaque niveau a été atteint : un fait, il ne se perd pas
  for (const p of ps.filter(note)) {
    const lit = p.geste === "lire";
    if (p.res === "ok") {
      n = Math.max(n, fait(p) ? 2 : 1);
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
    for (let k = n; k && !depuis[k]; k--) depuis[k] = jour(p);
  }
  return { n, der, depuis, revoir: der ? plus(jour(der), [1, 3, 7, 21, 60][Math.min(serie, 4)]) : "" };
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
  if (!existsSync(p)) return void alertes.push(`${p.slice(R.length + 1)} absent : « nouveau <sujet> » recrée ce qui manque, sans rien écraser`);
  const s = txt(p), re = /<!-- auto -->[\s\S]*?<!-- \/auto -->/;
  if (!re.test(s)) return void alertes.push(`${p.slice(R.length + 1)} : bloc auto absent`);
  const neuf = s.replace(re, () => `<!-- auto -->\n${contenu.trim()}\n<!-- /auto -->`);
  if (neuf !== s) ecrire(p, neuf);
}

// Les compétences d'un sujet avec leur niveau, et celles à revoir, la plus fragile d'abord.
const competences = (a: string, s: string, ps: Preuve[]): any[] => JSON.parse(txt(join(a, "sujets", s, "competences.json"))).map((c: any) => {
  if (!c?.id) throw new Error(`sujets/${s}/competences.json : compétence sans id`);
  return { ...c, ...niveau(ps.filter((p) => p.comp.includes(c.id))) };
});
const dues = (cs: any[], auj: string) => cs.filter((c) => c.n && c.revoir <= auj).sort((a, b) => a.n - b.n || (a.revoir < b.revoir ? -1 : 1));

const NOMS = ["pas vu", "lit", "fait avec aide", "fait seul", "tient", "répare et juge"];
const DIT = ["pas encore vu", "tu sais le lire", "tu le fais avec un peu d'aide", "tu le fais sans aide", "tu t'en souviens des semaines après", "tu sais le réparer et en juger"]; // la même chose, dite à l'apprenant
const entete = (s: string, c: string) => s.match(new RegExp(`^${c}: *(.+)$`, "m"))?.[1].trim() ?? "";
function regenerer() {
  const ps = preuves(), resume: string[] = [];
  const connues = new Set<string>(), formes: Record<string, string> = {};
  for (const s of liste(join(A, "sujets"))) {
    const d = join(A, "sujets", s);
    const comps = competences(A, s, ps), due = dues(comps, auj);
    comps.forEach((c) => connues.add(c.id));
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
  const { objectif: o, erreurs } = progres(A);
  if (o) resume.unshift(`- Objectif « ${o.titre} » : ` + (o.accompli ? `accompli le ${o.accompli}, le suivant est à fixer` : `${o.etapes.filter((e) => e.fait).length} étapes sur ${o.etapes.length}${o.date && `, pour le ${o.date}`}`));
  alertes.push(...erreurs);
  auto(join(A, "index.md"), resume.join("\n"));
  const w = liste(join(A, "widgets")).filter((f) => f !== "index.md").map((f) => JSON.parse(txt(join(A, "widgets", f, "widget.json"))));
  const tient = Object.entries(retention(ps, (a) => formes[a] ?? "inconnue")).sort((a, b) => b[1].rappels - a[1].rappels);
  auto(join(A, "profil.md"), tient.map(([f, o]) => `- ${f} : ${o.faites} fois, ` + (o.rappels < 5 ? `trop tôt pour conclure (${o.rappels} rappel${o.rappels > 1 ? "s" : ""})` : `${o.tenus} rappels réussis sur ${o.rappels}`)).join("\n") || "aucune activité");
  if (existsSync(join(A, "widgets", "index.md"))) auto(join(A, "widgets", "index.md"), w.map((x) => `- \`${x.id}\` : ${x.resume} ${x.raison}`).join("\n") || "aucun");
  for (const p of ps) for (const c of p.comp) if (!connues.has(c)) alertes.push(`preuve ${p.id} : compétence inconnue ${c}`);
  for (const p of ps) if (p.act && !formes[p.act]) alertes.push(`preuve ${p.id} : activité introuvable ${p.act}`);
  return ps;
}

// ---------- Tableau de bord : tout vient des preuves, rien n'est stocké sauf les fêtes déjà vues ----------
type Etape = { texte: string; fait: string | null };
type Objectif = { id: string; titre: string; cree: string; date: string; etapes: Etape[]; accompli: string | null };
type Activite = { id: string; activite: string; titre: string };
const lu = (p: string) => (existsSync(p) ? txt(p) : "");
const objet = (p: string) => { try { return Object(JSON.parse(lu(p))); } catch { return {}; } };

// objectifs.json, écrit par le coach. Une condition avec « niveau » : la compétence l'a atteint. Sinon : une réussite, depuis « cree », qui correspond à act, comp et juge.
function objectifs(a: string, comps: any[], ps: Preuve[], erreurs: string[]): Objectif[] {
  let l: any = []; const vus = new Set<string>(), date = (d: any) => (/^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) ? d : "");
  try { l = JSON.parse(lu(join(a, "objectifs.json")) || "[]"); } catch { l = null; }
  if (!Array.isArray(l)) { erreurs.push("objectifs.json illisible : une liste est attendue"); return []; }
  return l.flatMap((o) => {
    const dire = (m: string) => { erreurs.push(`objectif « ${o?.titre ?? o?.id ?? "?"} » : ${m}`); };
    if (!o?.id || !o.titre || !Array.isArray(o.conditions) || !o.conditions.length) { dire("id, titre et au moins une condition sont attendus"); return []; }
    if (vus.has(o.id)) dire("id déjà pris"); vus.add(o.id);
    const cree = date(o.cree), etapes = o.conditions.map((c: any): Etape => {
      const comp = comps.find((k) => k.id === c?.comp);
      if (c?.comp ? !comp : c?.niveau || !(c?.act || c?.juge)) dire(c?.comp ? `compétence inconnue ${c.comp}` : `condition « ${c?.texte} » invérifiable, ajoute comp et niveau, act ou juge`);
      const p = c?.niveau || !(c?.act || c?.juge || comp) ? null : ps.find((p) => note(p) && fait(p) && jour(p) >= cree && (!c.act || p.act === c.act) && (!c.juge || p.juge === c.juge) && (!c.comp || p.comp.includes(c.comp)));
      if (c?.act && !p) { // une étape que rien ne pourra jamais prouver
        const s = liste(join(a, "sujets")).find((s) => existsSync(join(a, "sujets", s, "activites", c.act, "consigne.md")));
        if (!s) dire(`activité inconnue ${c.act}`);
        else if (entete(lu(join(a, "sujets", s, "activites", c.act, "consigne.md")), "geste") === "lire") dire(`« ${c.act} » fait lire ou choisir, ça ne prouve pas une étape : vise une activité où il fait ou répare`);
      }
      return { texte: String(c?.texte ?? comp?.nom ?? "…"), fait: (c?.niveau ? comp?.depuis[c.niveau] : p && jour(p)) ?? null };
    });
    if (!cree || !date(o.date)) dire("« cree » et « date » s'écrivent AAAA-MM-JJ");
    const accompli = etapes.every((e: Etape) => e.fait) ? etapes.map((e: Etape) => e.fait).sort().at(-1) : null;
    if (accompli && accompli < cree) dire("déjà atteint avant d'être fixé, vise plus loin");
    return [{ id: String(o.id), titre: String(o.titre), cree, date: date(o.date), etapes, accompli }];
  });
}

const PALIERS = [1, 3, 8, 15]; // le compagnon grandit à ce nombre de compétences prouvées
/** Tout ce que l'accueil affiche. `a` : le dossier apprenant, absent ou à moitié rempli compris. `acts` : ses activités, la plus récente d'abord. */
export function progres(a: string, acts: Activite[] = [], auj = aujourdhui()) {
  const erreurs: string[] = [], ps = preuves(a, []), index = lu(join(a, "index.md")), sujets = liste(join(a, "sujets"));
  const comps = sujets.flatMap((s) => {
    if (!existsSync(join(a, "sujets", s, "competences.json"))) return [];
    try { return competences(a, s, ps).map((c) => ({ ...c, nom: c.nom ?? c.id, sujet: s })); } catch { erreurs.push(`sujets/${s}/competences.json illisible`); return []; }
  });
  const champ = (s: string, c: string) => (s.match(new RegExp(`\\*\\*${c}\\*\\*[ \u00a0]*:(.*?)(?=\\*\\*[^*\\n]+\\*\\*[ \u00a0]*:|$)`, "m"))?.[1] ?? "").split(/Détail\s*:/)[0].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().replace(/^…$/, "");
  const actif = entete(index, "sujet_actif") || sujets[0] || "";
  const objs = objectifs(a, comps, ps, erreurs), accomplis = objs.filter((o) => o.accompli).sort((x, y) => (x.accompli! < y.accompli! ? 1 : -1));
  const objectif = objs.find((o) => !o.accompli) ?? accomplis[0] ?? null, vues = objet(join(a, "fetes.json"));
  const gagnes = comps.filter((c) => c.n && c.depuis[c.n] > plus(auj, -14)).map((c) => ({ comp: c.id, nom: c.nom, niveau: c.n, dit: DIT[c.n], le: c.depuis[c.n] })).sort((x, y) => (x.le < y.le ? 1 : -1)).slice(0, 5);
  const rappels = dues(comps, auj).map((c) => ({ comp: c.id, nom: c.nom, niveau: c.n, depuis: c.revoir }));

  // Prochain pas : une activité à ouvrir, sinon une phrase à dire à l'IA.
  const der = ps.at(-1), veille = der ? jour(der).slice(2).replaceAll("-", "") : "";
  const pret = acts.filter((x) => x.id.slice(0, 6) >= veille && !ps.some((p) => p.act === x.id)).at(-1), rate = der && der.res !== "ok" && acts.find((x) => x.id === der.act);
  const manque = objectif?.etapes.find((e) => !e.fait);
  const suite: { raison: string; activite?: string; titre?: string; dire?: string } = pret ? { raison: "prete", activite: pret.activite, titre: pret.titre }
    : rate ? { raison: "reprise", activite: rate.activite, titre: rate.titre }
    : rappels.length ? { raison: "rappel", dire: `Fais-moi réviser : ${rappels.slice(0, 3).map((r) => r.nom).join(", ")}.` }
    : manque ? { raison: "etape", dire: `Prépare-moi de quoi avancer sur : ${manque.texte}` }
    : index ? { raison: "objectif", dire: objectif ? "Fixons mon prochain objectif." : "Fixons mon premier objectif." } : { raison: "bienvenue", dire: "bonjour" };

  const prouvees = comps.filter((c) => c.depuis[2]).length, stade = PALIERS.filter((n) => prouvees >= n).length, c = objet(join(a, "compagnon.json")); // depuis : il ne rétrécit jamais
  const humeur = accomplis[0]?.accompli! >= plus(auj, -2) ? "fete" : gagnes[0]?.le >= plus(auj, -1) ? "fier" : !der ? "curieux" : ecart(jour(der), auj) > 7 ? "retrouvailles" : ["echec", "partiel"].includes(der.res) ? "tetu" : "content";
  return {
    auj, but: champ(index, "But"), projet: champ(index, "Projet"), sujet: actif, etape: champ(lu(join(a, "sujets", actif, "index.md")), "Étape en cours"),
    objectif, accomplis: accomplis.map(({ id, titre, accompli }) => ({ id, titre, accompli })),
    feter: accomplis.filter((o) => !vues[o.id] && o.accompli! >= o.cree).map(({ id, titre }) => ({ id, titre })),
    niveaux: [5, 4, 3, 2, 1, 0].map((n) => ({ n, nom: NOMS[n], dit: DIT[n], comps: comps.filter((c) => c.n === n).map((c) => ({ id: c.id, nom: c.nom, sujet: c.sujet })) })),
    gagnes, rappels, suite, compagnon: { nom: String(c.nom ?? ""), masque: c.masque === true, stade, prouvees, prochain: PALIERS[stade] ?? null, humeur }, erreurs,
  };
}
/** Rend les objectifs à fêter et les marque vus dans le même geste : une seule fête, même avec deux onglets. */
export function feter(a: string) {
  const l = progres(a).feter, f = join(a, "fetes.json");
  if (l.length) ecrire(f, JSON.stringify({ ...objet(f), ...Object.fromEntries(l.map((o) => [o.id, aujourdhui()])) }) + "\n");
  return l;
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
  for (const o of progres(A).feter) console.log(`Objectif accompli : ${o.titre}. Affiche l'accueil pour le fêter.`);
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
  poser("objectifs.json", "[]\n");
  poser(`journal/${auj.slice(0, 7)}.md`, `# Journal ${auj.slice(0, 7)}\n`);
  poser(`${d}/index.md`, `# ${sujet}\n**Étape en cours** : … Détail : [programme](programme.md)\n\n## Lecture de l'IA\n\n## Compétences\n<!-- auto -->\n<!-- /auto -->\n`);
  poser(`${d}/programme.md`, "# Programme\n**Livrable final** : …\n\n## Étape 1\n");
  poser(`${d}/competences.json`, "[]\n");
  poser(`${d}/activites/index.md`, MODELE("Activités"));
  console.log(crees.length ? crees.join("\n") : "rien à créer");
}

const verrouSeance = join(A, ".seance.json");
const sujetActif = () => entete(txt(join(A, "index.md")), "sujet_actif");
const contexte = () => ["apprenant/index.md", `apprenant/sujets/${sujetActif()}/index.md`];
const montrer = (fs: string[]) => fs.map((f) => `<!-- ${f} -->\n${txt(join(R, f)).trim()}`).join("\n\n");
// Un fichier effacé ou renommé doit donner une phrase utile, pas un plantage.
const manquants = () => ["index.md", "profil.md", ...[...new Set([sujetActif() || "<sujet_actif, ligne absente de index.md>", ...liste(join(A, "sujets"))])].flatMap((s) => ["index.md", "competences.json"].map((f) => `sujets/${s}/${f}`))].filter((f) => !existsSync(join(A, f)));

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "nouveau") nouveau(arg);
  else if (cmd && !existsSync(join(A, "index.md"))) console.log("Premier lancement : lis equipe/coach.md, puis lance « nouveau <sujet> ».");
  else if (cmd === "preuve") preuve(arg);
  else if (["ouvrir", "cloturer", "paquet"].includes(cmd) && manquants().length) { console.log(manquants().map((f) => `- apprenant/${f} absent`).join("\n") + "\n« nouveau <sujet> » recrée ce qui manque, sans rien écraser."); process.exit(1); }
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
