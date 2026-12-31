// Vérifie un widget avant de l'afficher : bun outils/verifier-widget.ts <id> [sujet/activité] ["touches"], ou la même chose avec node.
// Touches : "1770 Tab Enter ArrowRight*20 Mod+Enter". Un autre mot est tapé tel quel, « _ » vaut une espace. Départ : le premier champ à remplir, sinon le premier bouton.
// Manifeste, module, écrans qui le citent, puis essai réel dans Chrome sur une copie : l'écran de l'apprenant ne bouge pas.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const OUTILS = import.meta.dirname, R = process.env.IKRA ?? join(OUTILS, ".."), A = join(R, "apprenant"), [id = "", activite, touches = ""] = process.argv.slice(2);
const fautes: string[] = [], conseils: string[] = [], txt = (p: string) => readFileSync(p, "utf8"), liste = (d: string) => (existsSync(d) ? readdirSync(d).filter((f) => !f.startsWith(".")).sort() : []);
const json = (p: string, nom: string) => { try { return JSON.parse(txt(p)); } catch (e: any) { fautes.push(`${nom} n'est pas du JSON valide : ${e.message}. Cherche une virgule en trop, un guillemet oublié ou un commentaire.`); } };
const lieu = (w: string) => [join(A, "widgets", w), join(OUTILS, "widgets", w)].find((d) => /^[\w-]+$/.test(w) && existsSync(d));
const connus = [...new Set([join(A, "widgets"), join(OUTILS, "widgets")].flatMap(liste).filter((w) => w !== "index.md"))];
const ou = lieu(id);
if (!ou) { console.log(`${id ? `Widget « ${id} » introuvable. ` : ""}Usage : bun outils/verifier-widget.ts <id> [sujet/activité] ["touches"]\nWidgets existants : ${connus.join(", ")}\nPour en créer un : copie outils/widgets/modele/ vers apprenant/widgets/<id>/, puis change « id ».`); process.exit(1); }

// ---------- 1. Le manifeste ----------
const fm = join(ou, "widget.json"), m: any = existsSync(fm) ? json(fm, "widget.json") : void fautes.push("widget.json est absent.");
const params = Object.keys(m?.params ?? {}), notes = Object.keys(m?.note ?? {});
if (m) {
  if (m.id !== id) fautes.push(`widget.json : « id » vaut « ${m.id} » mais le dossier s'appelle « ${id} ». Mets le même nom.`);
  for (const c of ["titre", "resume", "quand", ...(ou.startsWith(A) ? ["raison"] : [])]) if (typeof m[c] !== "string" || !m[c]) fautes.push(`widget.json : « ${c} » manque.`);
  for (const [k, r] of Object.entries<any>(m.params ?? {})) {
    if (!r || typeof r !== "object" || !("requis" in r || "defaut" in r)) fautes.push(`widget.json : le réglage « ${k} » doit dire "requis": true, ou donner un "defaut".`);
    else if (!r.aide) conseils.push(`widget.json : le réglage « ${k} » n'a pas d'« aide ». Le prochain agent devra deviner.`);
  }
  for (const c of ["lit", "ecrit"]) for (const f of [m[c] ?? []].flat()) {
    for (const [, k] of String(f).matchAll(/\{(\w+)\}/g)) if (!params.includes(k)) fautes.push(`widget.json : « ${c} » cite {${k}}, qui n'est pas dans « params ».`);
    if (c === "ecrit" && !/^\{(\w+)\}/.test(f)) fautes.push(`widget.json : « ecrit » doit commencer par un réglage, comme {dossier}/reponse.md. Un widget n'écrit ni preuve, ni index, ni profil.`);
  }
  for (const [t, action] of Object.entries<any>(m.raccourcis ?? {})) if (!/^(Mod\+(Enter|[a-z0-9.,/])|F\d+|Escape)$/.test(t)) fautes.push(`widget.json : le raccourci « ${t} » volerait une touche partout, même dans l'éditeur. Écris "Mod+Enter" ou "Mod+k" : "${action}".`);
}

// ---------- 2. Le module ----------
const fj = join(ou, "widget.js"), code = existsSync(fj) ? txt(fj) : (fautes.push("widget.js est absent."), "");
if (code) {
  // Lu, jamais lancé : ici il aurait tous les droits de l'apprenant. Il ne tourne que dans le navigateur, enfermé (partie 5).
  const lu = spawnSync(process.execPath, process.versions.bun ? ["build", "--no-bundle", "--no-macros", fj] : ["--input-type=module", "--check"], { input: code, encoding: "utf8" }), ligne = lu.stderr.match(/(?:stdin\]|widget\.js):(\d+)/)?.[1];
  if (lu.status) fautes.push(`widget.js ne se charge pas : ${lu.stderr.match(/error: (.+)/i)?.[1] ?? "code illisible"}${ligne ? ` (ligne ${ligne})` : ""}`);
  else if (!/\bexport\s+default\b|\bas\s+default\b/.test(code)) fautes.push("widget.js doit contenir : export default (el, ctx) => { … }");
  const page = txt(join(OUTILS, "page.js")), vus = [...txt(join(OUTILS, "ui.ts")).matchAll(/\bde\("(\w+)"\)/g)].map((x) => x[1]), evs = [...new Set([...code.matchAll(/ctx\.noter\(\s*["'`](\w+)/g)].map((x) => x[1]))], lignes = code.trim().split("\n").length;
  for (const x of new Set([...code.matchAll(/\bctx\.(\w+)(?!\w|\?\.)/g)].map((x) => x[1]))) if (!new RegExp(`\\b${x} *[(:,]`).test(page)) fautes.push(`widget.js : ctx.${x} n'existe pas. Vois la liste dans equipe/outilleur.md.`);
  for (const x of new Set([...code.matchAll(/\bctx\.params\.(\w+)/g)].map((x) => x[1]))) if (m && !params.includes(x)) fautes.push(`widget.js lit ctx.params.${x}, absent de « params » dans widget.json : il vaudra toujours undefined.`);
  if (/<[^>\n]*\son[a-z]+\s*=\s*["'{$]/.test(code)) fautes.push(`widget.js : un onclick="…" écrit dans le HTML est bloqué par la sécurité de la page. Écris el.querySelector("button").onclick = () => { … }.`);
  if (/(fetch\(|import\(|from|src\s*[=:]|href\s*[=:])\s*["'`]?https?:/.test(code)) fautes.push("widget.js appelle internet : la page le bloque. Tout doit venir des fichiers de l'activité.");
  if (code.includes("ctx.ecrire") && m && ![m.ecrit ?? []].flat().length) fautes.push("widget.js utilise ctx.ecrire, mais « ecrit » est vide dans widget.json : l'atelier refusera.");
  if (m) for (const x of evs) if (!notes.includes(x)) fautes.push(`widget.js note « ${x} », que « note » n'explique pas dans widget.json.`);
  for (const x of notes) if (!code.includes(x)) fautes.push(`widget.json annonce la trace « ${x} », que widget.js n'envoie jamais.`);
  if (evs.length && !evs.some((x) => vus.includes(x))) conseils.push(`ton IA ne verra rien dans en-cours.md. Utilise aussi l'un de ces noms : ${[...new Set(vus)].join(", ")}.`);
  for (const [t, action] of Object.entries<any>(m?.raccourcis ?? {})) if (!new RegExp(`\\b${action}\\b`).test(code)) fautes.push(`le raccourci ${t} appelle « ${action} », que widget.js ne rend pas : return { ${action} }.`);
  if (/(setInterval|\baddEventListener\(|AudioContext|getUserMedia)/.test(code) && !code.includes("demonter")) conseils.push("widget.js lance une minuterie, un son ou une écoute sans demonter() pour l'arrêter.");
  if (/:\s*#[0-9a-f]{3,8}\b|rgba?\(/i.test(code)) conseils.push("une couleur est écrite en dur : prends var(--encre), var(--carte), var(--trait), var(--fort), sinon le thème sombre sera illisible.");
  if (lignes > 150) fautes.push(`widget.js fait ${lignes} lignes, 150 au plus. Coupe, ou fais deux widgets.`);
}

// ---------- 3. Les écrans ----------
const verifierEcran = (f: string, nom: string) => {
  const e = json(f, nom); if (!e || (nom === "apprenant/ecran.json" && !e.colonnes)) return;
  if (!Array.isArray(e.colonnes) || !e.colonnes.every(Array.isArray)) return void fautes.push(`${nom} : « colonnes » est une liste de listes, comme [["consigne"], ["${id}"]].`);
  if (e.colonnes.flat().length > 4) fautes.push(`${nom} : quatre widgets au plus.`);
  if (e.largeurs && e.largeurs.length !== e.colonnes.length) fautes.push(`${nom} : ${e.largeurs.length} « largeurs » pour ${e.colonnes.length} colonnes.`);
  for (const w of e.colonnes.flat()) {
    const n = typeof w === "string" ? w : w?.widget, d = lieu(String(n)); if (!d) { fautes.push(`${nom} : widget « ${n} » inconnu. Existants : ${connus.join(", ")}.`); continue; }
    if (typeof w !== "string") { const p = n === id ? params : Object.keys(JSON.parse(txt(join(d, "widget.json"))).params ?? {}); for (const k of Object.keys(w)) if (k !== "widget" && !p.includes(k)) fautes.push(`${nom} : « ${n} » n'a pas de réglage « ${k} ». Il a : ${p.join(", ") || "aucun"}.`); }
  }
};
for (const [d, nom] of [[join(A, "ecrans"), "apprenant/ecrans/"], [join(OUTILS, "ecrans"), "outils/ecrans/"]]) for (const f of liste(d).filter((f) => f.endsWith(".json"))) verifierEcran(join(d, f), nom + f);
if (existsSync(join(A, "ecran.json"))) verifierEcran(join(A, "ecran.json"), "apprenant/ecran.json");

// ---------- 4. L'activité, sur une copie ----------
const D = mkdtempSync(join(tmpdir(), "ikra-verif-")), DA = join(D, "apprenant"), captures: string[] = []; let joue = "";
const copier = (f: string) => { if (existsSync(join(A, f)) && !existsSync(join(DA, f))) { mkdirSync(dirname(join(DA, f)), { recursive: true }); cpSync(join(A, f), join(DA, f), { recursive: true }); } };
const enfants: ReturnType<typeof spawn>[] = [];
if (!fautes.length) try {
  mkdirSync(DA); ["widgets", "ecrans", "interface.css", "interface.json"].forEach(copier);
  const act = activite || "essai/essai", dossier = `sujets/${act.split("/")[0]}/activites/${act.split("/")[1]}`, montrer = (o: any) => writeFileSync(join(DA, "ecran.json"), JSON.stringify(o));
  if (activite && !existsSync(join(A, dossier, "consigne.md"))) throw Error(`activité « ${activite} » introuvable : il faut ${dossier}/consigne.md`);
  if (activite) { copier(dossier); rmSync(join(DA, dossier, "trace.jsonl"), { force: true }); } else { mkdirSync(join(DA, dossier), { recursive: true }); writeFileSync(join(DA, dossier, "consigne.md"), "---\ntitre: Essai\n---\nEssai.\n"); }
  process.env.IKRA = D; const ui = await import("./ui.ts"); // le même calcul que l'atelier
  montrer({ activite: act }); let e = ui.ecran();
  if (!e.colonnes.flat().some((w: any) => w.widget === id)) {
    if (activite) fautes.push(`l'écran « ${e.nom} » choisi par consigne.md n'affiche pas « ${id} ». Écris apprenant/ecrans/<nom>.json avec {"largeurs": [1, 2], "colonnes": [["consigne"], ["${id}"]]}, puis « ecran: <nom> » dans l'en-tête.`);
    montrer({ activite: act, colonnes: [["consigne"], [id]] }); e = ui.ecran();
  }
  if (activite) fautes.push(...e.erreurs); else if (e.erreurs.length) throw Error(`${e.erreurs.join(" ; ")}. Relance avec une activité : bun outils/verifier-widget.ts ${id} <sujet>/<activité>`);
  if (activite) {
    const lus = new Set(e.colonnes.flat().flatMap((w: any) => Object.keys(w.params))), tete = ui.entete(txt(join(DA, dossier, "consigne.md")));
    for (const k of Object.keys(tete)) if (!["titre", "forme", "comp", "geste", "ecran"].includes(k) && !lus.has(k)) conseils.push(`consigne.md : aucun widget de cet écran ne lit « ${k} ». Une faute de frappe ?`);
    for (const w of e.colonnes.flat()) for (const [k, v] of Object.entries<any>(w.params)) if (typeof v === "string" && /^(sujets|projets)\/.+\.\w+$/.test(v)) { copier(v); if (w.widget === id && !existsSync(join(DA, v))) fautes.push(`« ${k} » attend ${v}, qui n'existe pas.`); }
  }
  // ---------- 5. Monté pour de vrai ----------
  const CHROME = process.env.CHROME ?? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
  if (!CHROME) conseils.push("Chrome est introuvable : le widget n'a pas été essayé à l'écran. Affiche-le et demande à l'apprenant ce qu'il voit.");
  else if (!fautes.length) {
    const dodo = (ms: number) => new Promise((r) => setTimeout(r, ms)), attendre = async (quoi: string, f: () => any) => { for (let t = Date.now(); Date.now() - t < 12000; await dodo(50)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; } throw Error(quoi); };
    const serveur = spawn(process.execPath, [join(OUTILS, "ui.ts")], { env: { ...process.env, IKRA: D, PORT: "5410" } }); let dit = ""; serveur.stdout.on("data", (x) => (dit += x));
    enfants.push(serveur, spawn(CHROME, ["--headless=new", "--use-mock-keychain", "--remote-debugging-port=0", `--user-data-dir=${join(D, "chrome")}`, "--no-first-run", "--window-size=1200,800", "--hide-scrollbars", "about:blank"], { stdio: "ignore" }));
    const url = await attendre("l'atelier ne démarre pas", () => dit.match(/http:\/\/\S+/)?.[0]), port = await attendre("Chrome ne démarre pas", () => txt(join(D, "chrome/DevToolsActivePort")).split("\n")[0]);
    const cible = await attendre("Chrome ne répond pas", async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t: any) => t.type === "page")), ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let n = 0; const att = new Map<number, any>(), erreurs = new Set<string>();
    const cdp = (method: string, p = {}) => Promise.race([new Promise<any>((r) => { att.set(++n, r); ws.send(JSON.stringify({ id: n, method, params: p })); }), dodo(5000).then(() => ({}))]);
    ws.onmessage = (x) => { const d = JSON.parse(String(x.data)), p = d.params; att.get(d.id)?.(d); if (d.method === "Runtime.exceptionThrown") erreurs.add(p.exceptionDetails.exception?.description?.split("\n").slice(0, 2).join(" ") ?? p.exceptionDetails.text); if (d.method === "Log.entryAdded" && p.entry.level === "error" && !/favicon/.test(p.entry.url ?? "")) erreurs.add(p.entry.text); };
    const js = async (expression: string) => (await cdp("Runtime.evaluate", { expression, returnByValue: true })).result?.result?.value;
    const theme = (value: string) => cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value }] });
    await cdp("Runtime.enable"); await cdp("Log.enable"); await theme("light"); await cdp("Page.navigate", { url });
    await attendre("le widget ne finit pas de s'afficher : une boucle sans fin, ou un await qui n'aboutit jamais", () => js("window.pret")); await dodo(700);
    const v = await js(`(()=>{const s=[...document.querySelectorAll("section")].find(s=>s.getAttribute("aria-label")===${JSON.stringify(m.titre)});if(!s)return{absent:document.querySelector("#alerte")?.textContent||"rien ne s'affiche"};
      const nom=(e)=>e.getAttribute("aria-label")||e.textContent.trim()||e.title||e.labels?.length||e.placeholder,voit=(e)=>e.checkVisibility();
      return{panne:/est en panne/.test(s.textContent)&&s.textContent,vide:!s.innerText.trim()&&!s.querySelector("canvas,svg,img,iframe"),muets:[...s.querySelectorAll("button,input,select,textarea")].filter(e=>voit(e)&&!nom(e)).map(e=>e.outerHTML.slice(0,90)),
      souris:[...s.querySelectorAll("*")].filter(e=>e.onclick&&e.tabIndex<0&&!e.matches("button,label")&&!e.querySelector("button")).map(e=>e.outerHTML.slice(0,90)),large:s.scrollWidth>s.clientWidth+1}})()`) ?? { absent: "la page ne répond plus" };
    const photo = async (nom: string) => { const f = join(tmpdir(), `ikra-${id}-${nom}.png`), i = (await cdp("Page.captureScreenshot")).result?.data; if (i) { writeFileSync(f, Buffer.from(i, "base64")); captures.push(f); } };
    for (const [t, nom] of [["light", "clair"], ["dark", "sombre"]]) { await theme(t); await dodo(250); await photo(nom); }
    if (touches && !v.absent && !v.panne) {
      const CODES: Record<string, number> = { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }, S = `[...document.querySelectorAll("section")].find(s=>s.getAttribute("aria-label")===${JSON.stringify(m.titre)})`;
      await cdp("Emulation.setFocusEmulationEnabled", { enabled: true }); await js(`(()=>{const l=[...${S}.querySelectorAll("button,input,select,textarea,[tabindex='0']")].filter(e=>e.checkVisibility()&&!e.disabled);(l.find(e=>e.matches("input:not([type=checkbox],[type=radio]),textarea"))??l[0])?.focus()})()`);
      for (const mot of touches.split(/\s+/).filter(Boolean)) {
        const [, mod, t, fois = "1"] = mot.match(/^(Mod\+)?(.+?)(?:\*(\d+))?$/)!, k = { key: t === "Space" ? " " : t, code: t, windowsVirtualKeyCode: CODES[t], modifiers: mod ? 2 : 0 }, text = mod ? undefined : ({ Enter: "\r", Space: " " } as any)[t];
        for (let i = 0; i < Number(fois); i++) if (t in CODES) { await cdp("Input.dispatchKeyEvent", { type: "keyDown", ...k, text }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...k }); } else await cdp("Input.insertText", { text: t.replaceAll("_", " ") });
        await dodo(60);
      }
      await dodo(400); await photo("joue"); const ec = join(DA, "en-cours.md");
      joue = `Après tes touches, le widget affiche :\n  ${String(await js(`${S}?.innerText`)).trim().replace(/\n+/g, "\n  ")}\nEt tu lirais dans en-cours.md :\n  ${(existsSync(ec) ? txt(ec).split("\n").filter((l) => /^- (Réponses|Résultat|Tests : r|Exécutions : [1-9])/.test(l)) : []).join("\n  ") || "rien : aucune trace notée"}`;
    }
    if (v.absent) fautes.push(`à l'écran : ${v.absent}`); if (v.panne) fautes.push(`à l'écran : ${v.panne}`); else if (v.vide) fautes.push("à l'écran : le widget est vide.");
    for (const x of erreurs) fautes.push(`dans la page : ${x}`);
    for (const x of v.muets ?? []) fautes.push(`champ ou bouton sans nom, muet pour un lecteur d'écran : ${x}. Ajoute-lui aria-label="…", ou un <label> rien que pour lui.`);
    for (const x of v.souris ?? []) fautes.push(`cliquable à la souris seulement : ${x}. Prends un <button>.`);
    if (v.large) conseils.push("le contenu dépasse en largeur.");
    ws.close();
  }
} catch (e: any) { fautes.push(e.message); }
await Promise.all(enfants.map((c) => new Promise((r) => { if (c.exitCode !== null) return r(0); c.on("exit", r); c.kill(); }))); rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

for (const f of fautes) console.log("À CORRIGER  " + f);
for (const c of conseils) console.log("conseil     " + c);
if (joue) console.log(joue);
if (captures.length) console.log(`Regarde ces captures avant de l'afficher :\n  ${captures.join("\n  ")}`);
console.log(fautes.length ? `« ${id} » n'est pas prêt : ${fautes.length} point${fautes.length > 1 ? "s" : ""} à corriger, puis relance.` : `OK : « ${id} » est prêt.${activite ? ` Pour le montrer, écris { "activite": "${activite}" } dans apprenant/ecran.json.` : " Relance avec <sujet>/<activité> pour vérifier l'écran complet."}`);
process.exit(fautes.length ? 1 : 0);
