// ponytail: Monaco en version AMD, la seule qui se charge sans étape de fabrication. Dépréciée : passer à la version ESM quand elle disparaîtra.
let chargement;
const monaco = () => (chargement ??= new Promise((ok, ko) => {
  const s = document.createElement("script"); s.src = "/lib/monaco-editor/min/vs/loader.js"; s.onerror = ko;
  s.onload = () => { window.require.config({ paths: { vs: "/lib/monaco-editor/min/vs" } }); window.require(["vs/editor/editor.main"], () => ok(window.monaco), ko); };
  document.head.append(s);
}));
const LANGAGES = { js: "javascript", mjs: "javascript", ts: "typescript", py: "python", c: "c", h: "c", cpp: "cpp", html: "html", css: "css", md: "markdown", json: "json", sql: "sql", java: "java", rs: "rust", go: "go", php: "php", rb: "ruby", sh: "shell" };
export default async (el, ctx) => {
  const f = ctx.params.fichier, m = await monaco().catch(() => null), sur = (n, t) => Object.assign(document.createElement(n), { textContent: t });
  const barre = Object.assign(document.createElement("p"), { className: "pied", title: f });
  barre.append(sur("strong", f.split("/").pop()), sur("span", "s'enregistre tout seul"), sur("span", m ? `${/Mac/.test(navigator.platform) ? "Ctrl+Maj+M" : "Ctrl+M"} : libérer la touche Tab` : "éditeur simple : Monaco n'est pas installé"));
  if (!m) {
    const z = Object.assign(document.createElement("textarea"), { className: "zone", spellcheck: false, ariaLabel: f }); el.append(barre, z);
    const recu = (t) => { if (z.value !== t) z.value = t; };
    z.oninput = () => ctx.ecrire(f, z.value, recu); return ctx.suivre(f, recu);
  }
  const zone = Object.assign(document.createElement("div"), { className: "zone" }); el.append(barre, zone);
  const ed = m.editor.create(zone, { value: "", language: LANGAGES[f.split(".").pop()] ?? "plaintext", automaticLayout: true, minimap: { enabled: false }, scrollBeyondLastLine: false, ariaLabel: f, padding: { top: 14 }, renderLineHighlight: "none", overviewRulerLanes: 0, hideCursorInOverviewRuler: true, scrollbar: { alwaysConsumeMouseWheel: false },
    quickSuggestions: false, suggestOnTriggerCharacters: false }); // pas de complétion : c'est l'apprenant qui écrit
  // Couleurs et taille viennent de la page : réglages de l'apprenant, interface.css de l'IA, thème du système.
  const toile = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), hexa = (c) => { toile.fillStyle = c; toile.fillRect(0, 0, 1, 1); return "#" + [...toile.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((x) => x.toString(16).padStart(2, "0")).join(""); };
  const habiller = () => {
    const s = getComputedStyle(el), sombre = parseInt(hexa(s.color).slice(1, 3), 16) > 127;
    m.editor.defineTheme("ikra", { base: sombre ? "vs-dark" : "vs", inherit: true, rules: [], colors: { "editor.background": hexa(s.backgroundColor) } }); m.editor.setTheme("ikra");
    ed.updateOptions({ fontSize: Math.round(parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.94) });
  };
  const nuit = matchMedia("(prefers-color-scheme:dark)"), perso = document.querySelector("#perso"), bientot = () => requestAnimationFrame(habiller), oeil = new MutationObserver(bientot), pose = new ResizeObserver(() => { if (!el.isConnected) return; pose.disconnect(); habiller(); }); // une fois posé dans la page
  pose.observe(el); nuit.addEventListener("change", bientot); perso.addEventListener("load", bientot); oeil.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });
  let distant = false;
  const recu = (t) => { if (ed.getValue() === t) return; distant = true; ed.executeEdits("fichier", [{ range: ed.getModel().getFullModelRange(), text: t }]); distant = false; };
  ed.onDidChangeModelContent(() => { if (!distant) ctx.ecrire(f, ed.getValue(), recu); });
  ctx.suivre(f, recu);
  return { demonter() { nuit.removeEventListener("change", bientot); perso.removeEventListener("load", bientot); oeil.disconnect(); pose.disconnect(); ed.getModel()?.dispose(); ed.dispose(); } };
};
