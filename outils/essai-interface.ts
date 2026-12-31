// Les écrans de l'atelier photographiés dans Chrome, clair et sombre, large et étroit, puis vérifiés : bun outils/essai-interface.ts <dossier de captures>
// SEUL=verif, SEUL=contrastes ou SEUL=accueil,quiz… pour n'en jouer qu'une partie ; avec des PORT différents, les parties se lancent en parallèle
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ici = import.meta.dirname, captures = process.argv[2], D = mkdtempSync(join(tmpdir(), "ikra-interface-")), A = join(D, "apprenant"), PORT = Number(process.env.PORT ?? 5210), CDP = PORT + 5000, U = `http://127.0.0.1:${PORT}`;
const seul = process.env.SEUL?.split(","), veut = (n: string) => !seul || seul.includes(n);
cpSync(join(ici, "../exemple"), D, { recursive: true });
const enfants = [spawn(process.execPath, [join(ici, process.env.SERVEUR ?? "ui.ts")], { env: { ...process.env, IKRA: D, PORT: String(PORT) }, stdio: "inherit" }), spawn(CHROME, ["--headless=new", "--use-mock-keychain", `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(D, "chrome")}`, "--no-first-run", "--window-size=1360,860", "about:blank"], { stdio: "ignore" })];
const dodo = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jusqua = async (nom: string, f: () => any, ms = 12000) => { const t = Date.now(); let der: any; for (;;) { try { const v = await f(); if (v) return v; } catch (e) { der = e; } if (Date.now() - t > ms) throw Error(`délai : ${nom}${der ? " / " + der.message : ""}`); await dodo(25); } };
let code = 0, trace = async () => "";
try {
  const page = await jusqua("Chrome", async () => (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((t: any) => t.type === "page"));
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const att = new Map<number, any>(), cadres = new Map<string, string>(), erreurs: string[] = [];
  const cdp = (method: string, params = {}, sessionId?: string) => new Promise<any>((r) => { att.set(++n, r); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); att.get(d.id)?.(d);
    if (d.method === "Page.javascriptDialogOpening") { erreurs.push("question inattendue du navigateur : " + d.params.type); cdp("Page.handleJavaScriptDialog", { accept: true }); } // sinon tout se fige
    if (d.method === "Target.attachedToTarget") { cadres.set(d.params.sessionId, ""); cdp("Runtime.enable", {}, d.params.sessionId); }
    if (d.method === "Target.detachedFromTarget") cadres.delete(d.params.sessionId);
    if (d.method === "Runtime.exceptionThrown") erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  const js = async (expression: string, s?: string) => { const { result: r, error } = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, s); if (error || r.exceptionDetails) throw Error(error?.message ?? r.exceptionDetails.exception?.description); return r.result.value; };
  trace = async () => { await cdp("Page.captureScreenshot", { format: "png" }).then((r) => captures && writeFileSync(join(captures, "rate.png"), Buffer.from(r.result.data, "base64"))); return JSON.stringify([erreurs, await js("[document.title,document.hidden,innerWidth,document.querySelector('main').innerHTML.slice(0,2500)]")]); };
  const cadre = async (mot: string) => jusqua("cadre " + mot, async () => { for (const s of [...cadres.keys()].reverse()) if (await js(`location.pathname.includes(${JSON.stringify(mot)})`, s).catch(() => false)) return s; });
  const ecran = async (o: any, titre: string) => { writeFileSync(join(A, "ecran.json"), JSON.stringify(o)); await jusqua("écran " + titre, () => js(`document.title.startsWith(${JSON.stringify(titre)})`)); };
  const taille = (w: number) => cdp("Emulation.setDeviceMetricsOverride", { width: w, height: w > 1000 ? 860 : 1000, deviceScaleFactor: 1, mobile: false });
  const mode = (v: string) => cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: v }] });
  const photos = async (nom: string) => {
    if (!captures) return; mkdirSync(captures, { recursive: true });
    for (const w of [1360, 760]) for (const v of ["light", "dark"]) {
      await taille(w); await mode(v); await dodo(450);
      const { result } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      writeFileSync(join(captures, `${nom}-${w}-${v === "light" ? "clair" : "sombre"}.png`), Buffer.from(result.data, "base64"));
    }
    await taille(1360); await mode("light"); await dodo(200);
  };
  await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await taille(1360); await mode("light");
  await cdp("Page.navigate", { url: U }); await jusqua("accueil", () => js("window.pret && document.querySelectorAll('.liste button').length>=4"));
  const clic = (t: string) => jusqua("bouton " + t, () => js(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith(${JSON.stringify(t)})&&!b.disabled&&b.checkVisibility());b?.click();return !!b})()`));
  if (veut("accueil")) await photos("accueil");
  if (veut("accueil-propose")) { mkdirSync(join(A, "ecrans")); writeFileSync(join(A, "ecrans/accueil.json"), '{"titre": "Aujourd\'hui", "largeurs": [2, 1], "colonnes": [["progres", "aujourdhui"], ["compagnon"]]}'); await dodo(500); await photos("accueil-propose"); }
  if (veut("reglages")) { await js(`document.querySelector("#reglages").showPopover()`); await photos("reglages"); await js(`document.querySelector("#reglages").hidePopover()`); }
  if (veut("pratiquer")) {
    await ecran({ activite: "algo/261228-panier" }, "Le panier"); await jusqua("Monaco", () => js("document.querySelectorAll('.view-line').length>5")); await photos("pratiquer");
    await js(`(()=>{const i=document.querySelector("section label input");i.value="8";i.dispatchEvent(new Event("input",{bubbles:true}));[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Lancer")).click()})()`);
    await jusqua("sortie", () => js(`document.querySelector("pre[role=log]").textContent.includes("053")`)); await photos("pratiquer-lance");
    await js(`monaco.editor.getEditors()[0].setValue(monaco.editor.getEditors()[0].getValue().replace("+ a.prix","+ Number(a.prix)"))`); await dodo(400); await clic("Vérifier"); await jusqua("fête", () => js("!!document.querySelector('.paillettes')")); await dodo(600);
    if (captures) { const { result } = await cdp("Page.captureScreenshot", { format: "png" }); writeFileSync(join(captures, "fete-1360-clair.png"), Buffer.from(result.data, "base64")); }
    await dodo(2600); assert.equal(await js("document.querySelectorAll('.paillettes').length"), 0); await clic("J'ai fini"); await jusqua("suite", () => js("document.querySelector('.suite').checkVisibility()")); await photos("suite");
  }
  if (veut("quiz")) {
    await ecran({ activite: "algo/261229-quiz-boucles" }, "Trois questions"); await jusqua("questions", () => js("document.querySelectorAll('fieldset').length===3")); await photos("quiz");
    await js("document.querySelectorAll('fieldset')[0].querySelectorAll('input')[2].click()"); await js("document.querySelectorAll('fieldset')[0].querySelector('button').click()");
    await js("document.querySelectorAll('fieldset')[1].querySelectorAll('input').forEach((x,i)=>i!==1&&x.click())"); await js("document.querySelectorAll('fieldset')[1].querySelectorAll('button')[1].click()");
    await js("(()=>{const t=document.querySelector('fieldset textarea');t.value='Passer chaque article.';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await js("document.querySelectorAll('fieldset')[2].querySelector('button').click()"); await photos("quiz-fini"); await js("document.querySelector('[data-widget=question] .suite').scrollIntoView()"); await photos("quiz-bilan");
  }
  if (veut("jeu-2d")) { await ecran({ activite: "algo/261230-tri-a-la-main" }, "Trie les pains"); const s = await cadre("261230"); await jusqua("jeu", () => js("typeof v!=='undefined'", s)); await js("jouer(true)", s); await photos("jeu-2d"); await js("while(!fini)jouer(v[i]>v[i+1])", s); await photos("jeu-2d-fini"); }
  if (veut("jeu-3d")) { await ecran({ activite: "algo/261231-tour-qui-explose" }, "Quelle tour"); const s = await cadre("261231-tour"); await jusqua("scène", () => js("!!document.querySelector('canvas')", s)); await photos("jeu-3d"); }
  if (veut("projet")) { await ecran({ activite: "algo/261228-panier", ecran: "projet" }, "Le panier"); await jusqua("Monaco", () => js("document.querySelectorAll('.view-line').length>5")); await photos("projet"); }
  const ok = (t: string) => console.log("ok  " + t), act = "algo/261228-panier";
  if (veut("verif")) {
    const lis = (f: string) => { try { return JSON.parse(readFileSync(join(A, f), "utf8")); } catch { return {}; } }, choisir = (nom: string, v: string) => js(`document.querySelector('#reglages [name=${nom}][value="${v}"]').click()`);
    const D1 = join(A, "sujets/algo/activites");
    await ecran({ ecran: "accueil" }, "Aujourd'hui"); await clic("Activité"); await jusqua("activité", () => js("!!document.querySelector('[data-widget=consigne]')")); await clic("Accueil"); await jusqua("accueil", () => js("!!document.querySelector('[data-widget=progres]')")); ok("navigation : accueil, activité, retour"); assert.match(await js("document.querySelector('#ia').textContent"), /Aucun signe/); ok("fête et navigation : l'atelier ne prétend pas que l'IA écrit");
    await ecran({ activite: act }, "Le panier"); await jusqua("Monaco", () => js("document.querySelectorAll('.view-line').length>5"));
    const police = () => js("getComputedStyle(document.querySelector('.view-line')).fontSize"), fond = () => js("getComputedStyle(document.querySelector('.monaco-editor')).backgroundColor"); await jusqua("police", async () => (await police()) === "15px");
    await choisir("theme", "sombre"); await choisir("taille", "21"); await jusqua("réglages écrits", () => lis("interface.json").theme === "sombre" && lis("interface.json").taille === 21); await jusqua("éditeur sombre et grand", async () => (await fond()) === "rgb(13, 17, 23)" && (await police()) === "20px"); ok("réglages : écrits dans interface.json, suivis par la page et l'éditeur");
    await choisir("palette", "vscode"); await jusqua("éditeur VS Code", async () => (await fond()) === "rgb(31, 31, 31)" && (await js("[...document.querySelectorAll('.view-line span')].some(s=>getComputedStyle(s).color==='rgb(86, 156, 214)')"))); await js("document.querySelector('#nuit').click()"); await jusqua("bouton du mode", async () => lis("interface.json").theme === "clair" && lis("interface.json").palette === "vscode" && (await fond()) === "rgb(255, 255, 255)" && (await js("document.querySelector('#nuit').ariaPressed")) === "false"); ok("couleurs : palette VS Code jusque dans le code, un bouton passe du sombre au clair");
    let pire = 99; for (const theme of ["clair", "sombre"]) for (const accent of ["#ffffff", "#000000", "#ffd400", "#8250df", "#0969da", "#00ff66", "#ff0000", "#ff69b4", "#808080", "teal"]) { // écrit par l'IA, n'importe quelle couleur
      writeFileSync(join(A, "interface.json"), JSON.stringify({ theme, accent })); await jusqua("couleur " + accent, () => js(`document.documentElement.style.getPropertyValue("--choisie")===${JSON.stringify(accent)}&&document.documentElement.dataset.theme===${JSON.stringify(theme)}`));
      const [bouton, texte] = await js(`(()=>{const g=new OffscreenCanvas(1,1).getContext("2d",{willReadFrequently:true}),e=document.body.appendChild(document.createElement("i")),lum=v=>{e.style.color="var(--"+v+")";g.fillStyle=getComputedStyle(e).color;g.fillRect(0,0,1,1);return[...g.getImageData(0,0,1,1).data].slice(0,3).map(x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)},r=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)},t=[r("sur-fort","fort"),r("accent","carte")];e.remove();return t})()`);
      pire = Math.min(pire, bouton, texte); assert.ok(bouton >= 4 && texte >= 4.5, `${theme} ${accent} : bouton ${bouton}, texte ${texte}`);
    }
    await js("document.querySelector('#sans-accent').click()"); await jusqua("couleur d'origine", async () => !("accent" in lis("interface.json")) && !(await js("document.documentElement.hasAttribute('data-accent')"))); ok(`ma couleur : dix teintes extrêmes, toujours lisibles (au pire ${pire.toFixed(1)}), puis retour à l'origine`);
    writeFileSync(join(A, "interface.json"), '{"theme":"clair","palette":"vscode","accent":"#ffd400"}'); await jusqua("réglage de l'IA", () => js("document.documentElement.dataset.theme==='clair' && getComputedStyle(document.documentElement).fontSize==='16px'"));
    writeFileSync(join(A, "interface.css"), ":root{--fort:rgb(120, 0, 60)}"); await jusqua("style de l'IA", () => js("getComputedStyle(document.querySelector('button.fort')).backgroundColor==='rgb(120, 0, 60)'")); writeFileSync(join(A, "interface.css"), ""); ok("l'IA change interface.json et interface.css : la page suit sans recharger");
    writeFileSync(join(A, "compagnon.json"), '{"nom":"Datte"}'); await jusqua("nom lu", () => js("document.querySelector('#compagnon').checked")); await dodo(200); await js("document.querySelector('#compagnon').click()"); await jusqua("compagnon masqué", () => lis("compagnon.json").masque === true && lis("compagnon.json").nom === "Datte"); await js("document.querySelector('#compagnon').click()"); await jusqua("compagnon revenu", () => lis("compagnon.json").masque === false); ok("compagnon : même fichier que son widget, le nom reste, depuis n'importe quel écran");
    const largeur = () => js("document.querySelector('.col').getBoundingClientRect().width"), l0 = await largeur();
    await js("document.querySelector('.poignee').focus()"); for (const type of ["keyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 }); assert.ok((await largeur()) > l0 + 30);
    const p = await js("(()=>{const r=document.querySelector('.poignee').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"), souris = (type: string, x: number) => cdp("Input.dispatchMouseEvent", { type, x, y: p[1], button: "left", buttons: 1, clickCount: 1 });
    await souris("mousePressed", p[0]); await souris("mouseMoved", p[0] - 90); await souris("mouseMoved", p[0] - 180); await souris("mouseReleased", p[0] - 180); const l1 = await largeur(); assert.ok(Math.abs(l1 - (l0 + 50 - 180)) < 40, `${l0} ${l1}`); await jusqua("largeurs gardées", async () => String(lis("interface.json").colonnes?.pratiquer) === String(await js("[...document.querySelectorAll('.col')].map(c=>Math.round(c.style.flexGrow*1000)/1000)"))); await dodo(300); // recharger avant l'enregistrement ferait poser une question au navigateur
    await js("location.reload()"); await dodo(300); await jusqua("rechargé", () => js("!!window.pret")); assert.ok(Math.abs((await largeur()) - l1) < 3); ok("panneaux : clavier, souris, et la largeur revient après rechargement");
    const attends = spawn(process.execPath, [join(ici, process.env.SERVEUR ?? "ui.ts"), "attends", "15"], { env: { ...process.env, IKRA: D }, stdio: "ignore" }), ia = () => js("document.querySelector('#ia').textContent");
    if (process.env.SERVEUR) await jusqua("l'IA attend", async () => (await ia()).includes("attend ton signal")); else await dodo(800);
    await clic("J'ai fini"); await jusqua("suite", () => js("document.querySelector('.suite').checkVisibility()")); await new Promise((r) => attends.on("exit", r)); if (process.env.SERVEUR) await jusqua("reçu", () => js("document.querySelector('.suite').textContent.includes('a reçu ton signal')"));
    assert.equal(await js("document.activeElement.className"), "suite"); await clic("Continuer celle-ci"); await jusqua("reprise", () => js("!document.querySelector('.suite').checkVisibility()")); await clic("J'ai fini"); await clic("Activité suivante : Trois questions"); await jusqua("quiz", () => js("document.querySelectorAll('fieldset').length===3")); assert.equal(await js("document.activeElement.id"), "titre"); ok("fin d'activité : l'IA attend, reçoit, puis la suite s'ouvre d'un clic");
    await js("(()=>{const f=document.querySelectorAll('fieldset');f[0].querySelectorAll('input')[1].click();f[0].querySelector('button').click();const t=f[2].querySelector('textarea');t.value='Chaque article.';f[2].querySelector('button').click()})()"); await dodo(700); await js("location.reload()"); await dodo(300); await jusqua("quiz rendu", () => js("document.querySelectorAll('fieldset').length===3"));
    assert.deepEqual(await js("[document.querySelectorAll('.pari').length,[...document.querySelectorAll('.pari')].filter(p=>p.checkVisibility()).length,document.querySelector('fieldset textarea').value]"), [3, 1, "Chaque article."]); ok("quiz : les réponses données reviennent après rechargement");
    writeFileSync(join(D1, "261229-quiz-boucles/reponse.md"), ""); await dodo(300); await js("(()=>{const t=document.querySelector('fieldset textarea');t.value='Tapé au dernier moment.';t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelectorAll('fieldset')[2].querySelector('button').click()})()"); await ecran({ ecran: "accueil" }, "Aujourd'hui"); await jusqua("réponse gardée", () => readFileSync(join(D1, "261229-quiz-boucles/reponse.md"), "utf8").includes("dernier moment")); ok("une réponse tapée juste avant un changement d'écran est gardée");
    await ecran({ ecran: "accueil" }, "Aujourd'hui"); mkdirSync(join(D1, "270101-neuve")); writeFileSync(join(D1, "270101-neuve/consigne.md"), "---\ntitre: Une activité toute neuve\nforme: énigme\necran: jeu\n---\nCherche."); await jusqua("tuile neuve", () => js("document.querySelector('.tuiles').textContent.includes('toute neuve')")); assert.match(await ia(), /prépare une activité/); ok("l'IA prépare une activité : la page le dit et la tuile arrive seule");
    await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await ecran({ activite: act }, "Le panier"); await jusqua("Monaco", () => js("document.querySelectorAll('.view-line').length>5")); writeFileSync(join(D1, "261228-panier/panier.js"), "function total(){return 8}\n"); writeFileSync(join(D1, "261228-panier/tests.js"), "if (total() !== 8) throw Error('non');\n"); await dodo(400); await clic("Vérifier"); await jusqua("fête calme", () => js("document.querySelector('#annonce').textContent.includes('Les tests passent')")); assert.equal(await js("document.querySelectorAll('.paillettes').length"), 0); ok("mouvement réduit : le texte seul, sans paillettes");

  }
  if (veut("contrastes")) { // tout le texte affiché, taille des boutons, débordement, sur chaque écran, dans les deux thèmes
    const mesure = `(()=>{const g=Object.assign(document.createElement("canvas"),{width:1,height:1}).getContext("2d",{willReadFrequently:true}),rgba=c=>{g.clearRect(0,0,1,1);g.fillStyle=c;g.fillRect(0,0,1,1);const d=g.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]},sur=(h,b)=>[0,1,2].map(i=>h[i]*h[3]+b[i]*(1-h[3])).concat(1),lum=c=>c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
      const out=[];for(const e of document.querySelectorAll("body *")){if(e.closest(".monaco-editor,svg,canvas,:disabled")||!e.checkVisibility()||![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))continue;const s=getComputedStyle(e);if(parseFloat(s.opacity)<.1)continue;const couches=[];for(let p=e;p;p=p.parentElement){const c=rgba(getComputedStyle(p).backgroundColor);couches.push(c);if(c[3]===1)break}
      let b=[255,255,255,1];for(const c of couches.reverse())b=sur(c,b);const t=sur(rgba(s.color),b),[x,y]=[lum(t),lum(b)].sort((a,b)=>b-a),r=(x+.05)/(y+.05),px=parseFloat(s.fontSize),grand=px>=24||px>=18.66&&s.fontWeight>=700;out.push([+r.toFixed(2),grand?3:4.5,e.textContent.trim().slice(0,30)])}
      const petits=[...document.querySelectorAll("button")].filter(b=>b.checkVisibility()&&b.getBoundingClientRect().height<40).map(b=>b.textContent);return{min:Math.min(...out.map(o=>o[0])),n:out.length,faibles:out.filter(o=>o[0]<o[1]),petits,deborde:document.scrollingElement.scrollWidth-innerWidth}})()`;
    let min = 99, textes = 0;
    for (const palette of ["", "vscode"]) for (const [nom, o, titre] of [["accueil", { ecran: "accueil" }, "Aujourd'hui"], ["code", { activite: act }, "Le panier"], ["quiz", { activite: "algo/261229-quiz-boucles" }, "Trois"], ["jeu", { activite: "algo/261230-tri-a-la-main" }, "Trie"]] as [string, any, string][]) for (const v of ["light", "dark"]) for (const w of palette ? [1360] : [1360, 760, 480]) {
      writeFileSync(join(A, "interface.json"), JSON.stringify({ palette })); await jusqua("palette", () => js(`document.documentElement.dataset.palette===${JSON.stringify(palette)}`)); await ecran(o, titre); await taille(w); await mode(v); if (w === 1360) await js(`document.querySelector("#reglages").showPopover()`); await dodo(120); const m = await js(mesure); await js(`document.querySelector("#reglages").hidePopover()`);
      min = Math.min(min, m.min); textes += m.n; assert.deepEqual([m.faibles, m.petits, m.deborde], [[], [], 0], `${nom} ${palette} ${v} ${w}`);
    }
    await taille(1360); await mode("light"); ok(`contrastes : ${textes} textes mesurés, le plus faible à ${min} ; boutons de 40 px au moins ; aucun débordement à 1360, 760 et 480 px`);
  }
  if (veut("vide")) { for (const f of ["sujets", "index.md"]) rmSync(join(A, f), { recursive: true }); await ecran({ ecran: "accueil" }, "Aujourd'hui"); await js("location.reload()"); await dodo(300); await jusqua("vide", () => js("!!window.pret")); await photos("vide"); }
  if (veut("absent")) { enfants[0].kill(); await jusqua("alerte", () => js(`document.querySelector('#alerte').textContent.length>0`)); await photos("absent"); }
  assert.deepEqual(erreurs, []); console.log("ok  aucune erreur JavaScript");
  ws.close();
} catch (e: any) { code = 1; console.error("RATÉ  " + e.message); console.error(await Promise.race([trace(), dodo(3000)]).catch(String)); } finally {
  await Promise.all(enfants.map((c) => new Promise<void>((r) => { if (c.exitCode !== null || c.signalCode) return r(); c.on("exit", () => r()); c.kill(); }))); rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(code);
}
