// Les widgets joués au clavier dans un vrai Chrome, sur une copie de la démo : bun outils/essai-widgets.ts [dossier de captures]
// PARTIE=memoire, gestes ou web pour n'en jouer qu'un tiers ; les trois peuvent tourner en même temps
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
if (!CHROME) { console.log("Chrome introuvable : essai sauté. Indique-le avec CHROME=/chemin."); process.exit(0); }
const ici = import.meta.dirname, captures = process.argv[2], D = mkdtempSync(join(tmpdir(), "ikra-widgets-")), A = join(D, "apprenant"), PARTIE = process.env.PARTIE, joue = (p: string) => !PARTIE || PARTIE === p, PORT = 5310 + 20 * Math.max(0, ["memoire", "gestes", "web"].indexOf(PARTIE ?? "")), CDP = PORT + 5000, U = `http://127.0.0.1:${PORT}`;
cpSync(join(ici, "../exemple"), D, { recursive: true });
const enfants = [spawn(process.execPath, [join(ici, "ui.ts")], { env: { ...process.env, IKRA: D, PORT: String(PORT) }, stdio: "inherit" }),
  spawn(CHROME, ["--headless=new", "--use-mock-keychain", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--mute-audio", `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(D, "chrome")}`, "--no-first-run", "--window-size=1280,860", "--hide-scrollbars", "about:blank"], { stdio: "ignore" })];
const dodo = (ms: number) => new Promise((r) => setTimeout(r, ms)), ok = (t: string) => console.log("ok  " + t);
const jusqua = async (nom: string, f: () => any, ms = 10000) => { const t = Date.now(); let der: any; for (;;) { try { const v = await f(); if (v) return v; } catch (e) { der = e; } if (Date.now() - t > ms) throw Error(`délai : ${nom}${der ? " / " + der.message : ""}`); await dodo(25); } };
let code = 0, etat = async () => "";
try {
  const page = await jusqua("Chrome", async () => (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((t: any) => t.type === "page")), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const att = new Map<number, any>(), cadres = new Set<string>(), erreurs: string[] = [];
  const cdp = (method: string, params = {}, sessionId?: string) => new Promise<any>((r) => { att.set(++n, r); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); att.get(d.id)?.(d);
    if (d.method === "Target.attachedToTarget") { cadres.add(d.params.sessionId); cdp("Runtime.enable", {}, d.params.sessionId); } if (d.method === "Target.detachedFromTarget") cadres.delete(d.params.sessionId);
    if (d.method === "Runtime.exceptionThrown" && !d.sessionId) erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  const js = async (expression: string, s?: string) => { const { result: r, error } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, s); if (error || r.exceptionDetails) throw Error(error?.message ?? r.exceptionDetails.exception?.description); return r.result.value; };
  const TOUCHES: Record<string, any> = { Tab: { code: "Tab", windowsVirtualKeyCode: 9 }, Enter: { code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, ArrowUp: { code: "ArrowUp", windowsVirtualKeyCode: 38 }, ArrowDown: { code: "ArrowDown", windowsVirtualKeyCode: 40 }, " ": { code: "Space", windowsVirtualKeyCode: 32, text: " " } };
  const touche = async (key: string, modifiers = 0) => { const t = { key, modifiers, ...TOUCHES[key], ...(modifiers && { text: undefined }) }; await cdp("Input.dispatchKeyEvent", { type: "keyDown", ...t }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...t, text: undefined }); };
  const taper = (text: string) => cdp("Input.insertText", { text });
  const actif = () => js("(document.activeElement.getAttribute('aria-label')||document.activeElement.textContent||document.activeElement.labels?.[0]?.textContent||document.activeElement.tagName).trim()");
  const tab = async (debut: string) => { for (let i = 0; i < 60; i++) { if ((await actif()).startsWith(debut)) return; await touche("Tab"); } throw Error(`« ${debut} » introuvable au clavier, arrêté sur « ${await actif()} »`); };
  const ouvrir = async (a: string, widget: string) => { writeFileSync(join(A, "ecran.json"), JSON.stringify({ activite: a })); await jusqua("écran " + a, () => js(`(()=>{const s=[...document.querySelectorAll("section")].find(s=>s.getAttribute("aria-label")===${JSON.stringify(widget)});return !!s&&(!!s.innerText.trim()||!!s.querySelector("iframe"))})()`)); await dodo(150); await js("document.activeElement.blur()"); };
  const encours = () => readFileSync(join(A, "en-cours.md"), "utf8"), theme = (value: string) => cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value }] });
  const photo = async (nom: string) => { if (!captures) return; mkdirSync(captures, { recursive: true }); for (const [t, s] of [["light", "clair"], ["dark", "sombre"]]) { await theme(t); await dodo(350); writeFileSync(join(captures, `${nom}-${s}.png`), Buffer.from((await cdp("Page.captureScreenshot", { format: "png" })).result.data, "base64")); } await theme("light"); };
  etat = async () => `${await js("document.body.innerText").catch(() => "")}\n${erreurs.join("\n")}`;
  await cdp("Runtime.enable"); await cdp("Emulation.setFocusEmulationEnabled", { enabled: true }); await cdp("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }); await theme("light");
  await cdp("Page.navigate", { url: U }); await jusqua("accueil", () => js("window.pret")); 

  if (joue("memoire")) {
  // ---------- cartes : une juste, une sans accent, une « je ne sais pas », le reste juste ----------
  await ouvrir("espagnol/261226-revision", "Cartes"); const paquet = JSON.parse(readFileSync(join(A, "sujets/espagnol/activites/261226-revision/cartes.json"), "utf8"));
  const brut = (s: string) => s.replace(/\*/g, ""), courante = async () => { const t = await js("document.querySelector('.recto').innerText.trim()"); return paquet.find((c: any) => brut(c.recto) === t); };
  let faux = "", oubli = "", vues = 0; await tab("Ta réponse");
  for (let i = 0; i < 12; i++) {
    const c = await jusqua("carte", courante).catch(() => null); if (!c) break; vues++;
    if (!faux && /[éí]/.test(c.verso)) { faux = c.comp; await taper(c.verso.normalize("NFD").replace(/\p{M}/gu, "")); await touche("Enter"); assert.match(await js("document.querySelector('section[aria-label=Cartes] [role=status]').innerText"), /Presque : regarde les accents/); await photo("cartes"); }
    else if (faux && !oubli) { oubli = c.comp; await tab("Je ne sais pas"); await touche("Enter"); }
    else { await taper(c.verso.toUpperCase() === c.verso ? c.verso : ` ${c.verso}. `); await touche("Enter"); }
    assert.equal(await actif(), "Suivante"); await touche("Enter"); if (await js("document.body.innerText.includes('Série finie')")) break;
  }
  assert.equal(vues, 10); await jusqua("bilan", () => /"premier_coup":"6\/8"/.test(encours())); assert.match(encours(), /fausse \(sur\)/); assert.match(encours(), /fausse \(ne sait pas\)/); await photo("cartes-bilan");
  const par = JSON.parse(readFileSync(join(A, "sujets/espagnol/activites/261226-revision/trace.jsonl"), "utf8").trim().split("\n").at(-1)!).donnees.par_comp; ok(`cartes : 8 cartes au clavier, les 2 ratées revenues, trace ${JSON.stringify(par)}`);
  { // la trace devient une preuve, et ikra.ts seul calcule le niveau et la date
    const env = { ...process.env, IKRA: mkdtempSync(join(tmpdir(), "ikra-preuve-")), IKRA_DATE: "2026-12-31" }, lance = (...a: string[]) => spawnSync(process.execPath, [join(ici, "ikra.ts"), ...a], { env, encoding: "utf8" }), S = join(env.IKRA, "apprenant/sujets/espagnol"); cpSync(join(ici, "../AGENTS.md"), join(env.IKRA, "AGENTS.md"));
    lance("nouveau", "espagnol"); writeFileSync(join(S, "competences.json"), JSON.stringify(Object.keys(par).map((id) => ({ id, nom: id, prerequis: [], etape: 1 })))); cpSync(join(A, "sujets/espagnol/activites/261226-revision"), join(S, "activites/261226-revision"), { recursive: true });
    for (const [c, r] of Object.entries<string>(par)) { const [j, t] = r.split("/").map(Number); lance("preuve", JSON.stringify({ act: "261226-revision", comp: [c], ctx: "rappel", geste: "faire", res: j === t ? "ok" : j * 2 >= t ? "partiel" : "echec", aide: 0, juge: "tests", obs: `${r} du premier coup` })); }
    assert.equal(lance("cloturer").stdout.trim(), "OK"); assert.match(readFileSync(join(S, "index.md"), "utf8"), /\*\*1 lit\*\*.*partiel/); rmSync(env.IKRA, { recursive: true }); ok("cartes : la trace donne des preuves acceptées, le niveau vient d'ikra.ts");
  }

  // ---------- texte à trous ----------
  await ouvrir("espagnol/261225-dictee", "Texte à trous"); await tab("Trou 1"); for (const m of ["fui", "compre", "comimos", "plaza"]) { await taper(m); await touche("Tab"); if (m === "fui") await tab("Trou 2"); if (m === "compre") await tab("Trou 3"); }
  await tab("Sûr"); await touche("Enter"); await jusqua("trou faux", () => /n°2 fausse \(sur\)/.test(encours())); assert.match(await js("document.querySelector('section[aria-label=\"Texte à trous\"] [role=status]').innerText"), /accents/); assert.equal(await actif(), "Trou 2"); await photo("trous");
  await js("document.activeElement.select()"); await taper("Compré"); await touche("Enter"); await jusqua("trous finis", () => /"premier_coup":"3\/4","essais":2,"solution_vue":false/.test(encours()));
  await js("speechSynthesis.speak=(u)=>{window.dit=[u.text,u.lang.slice(0,2),u.voice.localService].join()};[...document.querySelectorAll('.dit')][1].click()"); const voix = await jusqua("voix", () => js("window.dit||(/Aucune voix|pas prêtes/.test(document.body.innerText)&&'aucune voix')")); if (voix !== "aucune voix") assert.equal(voix, "Compré tres manzanas y un pan.,es,true"); ok(`trous : accent oublié signalé, corrigé au clavier ; dictée : ${voix}`);

  // ---------- remettre dans l'ordre ----------
  await ouvrir("algo/261223-la-recette-du-total", "Remettre dans l'ordre"); const bon = JSON.parse(readFileSync(join(A, "sujets/algo/activites/261223-la-recette-du-total/ordre.json"), "utf8")), lignes = () => js("[...document.querySelectorAll('.ordre li>span')].map(s=>s.textContent)");
  await tab("Sûr"); await touche("Enter"); await jusqua("premier essai", () => /n°1 fausse \(sur\)/.test(encours())); await photo("ordre"); await js("document.activeElement.blur()");
  for (let i = 0; i < bon.length; i++) { const k = (await lignes()).indexOf(bon[i], i); if (k === i) continue; await js(`document.querySelectorAll('.ordre li')[${k}].focus()`); for (let j = k; j > i; j--) await touche("ArrowUp"); }
  assert.deepEqual(await lignes(), bon); await tab("Hésitant"); await touche("Enter"); await jusqua("ordre trouvé", () => /"essais":2/.test(encours())); ok("ordre : mauvais essai expliqué, lignes déplacées aux flèches, ordre trouvé");

  }
  if (joue("gestes")) {
  // ---------- terrain ----------
  await ouvrir("atelier/261222-plier-en-trois", "Sur le terrain"); await tab("Lancer le minuteur"); await touche("Enter"); await jusqua("minuteur", () => js("/^0:5\\d$/.test(document.querySelector('[role=timer]').textContent)")); await tab("C'est fait"); await touche("Enter");
  for (const v of ["99,5", "103", "97"]) { await tab("Partie du"); if (v === "103") await photo("terrain"); await taper(v); await touche("Enter"); await dodo(60); }
  await jusqua("mesures", () => /n°2 juste.*n°3 fausse.*n°4 juste/.test(encours())); assert.match(await js("document.querySelector('.terrain').innerText"), /2 mesures sur 3 dans la tolérance/); await photo("terrain-bilan");
  await tab("Qu'est-ce que"); await taper("Mieux rouler avant de marquer."); await tab("Enregistrer"); await touche("Enter"); await jusqua("bilan écrit", () => readFileSync(join(A, "sujets/atelier/activites/261222-plier-en-trois/reponse.md"), "utf8").includes("Mieux rouler")); await tab("Recommencer"); await touche("Enter"); await tab("C'est fait"); await touche("Enter"); assert.match(await js("document.querySelector('.terrain').innerText"), /La dernière fois : 99,5/); ok("terrain : minuteur, trois mesures jugées, bilan écrit, second essai comparé au premier");

  // ---------- à voix haute (micro simulé : un bip par seconde) ----------
  await ouvrir("oral/261224-trente-secondes", "À voix haute"); await touche("Enter", 2); await dodo(2600); await touche("Enter", 2); await jusqua("prise", () => js("document.querySelectorAll('.prise').length===1")); assert.equal(await actif(), "Réécouter la prise 1"); await touche("Enter");
  await tab("On sait pour qui"); await touche(" "); await photo("oral"); await tab("Garder ce bilan"); await touche("Enter"); await jusqua("bilan oral", () => /"entendu":\["On sait pour qui c'est"\]/.test(encours())); assert.match(encours(), /"duree":(?!0,)\d[\d.]*,"pauses":\d/);
  { const { analyser } = await import("./widgets/oral/widget.js" as string), son = [[1, 1], [0, 1], [1, 1], [0, 0.3], [1, 0.5], [0, 2]].flatMap(([v, s]) => Array.from({ length: s * 8000 }, (_, i) => v * Math.sin(i / 3))), r = analyser({ sampleRate: 8000, getChannelData: () => son }); assert.deepEqual([r.duree, r.pauses, analyser({ sampleRate: 8000, getChannelData: () => [0, 0, 0] }).duree], [3.8, 1, undefined]); }
  ok("oral : enregistré et arrêté au clavier, durée et pauses mesurées, bilan noté");

  }
  if (joue("web")) {
  // ---------- aperçu ----------
  const css = join(A, "sujets/web/activites/261227-vitrine/style.css"), appjs = css.replace("style.css", "app.js"), vue = (f: string) => jusqua("aperçu " + f, async () => { for (const s of [...cadres].reverse()) { const v = await js(`location.pathname.includes("261227")&&document.querySelector("h1")&&(${f})`, s).catch(() => 0); if (v) return v; } });
  await ouvrir("web/261227-vitrine", "Aperçu"); await jusqua("Monaco", () => js("window.monaco?.editor.getEditors().length===1")); await vue("getComputedStyle(document.querySelector('h1')).color==='rgb(255, 224, 138)'"); assert.match(await vue("document.querySelector('#etat').textContent"), /Ouvert|Fermé/); await photo("apercu");
  await touche("Enter", 2); await jusqua("tests ratés", () => /Tests : ratés, le titre se lit mal/.test(encours()));
  const t0 = Date.now(); await js(`(()=>{const e=monaco.editor.getEditors()[0];e.setValue(e.getValue().replace("#ffe08a","#8a4b16").replace("  width: 520px","  max-width: 520px"))})()`); await vue("getComputedStyle(document.querySelector('h1')).color==='rgb(138, 75, 22)'"); const delai = Date.now() - t0;
  await touche("Enter", 2); await jusqua("tests réussis", () => /Tests : réussis/.test(encours())); await vue("document.querySelector('button').click()||1"); await jusqua("console", () => js("document.querySelector('pre[role=log]').textContent.includes('Une commande arrive')"));
  writeFileSync(appjs, readFileSync(appjs, "utf8") + "\nbonjour();\nalert('coucou');\n"); await jusqua("ligne d'erreur", () => js("document.querySelector('pre[role=log]').textContent.includes('bonjour is not defined (app.js, ligne 8)')")); await photo("apercu-erreur");
  writeFileSync(appjs, `document.body.insertAdjacentHTML("beforeend", "<form><input value=a><button id=envoi>Envoyer</button></form>");\ndocument.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); console.log("formulaire reçu", { a: 1 }); });`);
  await vue("document.querySelector('#envoi')&&(document.querySelector('#envoi').click(),1)"); await jusqua("formulaire", () => js("document.querySelector('pre[role=log]').textContent.includes('formulaire reçu')"), 3000);
  assert.ok(!existsSync(css.replace("style.css", "page.html.autre-version"))); ok(`aperçu : couleur changée visible en ${delai} ms, tests ratés puis réussis, console, erreur à la bonne ligne`);

  // ---------- un widget en panne ne casse pas ses voisins (demande les correctifs de page.js et ui.ts) ----------
  if (!readFileSync(join(ici, "page.js"), "utf8").includes("w.panne") && !process.env.ISOLATION) console.log("--  isolation : page.js ne connaît pas encore « w.panne », sauté");
  else {
    const T = join(A, "sujets/essai/activites/261231-iso"), consigne = (t: string) => writeFileSync(join(T, "consigne.md"), `---\ntitre: ${t}\necran: iso\n---\n${t}\n`), widget = (id: string, code: string, m = "") => { mkdirSync(join(A, "widgets", id), { recursive: true }); writeFileSync(join(A, "widgets", id, "widget.js"), code); writeFileSync(join(A, "widgets", id, "widget.json"), m || JSON.stringify({ id, titre: id, params: { dossier: { requis: true } } })); };
    mkdirSync(T, { recursive: true }); mkdirSync(join(A, "ecrans"), { recursive: true }); consigne("un"); writeFileSync(join(A, "ecrans/iso.json"), '{"colonnes":[["casse"],["temoin"]]}');
    widget("temoin", "export default (el, ctx) => ctx.suivre(ctx.params.dossier + '/consigne.md', (t) => (el.textContent = 'vu : ' + t.trim().split('\\n').at(-1)));");
    const temoin = (t: string) => jusqua(`voisin intact (${t})`, () => js(`[...document.querySelectorAll("section")].some(s=>s.textContent==="vu : ${t}")`), 7000), rate: string[] = [], cas = async (nom: string, f: () => Promise<any>) => { try { await f(); } catch (e: any) { rate.push(`${nom} : ${e.message}`); } };
    widget("casse", "export default (el, ctx) => { el.textContent = 'ici'; ctx.suivre(ctx.params.dossier + '/consigne.md', (t) => { if (t.includes('deux')) throw Error('raté'); }); return { demonter() { throw Error('ménage raté'); } }; };");
    const revenir = async () => { await dodo(300); writeFileSync(join(A, "ecran.json"), '{"activite":"essai/261231-iso"}'); }, ailleurs = async () => { writeFileSync(join(A, "ecran.json"), '{"activite":"algo/261223-la-recette-du-total"}'); await jusqua("écran suivant", () => js("document.querySelectorAll('.ordre li').length===7")); };
    await revenir(); await temoin("un");
    await cas("lecture qui plante", async () => { consigne("deux"); await temoin("deux"); });
    await cas("ménage qui plante", async () => { await ailleurs(); });
    await cas("widget.json cassé", async () => { widget("casse", "", '{"id": "casse",'); consigne("trois"); await revenir(); await temoin("trois"); await jusqua("panne dite", () => js("/widget.json illisible/.test(document.querySelector('main').textContent)"), 2000); });
    await cas("réparé, il revient sans recharger la page", async () => { widget("casse", "export default (el) => { el.textContent = 'réparé'; };"); await jusqua("réparé", () => js("/réparé/.test(document.querySelector('main').textContent)"), 4000); });
    await cas("montage sans fin", async () => { widget("casse", "export default () => new Promise(() => {});"); await ailleurs(); consigne("quatre"); await revenir(); await temoin("quatre"); });
    await cas("widget absent", async () => { await ailleurs(); rmSync(join(A, "widgets/casse"), { recursive: true }); consigne("cinq"); await revenir(); await temoin("cinq"); });
    erreurs.length = 0; if (rate.length) throw Error("isolation\n  " + rate.join("\n  ")); ok("isolation : lecture, ménage, manifeste, montage sans fin, widget absent : le voisin vit, et un widget réparé revient seul");
  }

  }
  assert.deepEqual(erreurs, []); ok("aucune erreur JavaScript dans la page"); ws.close();
} catch (e: any) { code = 1; console.error("RATÉ  " + e.message); console.error(await etat().catch(() => "")); try { console.error(readFileSync(join(A, "en-cours.md"), "utf8")); } catch {} } finally {
  await Promise.all(enfants.map((c) => new Promise((r) => { c.on("exit", r); c.kill(); }))); rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(code);
}
