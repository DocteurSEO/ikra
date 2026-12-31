// ponytail: Monaco en version AMD, la seule qui se charge sans étape de fabrication. Dépréciée : passer à la version ESM quand elle disparaîtra.
let chargement;
const monaco = () => (chargement ??= new Promise((ok, ko) => {
  const s = document.createElement("script"); s.src = "/lib/monaco-editor/min/vs/loader.js"; s.onerror = ko;
  s.onload = () => { window.require.config({ paths: { vs: "/lib/monaco-editor/min/vs" } }); window.require(["vs/editor/editor.main"], () => ok(window.monaco), ko); };
  document.head.append(s);
}));
const LANGAGES = { js: "javascript", mjs: "javascript", ts: "typescript", py: "python", c: "c", h: "c", cpp: "cpp", html: "html", css: "css", md: "markdown", json: "json", sql: "sql", java: "java", rs: "rust", go: "go", php: "php", rb: "ruby", sh: "shell" };
export default async (el, ctx) => {
  const f = ctx.params.fichier, m = await monaco().catch(() => null);
  const pied = Object.assign(document.createElement("p"), { className: "pied", textContent: f + (m ? " · Ctrl+M (Ctrl+Maj+M sur Mac) libère la touche Tab" : " · éditeur simple : Monaco n'est pas installé") });
  if (!m) {
    const z = Object.assign(document.createElement("textarea"), { className: "zone", spellcheck: false, ariaLabel: f }); el.append(z, pied);
    const recu = (t) => { if (z.value !== t) z.value = t; };
    z.oninput = () => ctx.ecrire(f, z.value, recu); return ctx.suivre(f, recu);
  }
  const zone = Object.assign(document.createElement("div"), { className: "zone" }); el.append(zone, pied);
  const sombre = matchMedia("(prefers-color-scheme:dark)"), theme = () => m.editor.setTheme(sombre.matches ? "vs-dark" : "vs");
  const ed = m.editor.create(zone, { value: "", language: LANGAGES[f.split(".").pop()] ?? "plaintext", automaticLayout: true, minimap: { enabled: false }, fontSize: 15, scrollBeyondLastLine: false, ariaLabel: f, padding: { top: 12 },
    quickSuggestions: false, suggestOnTriggerCharacters: false }); // pas de complétion : c'est l'apprenant qui écrit
  theme(); sombre.addEventListener("change", theme);
  let distant = false;
  const recu = (t) => { if (ed.getValue() === t) return; distant = true; ed.executeEdits("fichier", [{ range: ed.getModel().getFullModelRange(), text: t }]); distant = false; };
  ed.onDidChangeModelContent(() => { if (!distant) ctx.ecrire(f, ed.getValue(), recu); });
  ctx.suivre(f, recu);
  return { demonter() { sombre.removeEventListener("change", theme); ed.getModel()?.dispose(); ed.dispose(); } };
};
