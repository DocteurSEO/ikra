// L'atelier joué de bout en bout dans un vrai Chrome, sur une copie de la démo : bun outils/essai-chrome.ts [dossier de captures]
// PARTIE=atelier ou PARTIE=langages pour n'en jouer qu'une moitié ; les deux peuvent tourner en même temps
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
if (!CHROME) { console.log("Chrome introuvable : essai sauté. Indique-le avec CHROME=/chemin."); process.exit(0); }
const ici = import.meta.dirname, captures = process.argv[2], D = mkdtempSync(join(tmpdir(), "ikra-essai-")), A = join(D, "apprenant"), PARTIE = process.env.PARTIE, joue = (p: string) => !PARTIE || PARTIE === p, PORT = PARTIE === "langages" ? 4760 : 4710, CDP = PORT + 5000, U = `http://127.0.0.1:${PORT}`;
cpSync(join(ici, "../exemple"), D, { recursive: true });
const act = (id: string, tete: string, fichiers: Record<string, string>) => { const d = join(A, "sujets/essai/activites", id); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "consigne.md"), `---\n${tete}\n---\nEssai <img src=x onerror="window.pirate=1"><meta http-equiv="refresh" content="0;url=https://mechant.example/"><iframe srcdoc="<script src=/lib/marked/lib/marked.umd.js></script>"></iframe>\n`); for (const [f, t] of Object.entries(fichiers)) writeFileSync(join(d, f), t); };
act("261231-py", "titre: Python\nfichier: ./a.py\ntests: ./tests.py", { "a.py": "nom = input('Nom ? ')\nprint('Bonjour', nom)", "tests.py": "assert nom == 'Ada'" });
act("261231-c", "titre: C\nfichier: ./a.c", { "a.c": '#include <stdio.h>\nint main(){int a,b;scanf("%d %d",&a,&b);printf("somme=%d\\n",a+b);return 0;}' });
act("261231-js", "titre: JS\nfichier: ./a.js", { "a.js": "for (;;);" });
act("261231-pirate", "titre: Pirate\necran: jeu", { "page.html": `<script>(async()=>{const r={};const t=async(n,f)=>{try{await f();r[n]="PASSE"}catch{r[n]="bloqué"}};
await t("dossier",()=>fetch("${U}/lire?f=index.md"));await t("internet",()=>fetch("https://example.com",{mode:"no-cors"}));await t("parent",()=>parent.document.title);await t("stockage",()=>localStorage.x);
parent.postMessage({type:"fini",donnees:r},"*")})()</script>` });

const enfants = [spawn(process.execPath, [join(ici, "ui.ts")], { env: { ...process.env, IKRA: D, PORT: String(PORT) }, stdio: "inherit" }), spawn(CHROME, ["--headless=new", "--use-mock-keychain", `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(D, "chrome")}`, "--no-first-run", "--window-size=1360,860", "--hide-scrollbars", "about:blank"], { stdio: "ignore" })];
const dodo = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jusqua = async (nom: string, f: () => any, ms = 12000) => { const t = Date.now(); let der: any; for (;;) { try { const v = await f(); if (v) return v; } catch (e) { der = e; } if (Date.now() - t > ms) throw Error(`délai : ${nom}${der ? " / " + der.message : ""}`); await dodo(25); } };
const ok = (t: string) => console.log("ok  " + t);
let code = 0, debogage = () => "";
try {
  const page = await jusqua("Chrome", async () => (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((t: any) => t.type === "page"));
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const att = new Map<number, any>(), cadres = new Map<string, string>(), erreurs: string[] = [];
  const cdp = (method: string, params = {}, sessionId?: string) => new Promise<any>((r) => { att.set(++n, r); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); att.get(d.id)?.(d);
    if (d.method === "Target.attachedToTarget") { cadres.set(d.params.sessionId, d.params.targetInfo.url); cdp("Runtime.enable", {}, d.params.sessionId); }
    if (d.method === "Target.detachedFromTarget") cadres.delete(d.params.sessionId);
    if (d.method === "Runtime.exceptionThrown") erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  debogage = () => [...cadres.values(), ...erreurs].join("\n");
  const js = async (expression: string, s?: string) => { const { result: r, error } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, s); if (error || r.exceptionDetails) throw Error(error?.message ?? r.exceptionDetails.exception?.description); return r.result.value; };
  const jeu = async (mot: string) => jusqua("cadre " + mot, async () => { for (const s of [...cadres.keys()].reverse()) if (await js(`location.pathname.includes(${JSON.stringify(mot)})`, s).catch(() => false)) return s; });
  const bouton = (t: string, s?: string) => jusqua("bouton " + t, () => js(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith(${JSON.stringify(t)})&&!b.disabled&&!b.hidden);b?.click();return !!b})()`, s));
  const ouvrir = async (a: string, titre: string) => { writeFileSync(join(A, "ecran.json"), JSON.stringify({ activite: a })); await jusqua("écran " + a, () => js(`document.querySelector("#titre").textContent===${JSON.stringify(titre)}`)); };
  const encours = () => readFileSync(join(A, "en-cours.md"), "utf8"), sortie = () => js(`document.querySelector("pre[role=log]")?.textContent??""`);
  const photo = async (nom: string) => { if (!captures) return; await dodo(900); mkdirSync(captures, { recursive: true }); const { result } = await cdp("Page.captureScreenshot", { format: "png" }); writeFileSync(join(captures, nom + ".png"), Buffer.from(result.data, "base64")); };
  const taper = (sel: string, t: string) => js(`(()=>{const i=document.querySelector(${JSON.stringify(sel)});i.value=${JSON.stringify(t)};i.dispatchEvent(new Event("input"))})()`);
  await cdp("Runtime.enable"); await cdp("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await cdp("Page.navigate", { url: U }); await jusqua("accueil", () => js("window.pret && document.querySelectorAll('.liste button').length>=4"));
  if (joue("atelier")) {
  await photo("accueil"); await bouton("Le panier qui compte mal"); await jusqua("Monaco", () => js("document.querySelectorAll('.view-line').length>5")); ok("accueil, puis activité ouverte d'un clic, Monaco chargé");

  const touche = () => js(`dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",ctrlKey:true}))`);
  await touche(); assert.equal(await sortie(), ""); await taper("section label input", "8"); await touche();
  await jusqua("sortie 053", async () => (await sortie()).includes("053")); await jusqua("trace", () => encours().includes("Exécutions : 1")); ok("pari exigé, puis code lancé au clavier");
  await photo("pratiquer"); await bouton("Vérifier"); await jusqua("tests ratés", () => encours().includes("Tests : ratés")); ok("les tests refusent le code faux");
  const f = join(A, "sujets/algo/activites/261228-panier/panier.js");
  await js(`monaco.editor.getEditors()[0].setValue(monaco.editor.getEditors()[0].getValue().replace("+ a.prix","+ Number(a.prix)"))`);
  await jusqua("fichier enregistré", () => readFileSync(f, "utf8").includes("Number(a.prix)")); await bouton("Vérifier"); await jusqua("tests réussis", () => encours().includes("Tests : réussis")); ok("code réparé, écrit sur disque, tests réussis");
  writeFileSync(f, "// écrit par l'IA\n"); await jusqua("éditeur à jour", () => js(`monaco.editor.getEditors()[0].getValue().startsWith("// écrit")`)); ok("un fichier modifié par l'IA apparaît dans l'éditeur");
  await bouton("Un indice"); await jusqua("indice", () => encours().includes("Indices ouverts : 1"));
  const at = spawn(process.execPath, [join(ici, "ui.ts"), "attends", "10"], { env: { ...process.env, IKRA: D } }); let vu = ""; at.stdout.on("data", (x) => (vu += x)); await dodo(1200); await bouton("Je bloque"); await new Promise((r) => at.on("exit", r)); assert.match(vu, /Signal : bloque/); ok("l'IA en attente reçoit « je bloque »");

  await ouvrir("algo/261229-quiz-boucles", "Trois questions sur les boucles"); await jusqua("questions", () => js("document.querySelectorAll('fieldset').length===3"));
  await js("document.querySelectorAll('fieldset')[0].querySelectorAll('input')[2].click()"); await js("document.querySelectorAll('fieldset')[0].querySelector('button').click()");
  await js("document.querySelectorAll('fieldset')[1].querySelectorAll('input').forEach((x,i)=>i!==1&&x.click())"); await js("document.querySelectorAll('fieldset')[1].querySelectorAll('button')[1].click()"); await photo("quiz");
  await js("document.querySelector('fieldset textarea').value='Passer chaque article.'"); await js("document.querySelectorAll('fieldset')[2].querySelector('button').click()");
  await jusqua("réponses", () => /n°1 fausse \(sur\) ; n°2 juste \(hesitant\) ; n°3 à lire/.test(encours())); await jusqua("reponse.md", () => readFileSync(join(A, "sujets/algo/activites/261229-quiz-boucles/reponse.md"), "utf8").includes("Passer chaque article")); ok("quiz : faux mais sûr, juste mais hésitant, texte enregistré");

  await ouvrir("algo/261230-tri-a-la-main", "Trie les pains à la main"); let s = await jeu("261230"); await jusqua("jeu", () => js("typeof v!=='undefined'", s)); await js("jouer(true);jouer(false)", s); await photo("jeu-2d");
  await js("while(!fini)jouer(v[i]>v[i+1])", s); await jusqua("résultat 2D", () => /"erreurs":0/.test(encours())); ok("jeu 2D joué, résultat enregistré");
  await ouvrir("algo/261231-tour-qui-explose", "Quelle tour va exploser ?"); s = await jeu("261231-tour"); await jusqua("scène", () => js("!!document.querySelector('canvas')&&document.querySelectorAll('button').length===3", s));
  await js("(()=>{const c=document.querySelector('input');c.value=10;c.oninput()})()", s); await dodo(captures ? 1500 : 0); await photo("jeu-3d"); await bouton("Tri malin", s); await bouton("Chacun avec chacun", s); await jusqua("résultat 3D", () => /"essais":\["Tri malin","Chacun avec chacun"\]/.test(encours())); ok("scène 3D jouée, résultat enregistré");
  await ouvrir("essai/261231-pirate", "Pirate"); await jusqua("pirate", () => encours().includes("preuve faible") && encours().includes("dossier")); assert.ok(!encours().includes("PASSE"), encours()); assert.equal(await js("window.pirate??0"), 0); assert.deepEqual(await js("[document.querySelector('.enonce').textContent.trim(),document.querySelectorAll('.enonce :is(iframe,meta)').length,location.origin]"), ["Essai", 0, U]); ok("activité malveillante : dossier, internet, page et stockage bloqués ; sa consigne n'emmène nulle part");

  }
  if (joue("langages")) {
  await ouvrir("essai/261231-js", "JS"); await js(`fetch("/noter",{method:"POST",body:JSON.stringify({activite:"algo/261228-panier",ev:"execution",ok:true})}).then(r=>r.status)`);
  assert.ok(existsSync(join(A, "sujets/algo/activites/261228-panier/trace.jsonl")) && !existsSync(join(A, "sujets/essai/activites/261231-js/trace.jsonl"))); ok("un résultat tardif va à son activité, pas à celle affichée");
  await bouton("Lancer"); await bouton("Arrêter"); await jusqua("boucle arrêtée", async () => (await sortie()).includes("Arrêté")); ok("boucle infinie arrêtée");
  writeFileSync(join(A, "sujets/essai/activites/261231-js/a.js"), "for (;;) console.log('encore');"); await jusqua("relu", () => js("monaco.editor.getEditors()[0].getValue().includes('encore')")); await bouton("Lancer"); await dodo(1500); await bouton("Arrêter"); await jusqua("flot arrêté", async () => (await sortie()).includes("Arrêté")); ok("une boucle qui écrit sans fin ne fige pas l'atelier");
  writeFileSync(join(A, "sujets/essai/activites/261231-js/a.js"), "const a = 1;\nb();"); await jusqua("relu", () => js("monaco.editor.getEditors()[0].getValue().includes('b()')")); await bouton("Lancer"); await jusqua("ligne d'erreur", async () => /ReferenceError, ligne 2/.test(await sortie())); ok("erreur JavaScript avec le bon numéro de ligne");
  for (const [l, dossier, saisie, attendu] of [["Python", "python", "Ada", "Bonjour Ada"], ["C", "c", "2 40", "somme=42"]]) {
    if (!existsSync(join(ici, "langages", dossier, "node_modules"))) { console.log(`--  ${l} : non installé, sauté`); continue; }
    await ouvrir(`essai/261231-${l === "C" ? "c" : "py"}`, l); await bouton("Lancer"); await jusqua("saisie " + l, () => js("!document.querySelector('form').hidden"), 40000);
    await js(`(()=>{const f=document.querySelector("form");f.querySelector("input").value=${JSON.stringify(saisie)};f.requestSubmit()})()`); await jusqua("sortie " + l, async () => (await sortie()).includes(attendu)); ok(`${l} : lancé dans le navigateur, avec saisie au clavier`);
  }
  }
  writeFileSync(join(A, "ecran.json"), '{ "activite": '); await jusqua("alerte", () => js("document.querySelector('#alerte').textContent.includes('illisible')")); ok("ecran.json cassé : dernier écran gardé, erreur affichée");
  const st = async (u: string, o = {}) => (await fetch(u, o)).status, origin = { origin: "http://mechant.example" };
  assert.deepEqual([await st(U + "/lire?f=../../outils/ui.ts"), await st(U + "/ecran", { headers: origin }), await st(U + "/ecrire?f=index.md", { method: "POST", body: "x", headers: { origin: U } }), await st(U + "/ouvrir", { method: "POST", body: "" }), await st(`http://localhost:${PORT + 1}/activite/algo/..%2f..%2findex`)], [400, 403, 403, 403, 404]); ok("chemins, origines et écritures non déclarées refusés");
  const vraies = erreurs.filter((e) => !/^b is not|Arrêt/.test(e)); assert.deepEqual(vraies, []); ok("aucune erreur JavaScript dans la page"); ws.close();
} catch (e: any) { code = 1; console.error("RATÉ  " + e.message); try { console.error(debogage()); } catch {} try { console.error(readFileSync(join(A, "en-cours.md"), "utf8")); } catch {} } finally {
  await Promise.all(enfants.map((c) => new Promise((r) => { c.on("exit", r); c.kill(); }))); rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(code);
}
