// L'atelier : un serveur local, deux origines. bun outils/ui.ts [demo|attends], ou la même chose avec node.
//  127.0.0.1:4310  l'interface, seule à pouvoir lire et écrire dans apprenant/
//  localhost:4311  le code de l'apprenant et les activités, sans aucun accès au dossier
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, watch, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { feter, progres } from "./ikra.ts";

const OUTILS = import.meta.dirname, [cmd, arg] = process.argv.slice(2);
const racine = () => { // la démo travaille sur une copie : rien n'est modifié
  if (cmd !== "demo") return process.env.IKRA ?? join(OUTILS, "..");
  process.env.IKRA_DATE ??= "2026-12-31"; // les faits de l'exemple sont datés
  const d = mkdtempSync(join(tmpdir(), "ikra-demo-")); cpSync(join(OUTILS, "../exemple"), d, { recursive: true }); return d;
};
const brut = join(racine(), "apprenant"); mkdirSync(brut, { recursive: true });
const BASE = realpathSync(brut);
const txt = (p: string) => readFileSync(p, "utf8"), json = (p: string) => JSON.parse(txt(p));
const ecrire = (p: string, s: string | Buffer) => { mkdirSync(dirname(p), { recursive: true }); rmSync(p + ".tmp", { force: true }); writeFileSync(p + ".tmp", s, { flag: "wx" }); renameSync(p + ".tmp", p); }; // wx : un lien déjà posé sous ce nom n'est jamais suivi
const version = (p: string) => (existsSync(p) ? createHash("sha1").update(readFileSync(p)).digest("hex").slice(0, 12) : "0");

/** Frontière : refuse tout ce qui sort de `base`, liens symboliques compris. */
export function confine(base: string, demande: string) {
  const p = resolve(base, "." + sep + demande); let parent = p;
  while (!lstatSync(parent, { throwIfNoEntry: false })) parent = dirname(parent); // lstat voit aussi un lien vers un fichier qui n'existe pas encore
  const reel = realpathSync(parent);
  if (!(p.startsWith(base + sep) && (reel === base || reel.startsWith(base + sep)))) throw new Error("chemin interdit : " + demande);
  return p;
}
const abs = (p: string) => confine(BASE, p);

// ---------- Écran : ecran.json + en-tête de consigne.md + manifestes ----------
const dossier = (act?: string) => { const m = act?.match(/^([\w-]+)\/([\w-]+)$/); return m ? `sujets/${m[1]}/activites/${m[2]}` : ""; };
const valeur = (v: string) => (v === "true" ? true : v === "false" ? false : /^-?\d+$/.test(v) ? Number(v) : v.replace(/^"(.*)"$/, "$1"));
export function entete(s: string) { // des lignes « clé: valeur », volontairement pas du YAML complet
  const m = s.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return Object.fromEntries((m?.[1] ?? "").split(/\r?\n/).map((l) => l.match(/^(\w+) *: *(.+?) *$/)).filter((x) => !!x).map((x) => [x[1], valeur(x[2])])) as Record<string, any>;
}
const lieuWidget = (id: string) => [join(BASE, "widgets", id), join(OUTILS, "widgets", id)].find((d) => /^[\w-]+$/.test(id) && existsSync(join(d, "widget.json")));
const lieuEcran = (id: string) => [join(BASE, "ecrans", id + ".json"), join(OUTILS, "ecrans", id + ".json")].find((f) => /^[\w-]+$/.test(id) && existsSync(f));

export function ecran() {
  const erreurs: string[] = []; let e: any = { ecran: "accueil" }, tete: any = {}, modele: any = {};
  try { if (existsSync(abs("ecran.json"))) e = json(abs("ecran.json")); } catch (x: any) { return { erreurs: ["ecran.json illisible : " + x.message], colonnes: [] }; }
  const d = dossier(e.activite);
  if (e.activite) try { tete = entete(txt(abs(d + "/consigne.md"))); } catch { erreurs.push(`activité « ${e.activite} » introuvable (attendu : sujet/dossier)`); }
  const nom = e.ecran ?? (e.colonnes ? "" : tete.ecran ?? "pratiquer");
  if (nom) { const f = lieuEcran(String(nom)); if (f) modele = json(f); else erreurs.push(`écran « ${nom} » inconnu`); }
  const communs: any = { ...modele, ...e, ...tete, dossier: d };
  const colonnes = (e.colonnes ?? modele.colonnes ?? []).map((c: any[]) => c.map((w) => {
    const o = typeof w === "string" ? { widget: w } : w, id = String(o.widget), ou = lieuWidget(id), params: any = {}; let m: any;
    try { if (!ou) throw Error("ce widget n'existe pas"); m = json(join(ou, "widget.json")); } catch (x: any) { return { widget: id, titre: id, params, ecrit: [], raccourcis: {}, panne: (ou ? "widget.json illisible, " : "") + x.message }; } // il occupe sa place, ses voisins vivent
    for (const [k, r] of Object.entries<any>(m.params ?? {})) {
      params[k] = o[k] ?? communs[k] ?? r.defaut;
      if (typeof params[k] === "string" && params[k].startsWith("./")) params[k] = d + params[k].slice(1); // fichier rangé dans l'activité
      if (r.requis && (params[k] == null || params[k] === "")) erreurs.push(`${o.widget} : réglage « ${k} » manquant`);
    }
    const ecrit = (m.ecrit ?? []).map((t: string) => t.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? "?")).filter((t: string) => !t.includes("?"));
    return { widget: id, titre: m.titre ?? id, params, ecrit, raccourcis: m.raccourcis ?? {} };
  }).filter(Boolean));
  if (colonnes.flat().length > 4) erreurs.push("quatre widgets au plus par écran");
  return { nom, titre: e.titre ?? tete.titre ?? modele.titre ?? "", largeurs: e.largeurs ?? modele.largeurs, activite: e.activite, colonnes, erreurs };
}
function activites() {
  const s = join(BASE, "sujets"), out: any[] = [];
  for (const sujet of existsSync(s) ? readdirSync(s) : []) {
    const a = join(s, sujet, "activites");
    for (const id of existsSync(a) ? readdirSync(a) : []) if (existsSync(join(a, id, "consigne.md"))) { const t = entete(txt(join(a, id, "consigne.md"))); out.push({ activite: `${sujet}/${id}`, sujet, titre: t.titre ?? id, forme: t.forme ?? "", ecran: t.ecran ?? "", id }); }
  }
  return out.sort((x, y) => (x.id < y.id ? 1 : -1)).slice(0, 12);
}

// ---------- Trace de l'activité, résumée pour l'IA dans en-cours.md ----------
function noter({ activite, ...ev }: any) { // l'activité vient du widget : l'écran a pu changer pendant une exécution
  const d = dossier(activite); if (!d || !existsSync(abs(d + "/consigne.md"))) return;
  const f = abs(d + "/trace.jsonl"); appendFileSync(f, JSON.stringify({ t: new Date().toISOString(), ...ev }) + "\n");
  const ls = txt(f).trim().split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }), de = (x: string) => ls.filter((l) => l.ev === x);
  const court = (s: any) => String(s ?? "").replace(/\s+/g, " ").slice(0, 300), ex = de("execution"), v = de("verification").at(-1), r = de("resultat").at(-1), q = de("reponse");
  const signal = ls.findLast((l) => ["fini", "bloque"].includes(l.ev)), actif = signal && ls.at(-1) === signal;
  if (ecran().activite !== activite) return; // une fin tardive ne masque pas l'activité affichée
  ecrire(abs("en-cours.md"), [`# En cours : ${entete(txt(abs(d + "/consigne.md"))).titre ?? activite}`, `- Activité : ${activite}`, `- Signal : ${actif ? signal.ev : "travaille"} (${ls.at(-1).t})`,
    `- Exécutions : ${ex.length}, ratées : ${ex.filter((l) => !l.ok).length}`, `- Dernière erreur : ${court(ex.findLast((l) => !l.ok)?.erreur) || "aucune"}`,
    `- Tests : ${v ? (v.ok ? "réussis" : "ratés, " + court(v.erreur)) : "pas lancés"}`, `- Indices ouverts : ${Math.max(0, ...de("indice").map((l) => l.n))}`,
    ...(q.length ? [`- Réponses : ${q.map((l) => `n°${l.n} ${l.ok == null ? "à lire dans reponse.md" : l.ok ? "juste" : "fausse"} (${l.certitude ?? "sans pari"})`).slice(-10).join(" ; ")}`] : []),
    ...(r ? [`- Résultat ${r.widget === "page" ? "annoncé par la page (preuve faible, à vérifier)" : `du widget « ${r.widget} »`} : ${court(JSON.stringify(r.donnees))}`] : [])].join("\n") + "\n");
}

// ---------- Service ----------
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".md": "text/plain" };
const ISOLATION = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" };
type R = ServerResponse;
const rendre = (r: R, code: number, corps: string | Buffer = "", h = {}) => { r.writeHead(code, { "Content-Type": "text/plain; charset=utf-8", ...ISOLATION, ...h }); r.end(corps); };
const enJson = (r: R, o: any) => rendre(r, 200, JSON.stringify(o), { "Content-Type": "application/json" });
const fichier = (r: R, p: string, h = {}) => (existsSync(p) && statSync(p).isFile() ? rendre(r, 200, readFileSync(p), { "Content-Type": (TYPES[extname(p)] ?? "application/octet-stream") + (/html|js|css|md/.test(extname(p)) ? "; charset=utf-8" : ""), ...h }) : rendre(r, 404, "introuvable"));
const paquet = (base: string, p: string) => (existsSync(base) ? confine(realpathSync(base), p) : base); // pas installé : introuvable, quel que soit le chemin demandé
const corps = async (q: IncomingMessage, max = 2e6) => { const m: Buffer[] = []; let n = 0; for await (const c of q) { n += c.length; if (n > max) throw new Error("trop long"); m.push(c); } return Buffer.concat(m); };

const permis = new Set(["interface.json", "compagnon.json"]); // plus ce que déclarent les écrans déjà montrés : une réponse tapée juste avant un changement d'écran arrive après lui
function interfaceUi(port: number, execution: string) {
  const moi = `http://127.0.0.1:${port}`, abonnes = new Set<R>();
  const surveiller = () => watch(BASE, { recursive: true }, (_, f) => { for (const a of abonnes) a.write(`data: ${JSON.stringify(String(f ?? "").replaceAll("\\", "/"))}\n\n`); });
  const CSP = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; frame-src ${execution}; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
  const serveur = createServer(async (q, r) => {
    r.setHeader("Cross-Origin-Resource-Policy", "same-origin"); // aucun autre site ne peut inclure ces réponses
    try {
      const u = new URL(q.url!, moi), p = decodeURIComponent(u.pathname), f = u.searchParams.get("f") ?? "", o = q.headers.origin;
      // Host : contre le détournement DNS. Origin : contre un autre site, ou le code de l'apprenant.
      if (q.headers.host === `localhost:${port}` && q.method === "GET" && p === "/") { r.writeHead(302, { Location: moi }); return void r.end(); } // adresse tapée de mémoire
      if (q.headers.host !== `127.0.0.1:${port}`) return rendre(r, 403, "hôte refusé");
      if (o ? o !== moi : q.method !== "GET") return rendre(r, 403, "origine refusée");
      if (q.method === "GET") {
        if (p === "/") return fichier(r, join(OUTILS, "page.html"), { "Content-Security-Policy": CSP });
        if (p === "/page.js" || p === "/page.css" || p === "/logo.svg") return fichier(r, join(OUTILS, p));
        if (p === "/interface.css") return existsSync(abs("interface.css")) ? fichier(r, abs("interface.css")) : rendre(r, 200, "", { "Content-Type": "text/css" });
        if (p.startsWith("/lib/")) return fichier(r, paquet(join(OUTILS, "node_modules"), p.slice(5)));
        const w = p.match(/^\/widgets\/([\w-]+)\/widget\.js$/); if (w) return fichier(r, join(lieuWidget(w[1]) ?? OUTILS, "widget.js"));
        if (p === "/ecran") { const e = ecran(); for (const w of e.colonnes.flat() as any[]) w.ecrit.forEach((x: string) => permis.add(x)); return enJson(r, { ...e, execution }); }
        if (p === "/activites") return enJson(r, activites());
        if (p === "/progres") return enJson(r, progres(BASE, activites()));
        if (p === "/lire") { const a = abs(f); return enJson(r, { texte: existsSync(a) ? txt(a) : "", existe: existsSync(a), version: version(a) }); }
        if (p === "/flux") { r.writeHead(200, { ...ISOLATION, "Content-Type": "text/event-stream" }); r.write(": ok\n\n"); abonnes.add(r); return void q.on("close", () => abonnes.delete(r)); }
      } else if (q.method === "POST") {
        const b = await corps(q);
        if (p === "/fete") return enJson(r, feter(BASE)); // les objectifs tout juste accomplis, rendus une seule fois
        if (p === "/noter") { if (b.length > 20000) return rendre(r, 413, "trop long"); noter(JSON.parse(b.toString())); return rendre(r, 200, "ok"); }
        if (p === "/ouvrir") { const a = b.toString(); if (a && !existsSync(abs(dossier(a) + "/consigne.md"))) return rendre(r, 400, "activité inconnue"); ecrire(abs("ecran.json"), JSON.stringify(a ? { activite: a } : { ecran: "accueil" }) + "\n"); return rendre(r, 200, "ok"); }
        if (p === "/ecrire") {
          if (!permis.has(f) && !ecran().colonnes.flat().some((w: any) => w.ecrit.includes(f))) return rendre(r, 403, "fichier non déclaré dans « ecrit »");
          const a = abs(f), avant = version(a), conflit = avant !== "0" && avant !== u.searchParams.get("v");
          if (conflit) ecrire(a + ".autre-version", readFileSync(a)); // l'IA a écrit entre-temps : on garde les deux
          ecrire(a, b); return enJson(r, { version: version(a), conflit });
        }
      }
      rendre(r, 404, "introuvable");
    } catch (x: any) { r.headersSent ? r.end() : rendre(r, 400, x.message); }
  });
  return serveur.once("listening", surveiller);
}
function executionUi(port: number) {
  const moi = `http://localhost:${port}`, parent = `http://127.0.0.1:${port - 1}`;
  const NM = join(OUTILS, "langages");
  const MOTEURS: Record<string, string> = { python: join(NM, "python/node_modules/pyodide"), clang: join(NM, "c/node_modules/@yowasp/clang/gen"), wasi: join(NM, "c/node_modules/@bjorn3/browser_wasi_shim/dist") };
  const CODE = `default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors ${parent}`;
  const ACTIVITE = `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' ${moi}/lib/; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors ${parent}`;
  return createServer((q, r) => {
    r.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    try {
      const p = decodeURIComponent(new URL(q.url!, moi).pathname);
      if (q.headers.host !== `localhost:${port}`) return rendre(r, 403, "hôte refusé");
      if (q.method !== "GET") return rendre(r, 405);
      const a = p.match(/^\/activite\/([\w-]+\/[\w-]+)$/); // seule page.html sort du dossier de l'apprenant
      if (a) return fichier(r, abs(dossier(a[1]) + "/page.html"), { "Content-Security-Policy": ACTIVITE });
      if (p.startsWith("/lib/")) return fichier(r, paquet(join(OUTILS, "node_modules/three/build"), p.slice(5)), { "Access-Control-Allow-Origin": "*" });
      const m = p.match(/^\/moteurs\/(\w+)\/(.+)$/); if (m && MOTEURS[m[1]]) return fichier(r, paquet(MOTEURS[m[1]], m[2]), { "Content-Security-Policy": CODE });
      if (p === "/" || p === "/ouvrier.js") return fichier(r, join(OUTILS, "execution", p === "/" ? "index.html" : p), { "Content-Security-Policy": CODE });
      rendre(r, 404, "introuvable");
    } catch (x: any) { rendre(r, 400, x.message); }
  });
}
const ecouter = (s: ReturnType<typeof createServer>, port: number) => new Promise<boolean>((ok) => { s.once("error", () => ok(false)); s.listen(port, "127.0.0.1", () => ok(true)); });

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  if (cmd === "attends") { // l'IA attend « fini » ou « je bloque », 100 s au plus
    const f = join(BASE, "en-cours.md"), date = () => (existsSync(f) ? statSync(f).mtimeMs : 0), t0 = date(), fin = Date.now() + 1000 * Number(arg ?? 100);
    const recu = () => date() > t0 && /Signal : (fini|bloque)/.test(txt(f)), dire = (o: any) => ecrire(join(BASE, "ia.json"), JSON.stringify(o)); // l'atelier montre que l'IA attend, puis qu'elle a reçu
    dire({ attend: fin }); while (Date.now() < fin && !recu()) await new Promise((r) => setTimeout(r, 300));
    dire(recu() ? { recu: Date.now() } : {}); console.log(existsSync(f) ? txt(f) : "Rien encore."); process.exit(0);
  }
  for (let port = Number(process.env.PORT ?? 4310), i = 0; ; port += 10) {
    const b = executionUi(port + 1), a = interfaceUi(port, `http://localhost:${port + 1}`);
    if (await ecouter(b, port + 1)) { if (await ecouter(a, port)) { console.log(`Atelier ouvert : http://127.0.0.1:${port}${cmd === "demo" ? "  (démo, sur une copie)" : ""}`); break; } b.close(); }
    if (++i === 10) { console.error("Aucun port libre entre 4310 et 4401."); process.exit(1); }
  }
}
