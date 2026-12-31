// Monte les widgets de l'écran. Le fichier est le seul lien entre eux et avec l'IA.
const cache = new Map(), suiveurs = new Map(), montes = new Map(), $ = (s) => document.querySelector(s);
const post = (u, b) => fetch(u, { method: "POST", body: b }).then((r) => (r.ok ? r : r.text().then((t) => { throw Error(t); })));
const alerter = (t) => { $("#alerte").textContent = t; };
const prevenir = (f, sauf) => suiveurs.get(f)?.forEach((fn) => fn !== sauf && fn(cache.get(f).texte));
const marked = import("/lib/marked/lib/marked.esm.js").catch(() => null); // absent : le texte brut suffit
let execution = "";

async function relire(f) {
  if (cache.get(f)?.sale) return; // l'apprenant tape : on ne l'écrase pas
  const n = await (await fetch("/lire?f=" + encodeURIComponent(f))).json();
  if (cache.get(f)?.sale || cache.get(f)?.version === n.version) return;
  cache.set(f, n); prevenir(f);
}
const enregistrer = async (f) => {
  const c = cache.get(f), envoye = c.texte;
  try {
    const r = await (await post(`/ecrire?v=${c.version}&f=${encodeURIComponent(f)}`, envoye)).json();
    c.version = r.version; c.sale = c.texte !== envoye;
    if (r.conflit) alerter(`${f} avait changé entre-temps. Ta version est gardée, l'autre est à côté (.autre-version).`);
  } catch (e) { alerter(`${f} n'est pas enregistré : ${e.message}`); }
};
function contexte(w, menage, activite) {
  return {
    params: w.params, execution,
    suivre(f, fn) {
      if (!suiveurs.has(f)) suiveurs.set(f, new Set());
      suiveurs.get(f).add(fn); menage.push(() => suiveurs.get(f).delete(fn));
      cache.has(f) ? fn(cache.get(f).texte) : relire(f);
    },
    ecrire(f, texte, moi) { // tout de suite pour les voisins, 300 ms plus tard sur le disque
      const c = cache.get(f) ?? { version: "0" };
      Object.assign(c, { texte, sale: true }); cache.set(f, c); prevenir(f, moi);
      clearTimeout(c.minuteur); c.minuteur = setTimeout(() => enregistrer(f), 300);
    },
    noter: (ev, d = {}) => post("/noter", JSON.stringify({ activite, widget: w.widget, ev, ...d })).catch((e) => alerter("Trace non enregistrée : " + e.message)),
    async md(el, texte) { const m = await marked; m ? (el.innerHTML = m.marked.parse(texte)) : Object.assign(el, { textContent: texte }).style.setProperty("white-space", "pre-line"); },
    activites: () => fetch("/activites").then((r) => r.json()),
    ouvrir: (a) => post("/ouvrir", a),
  };
}
let tour = 0;
async function dessiner() {
  const moi = ++tour, e = await (await fetch("/ecran")).json();
  if (moi !== tour) return;
  alerter(e.erreurs.join(" ; ")); execution = e.execution;
  if (e.erreurs.length) return; // on garde le dernier écran valide
  const vus = new Set(), cols = [];
  for (const [i, c] of e.colonnes.entries()) {
    const col = Object.assign(document.createElement("div"), { className: "col" });
    col.style.flex = `${e.largeurs?.[i] ?? 1} 1 0`; cols.push(col);
    for (const w of c) {
      const cle = JSON.stringify([e.activite, w.widget, w.params]); vus.add(cle);
      if (!montes.has(cle)) {
        const el = document.createElement("section"), menage = []; el.setAttribute("aria-label", w.titre);
        const m = { el, api: {}, menage, w }; montes.set(cle, m);
        try { m.api = (await (await import(`/widgets/${w.widget}/widget.js`)).default(el, contexte(w, menage, e.activite))) ?? {}; } catch (x) { el.textContent = `Le widget « ${w.widget} » est en panne : ${x.message}`; }
      }
      col.append(montes.get(cle).el);
    }
  }
  if (moi !== tour) return;
  $("main").replaceChildren(...cols);
  $("#titre").textContent = e.titre; document.title = e.titre ? `${e.titre} · ilearn` : "ilearn"; // en dernier : le titre ne ment jamais sur ce qui est affiché
  for (const [k, m] of montes) if (!vus.has(k)) { m.api.demonter?.(); m.menage.forEach((f) => f()); montes.delete(k); }
}
addEventListener("keydown", (e) => {
  const t = (e.ctrlKey || e.metaKey ? "Mod+" : "") + e.key;
  for (const { w, api } of montes.values()) if (w.raccourcis[t]) { e.preventDefault(); e.stopPropagation(); api[w.raccourcis[t]]?.(); }
}, true);
$("#accueil").onclick = () => post("/ouvrir", "");
const flux = new EventSource("/flux"); let attente;
flux.onmessage = ({ data }) => {
  const f = JSON.parse(data);
  if (/^(ecran\.json|ecrans\/|widgets\/)|consigne\.md$/.test(f)) { clearTimeout(attente); attente = setTimeout(dessiner, 30); }
  if (cache.has(f)) relire(f);
};
flux.onerror = () => alerter("L'atelier est arrêté. Demande à ton IA de le relancer.");
flux.onopen = () => { if ($("#alerte").textContent.startsWith("L'atelier est arrêté")) dessiner(); };
await dessiner(); window.pret = true;
