// L'accueil dans un vrai Chrome, sur trois apprenants inventés : vide, jour 1, trois mois. bun outils/essai-progres.ts [dossier de captures]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const CHROME = process.env.CHROME ?? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
if (!CHROME) { console.log("Chrome introuvable : essai sauté. Indique-le avec CHROME=/chemin."); process.exit(0); }
const ici = import.meta.dirname, captures = process.argv[2], PORT = 5110, CDP = 10110, U = `http://127.0.0.1:${PORT}`, AUJ = "2026-12-31", T = mkdtempSync(join(tmpdir(), "ikra-progres-"));
const dodo = (ms: number) => new Promise((r) => setTimeout(r, ms)), ok = (t: string) => console.log("ok  " + t);
const jusqua = async (nom: string, f: () => any, ms = 8000) => { const t = Date.now(); let der: any; for (;;) { try { const v = await f(); if (v) return v; } catch (e) { der = e; } if (Date.now() - t > ms) throw Error(`délai : ${nom}${der ? " / " + der.message : ""}`); await dodo(25); } };

// ---------- Trois apprenants ----------
const jour = (n: number) => new Date(Date.parse(AUJ) - n * 864e5).toISOString().slice(0, 10);
const NOMS = ["Convertir un prix saisi en nombre", "Parcourir une liste", "Écrire une fonction", "Lire un message d'erreur", "Modifier la page", "Réagir à un clic", "Ranger des données", "Filtrer une liste", "Enregistrer dans le navigateur", "Attendre une réponse", "Lire une API", "Gérer une panne", "Découper en modules", "Écrire un test", "Mettre en ligne", "Mesurer la vitesse"];
let n = 0;
const preuve = (d: number, c: number, o = {}) => ({ id: `e-${++n}`, t: `${jour(d)}T19:00`, comp: [`js.${c}`], ctx: "projet", geste: "faire", res: "ok", aide: 1, juge: "tests", obs: "essai", ...o });
function apprenant(nom: string, o: { comps?: number; preuves?: any[]; objectifs?: any[]; fichiers?: Record<string, string> } = {}) {
  const D = join(T, nom), A = join(D, "apprenant"), poser = (f: string, s: string) => { mkdirSync(dirname(join(A, f)), { recursive: true }); writeFileSync(join(A, f), s); }; mkdirSync(A, { recursive: true });
  if (!o.comps) return D;
  poser("index.md", `---\nsujet_actif: javascript\n---\n# Lina, état\n**But** : vendre ses pains en ligne. **Projet** : la page de commande de la boulangerie. **Rythme** : deux séances\n\n## Reprendre ici\nLe panier, fonction \`total\`.\n\n## Niveau\n<!-- auto -->\n<!-- /auto -->\n`);
  poser("sujets/javascript/index.md", "# JavaScript\n**Étape en cours** : 2/5, le panier calcule un total juste. Détail : [programme](programme.md)\n");
  poser("sujets/javascript/competences.json", JSON.stringify(NOMS.slice(0, o.comps).map((nom, i) => ({ id: `js.${i}`, nom, etape: 1 }))));
  poser("sujets/javascript/activites/261231-total-du-panier/consigne.md", "---\ntitre: Le total du panier\nforme: exercice\ncomp: js.1\necran: aucun\n---\nFais.\n");
  poser("objectifs.json", JSON.stringify(o.objectifs ?? []));
  for (const p of o.preuves ?? []) { const f = join(A, "preuves", p.t.slice(0, 7) + ".jsonl"); mkdirSync(dirname(f), { recursive: true }); appendFileSync(f, JSON.stringify(p) + "\n"); }
  for (const [f, t] of Object.entries(o.fichiers ?? {})) poser(f, t);
  return D;
}
const lina = (id: string, titre: string, cree: number, date: number, ...conditions: any[]) => ({ id, titre, cree: jour(cree), date: jour(date), conditions });
const premier = (cree: number, date: number) => lina("total-juste", "Le panier de Sami affiche un total juste", cree, date, { texte: "Convertir un prix saisi en nombre", comp: "js.0", niveau: 2 }, { texte: "Additionner tous les articles, sans aide", comp: "js.1", niveau: 3 }, { texte: "Sami vérifie trois commandes", juge: "externe" });
const solide = (c: number, d: number) => [preuve(d, c), preuve(d - 7, c, { ctx: "controle", aide: 0 }), preuve(d - 30, c, { ctx: "controle", aide: 0 })];
const ETATS: Record<string, string> = {
  vide: apprenant("vide"),
  jour1: apprenant("jour1", { comps: 3, objectifs: [premier(0, -21)], preuves: [preuve(0, 0, { ctx: "decouverte", aide: 2 })] }),
  "trois-mois": apprenant("trois-mois", {
    comps: 16, fichiers: { "compagnon.json": '{"nom":"Datte"}', "fetes.json": JSON.stringify({ "total-juste": jour(55) }) },
    objectifs: [premier(90, 60), lina("commandes", "Dix clients commandent en ligne sans appeler", 40, -10, { texte: "Attendre la réponse du serveur, sans aide", comp: "js.9", niveau: 3 }, { texte: "La page tient quand le réseau tombe", comp: "js.11", niveau: 2 }, { texte: "Une vraie cliente commande seule", juge: "externe", comp: "js.10" })],
    preuves: [...[0, 1, 2, 3, 4, 5].flatMap((c) => solide(c, 88 - c * 3)), preuve(56, 1, { juge: "externe" }), ...[6, 7, 8, 9].flatMap((c) => solide(c, 50 - c).slice(0, 2)), preuve(8, 10), preuve(5, 11, { aide: 3 }), preuve(1, 9, { ctx: "controle", aide: 0 }), preuve(1, 12, { geste: "lire" }), preuve(0, 12, { aide: 2 })],
  }),
};

// ---------- Le serveur et le navigateur ----------
let serveur: ReturnType<typeof spawn> | undefined; const fin = (c?: ReturnType<typeof spawn>) => new Promise<any>((r) => { if (!c || c.exitCode !== null) return r(0); c.on("exit", r); c.kill(); });
const servir = async (etat: string) => { await fin(serveur); serveur = spawn(process.execPath, [join(ici, "ui.ts")], { env: { ...process.env, IKRA: ETATS[etat], IKRA_DATE: AUJ, PORT: String(PORT) }, stdio: "ignore" }); await jusqua("serveur", async () => (await fetch(U + "/progres")).ok); return join(ETATS[etat], "apprenant"); };
const chrome = spawn(CHROME, ["--headless=new", "--use-mock-keychain", `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(T, "chrome")}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const source = readFileSync(join(ici, "page.js"), "utf8"), contrat = /progres:/.test(source), erreurs: string[] = [];
async function onglet() { // CDP nu, comme essai-chrome.ts
  const cible = await (await fetch(`http://127.0.0.1:${CDP}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let k = 0; const att = new Map<number, any>(), cdp = (method: string, params = {}) => new Promise<any>((r) => { att.set(++k, r); ws.send(JSON.stringify({ id: k, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); att.get(d.id)?.(d);
    if (d.method === "Runtime.exceptionThrown") erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    // Tant que page.js ne fournit pas le contrat commun, on le lui ajoute ici, au vol.
    if (d.method === "Fetch.requestPaused") cdp("Fetch.fulfillRequest", { requestId: d.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/javascript" }, { name: "Cross-Origin-Embedder-Policy", value: "require-corp" }], body: Buffer.from(source.replace("    ouvrir: (a)", `    progres: () => fetch("/progres").then((r) => r.json()), feter: (t) => { window.dit = t; },\n    ouvrir: (a)`)).toString("base64") }); };
  const js = async (expression: string) => { const { result: r, error } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (error || r.exceptionDetails) throw Error(error?.message ?? r.exceptionDetails.exception?.description); return r.result.value; };
  await cdp("Runtime.enable"); await cdp("Page.enable"); if (!contrat) await cdp("Fetch.enable", { patterns: [{ urlPattern: "*/page.js" }] });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `window.fetes=[];const f0=window.fetch;window.fetch=async(...a)=>{const r=await f0(...a);if(a[0]==="/fete")fetes.push(...await r.clone().json());return r}` });
  const media = (theme: string, calme = "no-preference") => cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: calme }] });
  const taille = (width: number, height: number) => cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  const aller = async () => { await cdp("Page.navigate", { url: U }); await jusqua("accueil", () => js(`!!window.pret && !!document.querySelector(".pas") && !!document.querySelector(".compagnon svg")`)); await dodo(400); };
  const photo = async (nom: string) => { if (!captures) return; await dodo(200); mkdirSync(captures, { recursive: true }); const { result } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); writeFileSync(join(captures, nom + ".png"), Buffer.from(result.data, "base64")); };
  await media("light"); await taille(1280, 860); return { js, aller, photo, media, taille, cdp };
}
const texte = (o: any) => o.js(`document.querySelector("main").innerText`), clic = (o: any, t: string) => jusqua("bouton " + t, () => o.js(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith(${JSON.stringify(t)})&&b.checkVisibility());b?.click();return !!b})()`));

let code = 0;
try {
  await jusqua("Chrome", async () => (await fetch(`http://127.0.0.1:${CDP}/json`)).ok); const o = await onglet();

  let A = await servir("vide"); await o.aller(); let t = await texte(o);
  assert.match(t, /tu apprends en fabriquant/); assert.match(t, /Copier «\sbonjour\s»/); assert.doesNotMatch(t, /\b0\b|undefined|null|NaN/); await o.photo("vide"); ok("vide : un accueil, une seule action, aucun zéro");
  await o.js(`(()=>{const i=document.querySelector("#nom-compagnon");i.value="<b>Zed</b>";i.form.requestSubmit()})()`); await jusqua("nom écrit", () => readFileSync(join(A, "compagnon.json"), "utf8").includes("Zed"));
  await o.aller(); assert.match(await texte(o), /<b>Zed<\/b>, tout petit fennec/); ok("compagnon nommé, gardé après rechargement, balises inertes");
  await clic(o, "Masquer"); await jusqua("masqué", () => JSON.parse(readFileSync(join(A, "compagnon.json"), "utf8")).masque === true); await o.aller(); assert.equal(await o.js(`document.querySelector(".compagnon").checkVisibility()`), false); await o.photo("compagnon-masque"); await clic(o, "Afficher"); await jusqua("revenu", () => o.js(`document.querySelector(".compagnon").checkVisibility()`)); ok("compagnon masqué puis rappelé");

  A = await servir("jour1"); await o.aller(); t = await texte(o);
  assert.match(t, /Le panier de Sami affiche un total juste/); assert.match(t, /Convertir un prix saisi en nombre, prouvé le 31 décembre/); assert.match(t, /Le total du panier/); assert.doesNotMatch(t, /\b0\b|undefined|null|NaN/); await o.photo("jour1"); await o.media("dark"); await o.photo("jour1-sombre"); await o.media("light");
  await clic(o, "Le total du panier"); await jusqua("activité ouverte", () => readFileSync(join(A, "ecran.json"), "utf8").includes("261231-total-du-panier")); ok("jour 1 : un fait vrai, le prochain pas s'ouvre d'un clic");

  A = await servir("trois-mois"); await o.aller(); t = await texte(o); assert.match(t, /Dix clients/); assert.match(t, /Datte, grand fennec/); assert.deepEqual(await o.js("fetes"), []); await o.photo("trois-mois"); await o.taille(390, 844); await o.photo("trois-mois-mobile"); await o.taille(1280, 860); ok("trois mois : objectif en cours, aucune fête rejouée");
  const o2 = await onglet(); await o2.aller();
  appendFileSync(join(A, "preuves", AUJ.slice(0, 7) + ".jsonl"), JSON.stringify(preuve(0, 10, { juge: "externe" })) + "\n");
  const fetes = async () => [...await o.js("fetes"), ...await o2.js("fetes")]; await jusqua("fête", async () => (await fetes()).length || (await o.cdp("Page.bringToFront"), 0)); await dodo(500); assert.equal((await fetes()).length, 1); if (!contrat) assert.deepEqual([await o.js("window.dit"), await o2.js("window.dit")].filter(Boolean), ["Objectif accompli : Dix clients commandent en ligne sans appeler"]); ok("objectif accompli pendant que deux onglets sont ouverts : une seule fête");
  await jusqua("affiché", async () => /Objectif accompli le 31 décembre/.test(await texte(o))); await o.photo("accompli");
  await servir("trois-mois"); await o.aller(); assert.deepEqual(await o.js("fetes"), []); ok("atelier relancé, page rechargée : la fête ne revient pas");
  await o.media("light", "reduce"); await o.aller(); assert.equal(await o.js(`document.getAnimations().length`), 0); ok("mouvement réduit : rien ne bouge");
  assert.deepEqual(erreurs.filter((e) => !e.includes("Failed to fetch")), []); ok("aucune erreur JavaScript, hors arrêts voulus du serveur");
} catch (e: any) { code = 1; console.error("RATÉ  " + e.message, erreurs); } finally { await Promise.all([fin(serveur), fin(chrome)]); rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(code); }
