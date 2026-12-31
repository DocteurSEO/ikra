// Monte les widgets de l'écran. Le fichier est le seul lien entre eux et avec l'IA.
const cache = new Map(), suiveurs = new Map(), montes = new Map(), neufs = {}, $ = (s) => document.querySelector(s), racine = document.documentElement;
const post = (u, b) => fetch(u, { method: "POST", body: b }).then((r) => (r.ok ? r : r.text().then((t) => { throw Error(t); })));
const alerter = (t) => { $("#alerte").textContent = t; };
const appeler = (fn, t) => { try { fn(t); } catch (x) { console.error(x); alerter(`Un widget n'a pas su lire un fichier : ${x.message}`); } }; // ses voisins continuent
const prevenir = (f, sauf) => suiveurs.get(f)?.forEach((fn) => fn !== sauf && appeler(fn, cache.get(f).texte));
const marked = import("/lib/marked/lib/marked.esm.js").catch(() => null); // absent : le texte brut suffit
let execution = "", parMoi = false;

async function relire(f) {
  if (cache.get(f)?.sale) return; // l'apprenant tape : on ne l'écrase pas
  const n = await (await fetch("/lire?f=" + encodeURIComponent(f))).json();
  if (cache.get(f)?.sale || cache.get(f)?.version === n.version) return;
  cache.set(f, n); prevenir(f);
}
const enregistrer = async (f) => {
  const c = cache.get(f), envoye = c.texte; c.ecritLe = Date.now();
  try {
    const r = await (await post(`/ecrire?v=${c.version}&f=${encodeURIComponent(f)}`, envoye)).json();
    c.version = r.version; c.sale = c.texte !== envoye; c.ecritLe = Date.now();
    if (r.conflit) alerter(`${f} avait changé entre-temps. Ta version est gardée, l'autre est à côté (.autre-version).`);
  } catch (e) { alerter(`${f} n'est pas enregistré : ${e.message}`); }
};
const ouvrir = (a) => { parMoi = true; return post("/ouvrir", a).catch((e) => alerter("Impossible d'ouvrir : " + e.message)); };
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
    async md(el, texte) { // du texte mis en forme : ni cadre, ni balise qui emmène la page ailleurs
      const m = await marked; if (!m) return Object.assign(el, { textContent: texte }).style.setProperty("white-space", "pre-line");
      const t = document.createElement("template"); t.innerHTML = m.marked.parse(texte); t.content.querySelectorAll("iframe,meta,base,link,script,object,embed").forEach((x) => x.remove()); el.replaceChildren(t.content);
    },
    activites: () => fetch("/activites").then((r) => r.json()),
    progres: () => fetch("/progres").then((r) => r.json()),
    ouvrir, feter,
  };
}

// ---------- Dire et fêter ----------
let finAnnonce;
function annoncer(t) { $("#annonce").textContent = t; clearTimeout(finAnnonce); finAnnonce = setTimeout(() => { $("#annonce").textContent = ""; }, 5000); }
function feter(texte) { // 1,8 s, sans jamais prendre un clic ; le texte suffit si l'on préfère le calme
  annoncer(texte);
  if (document.hidden || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  $(".paillettes")?.remove();
  const L = innerWidth, H = innerHeight, c = Object.assign(document.createElement("canvas"), { className: "paillettes", width: L, height: H }), g = c.getContext("2d"), h = Math.random, t0 = performance.now();
  const teintes = ["#f0883e", "#ffd33d", "#4493f8", "#3fb950", "#f778ba"];
  const brins = Array.from({ length: 110 }, (_, i) => ({ x: i % 2 ? L : 0, vx: (i % 2 ? -1 : 1) * L * (0.1 + h() * 0.55), vy: -H * (0.7 + h() * 0.75), a: h() * 6, va: h() * 10 - 5, l: 12 + h() * 16, c: teintes[i % 5] }));
  document.body.append(c); setTimeout(() => c.remove(), 2500);
  requestAnimationFrame(function image(t) {
    const d = Math.max(0, t - t0) / 1000; if (d > 1.8) return c.remove();
    g.clearRect(0, 0, L, H); g.globalAlpha = Math.min(1, (1.8 - d) * 2.5);
    for (const b of brins) { g.setTransform(1, 0, 0, 1, b.x + b.vx * d, H * 0.8 + b.vy * d + H * d * d * 0.75); g.rotate(b.a + b.va * d); g.fillStyle = b.c; g.fillRect(-b.l / 2, -3.5, b.l, 7); }
    g.setTransform(1, 0, 0, 1, 0, 0); requestAnimationFrame(image);
  });
}

// ---------- Réglages : interface.json, écrit par l'apprenant ici ou par l'IA dans le fichier ----------
const page = contexte({ widget: "page", params: {} }, []), vue = { nom: "", defaut: [], cols: [] };
let reglages = {}, compagnon = {};
const enObjet = (t) => { try { return Object(JSON.parse(t || "{}")); } catch { return null; } };
const partager = () => {
  const l = reglages.colonnes?.[vue.nom], ok = Array.isArray(l) && l.length === vue.cols.length && l.every((x) => x > 0);
  vue.cols.forEach((c, i) => { c.style.flex = `${(ok ? l : vue.defaut)[i] ?? 1} 1 0`; });
};
function regler(t) {
  const o = enObjet(t); if (!o) return alerter("interface.json est illisible : les réglages d'avant sont gardés.");
  reglages = o; const { theme = "", palette = "", largeur = "", taille, accent } = o, sienne = !!accent && CSS.supports("color", accent);
  Object.assign(racine.dataset, { theme, palette, largeur }); racine.toggleAttribute("data-accent", sienne);
  sienne ? racine.style.setProperty("--choisie", accent) : racine.style.removeProperty("--choisie"); if (/^#[0-9a-f]{6}$/i.test(accent)) $("#accent").value = accent;
  direNuit();
  taille >= 12 && taille <= 32 ? racine.style.setProperty("--taille", taille + "px") : racine.style.removeProperty("--taille");
  for (const i of document.querySelectorAll("#reglages [type=radio]")) i.checked = i.value === String({ theme, palette, largeur, taille: taille ?? 16 }[i.name]);
  partager();
}
const nuit = matchMedia("(prefers-color-scheme:dark)"), sombre = () => (reglages.theme ? reglages.theme === "sombre" : nuit.matches);
function direNuit() { $("#nuit").setAttribute("aria-pressed", sombre()); }
const garder = (o) => page.ecrire("interface.json", JSON.stringify({ ...reglages, ...o }, null, 1) + "\n");
$("#reglages").onchange = ({ target: i }) => (i.id === "compagnon" ? page.ecrire("compagnon.json", JSON.stringify({ ...compagnon, masque: !i.checked })) : garder({ [i.name]: i.name === "taille" ? Number(i.value) : i.value }));
nuit.onchange = direNuit; $("#nuit").onclick = () => garder({ theme: sombre() ? "clair" : "sombre" }); $("#sans-accent").onclick = () => garder({ accent: undefined });
page.suivre("compagnon.json", (t) => { compagnon = enObjet(t) ?? {}; $("#compagnon").checked = compagnon.masque !== true; });

function poignee(i) { // entre les colonnes i-1 et i : souris, flèches, Origine et Fin ; double-clic pour revenir au départ
  const p = Object.assign(document.createElement("div"), { className: "poignee", tabIndex: 0, title: "Glisse pour changer la largeur, double-clic pour revenir au départ" });
  const poids = () => vue.cols.map((c) => Number(c.style.flexGrow)), dire = () => { const l = poids(); p.setAttribute("aria-valuenow", Math.round((100 * l[i - 1]) / (l[i - 1] + l[i]))); };
  const placer = (part) => { const l = poids(), s = l[i - 1] + l[i], x = Math.min(0.8, Math.max(0.2, part)); vue.cols[i - 1].style.flexGrow = x * s; vue.cols[i].style.flexGrow = (1 - x) * s; dire(); };
  const retenir = (l) => garder({ colonnes: { ...reglages.colonnes, [vue.nom]: l?.map((x) => Math.round(x * 1000) / 1000) } });
  for (const [k, v] of Object.entries({ role: "separator", "aria-orientation": "vertical", "aria-label": "Largeur des panneaux", "aria-valuemin": 20, "aria-valuemax": 80 })) p.setAttribute(k, v);
  p.onpointerdown = (e) => { p.setPointerCapture(e.pointerId); $("main").classList.add("glisse"); };
  p.onpointermove = (e) => { if (!p.hasPointerCapture(e.pointerId)) return; const g = vue.cols[i - 1].getBoundingClientRect().left, d = vue.cols[i].getBoundingClientRect().right; placer((e.clientX - g) / (d - g)); };
  p.onlostpointercapture = () => { $("main").classList.remove("glisse"); retenir(poids()); };
  p.onkeydown = (e) => { const pas = { ArrowLeft: -0.04, ArrowRight: 0.04, Home: -1, End: 1 }[e.key]; if (!pas) return; e.preventDefault(); const l = poids(); placer(l[i - 1] / (l[i - 1] + l[i]) + pas); retenir(poids()); };
  p.ondblclick = () => retenir(undefined);
  p.dire = dire; return p;
}

// ---------- Écran ----------
let tour = 0, dessine = "", derniere = sessionStorage.derniere;
async function dessiner() {
  const moi = ++tour, [e, as] = await Promise.all([fetch("/ecran").then((r) => r.json()), page.activites()]);
  if (moi !== tour) return;
  alerter(e.erreurs.length ? `L'écran préparé par ton IA ne s'ouvre pas. Copie-lui ce message : ${e.erreurs.join(" ; ")}` : ""); execution = e.execution;
  if (e.erreurs.length) return; // on garde le dernier écran valide
  const vus = new Set(), grille = [];
  for (const c of e.colonnes) {
    const els = []; grille.push(els);
    for (const w of c) {
      const cle = JSON.stringify([e.activite, w.widget, w.params, neufs[w.widget], w.panne]); vus.add(cle);
      if (!montes.has(cle)) {
        const el = document.createElement("section"), menage = []; el.setAttribute("aria-label", w.titre); el.dataset.widget = w.widget;
        const m = { el, api: {}, menage, w }; montes.set(cle, m);
        const montage = (async () => { try { if (w.panne) throw Error(w.panne); m.api = (await (await import(`/widgets/${w.widget}/widget.js${neufs[w.widget] ? "?" + neufs[w.widget] : ""}`)).default(el, contexte(w, menage, e.activite))) ?? {}; } catch (x) { el.textContent = `Le widget « ${w.widget} » est en panne : ${x.message}`; } })();
        await Promise.race([montage, new Promise((r) => setTimeout(r, 4000))]); // un widget lent ou bloqué ne retient pas les autres
      } else montes.get(cle).api.actualiser?.();
      els.push(montes.get(cle).el);
    }
  }
  if (moi !== tour) return;
  const plan = JSON.stringify([e.nom, e.largeurs, e.colonnes.map((c) => c.length), [...vus]]), change = plan !== dessine;
  if (change) { // rien n'a bougé : on ne touche pas aux cadres, un jeu en cours recommencerait
    dessine = plan; vue.nom = e.nom || "libre"; vue.defaut = grille.map((_, i) => e.largeurs?.[i] ?? 1);
    vue.cols = grille.map((els) => { const c = document.createElement("div"); c.className = "col"; c.append(...els); return c; });
    partager(); $("main").replaceChildren(...vue.cols.flatMap((c, i) => (i ? [poignee(i), c] : [c]))); document.querySelectorAll(".poignee").forEach((p) => p.dire());
    scrollTo(0, 0);
  }
  const a = as.find((x) => x.activite === e.activite), projet = as.find((x) => x.ecran === "projet"), ici = e.nom === "projet" ? "projet" : e.activite ? "activite" : e.nom === "accueil" ? "accueil" : "";
  if (ici === "activite") derniere = sessionStorage.derniere = e.activite;
  const buts = { accueil: "", activite: (as.find((x) => x.activite === derniere) ?? as.find((x) => x.ecran !== "projet"))?.activite, projet: ici === "projet" ? e.activite : projet?.activite };
  for (const b of document.querySelectorAll("[data-va]")) {
    const but = buts[b.dataset.va]; b.hidden = but === undefined; b.onclick = () => ici !== b.dataset.va && ouvrir(but);
    b.dataset.va === ici ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  }
  $("#forme").textContent = a?.forme ?? "";
  if (change && dessine && !parMoi && $("#titre").textContent) annoncer(`Nouvel écran : ${e.titre || "préparé par ton IA"}`);
  $("#titre").textContent = e.titre; document.title = e.titre ? `${e.titre} · Ikra` : "Ikra"; // en dernier : le titre ne ment jamais sur ce qui est affiché
  if (change && parMoi) $("#titre").focus({ preventScroll: true }); parMoi = false;
  for (const [k, m] of montes) if (!vus.has(k)) { montes.delete(k); m.menage.forEach((f) => f()); try { m.api.demonter?.(); } catch (x) { console.error(x); } }
}
addEventListener("keydown", (e) => {
  const t = (e.ctrlKey || e.metaKey ? "Mod+" : "") + e.key;
  for (const { w, api } of montes.values()) if (w.raccourcis[t]) { e.preventDefault(); e.stopPropagation(); api[w.raccourcis[t]]?.(); }
}, true);
addEventListener("beforeunload", (e) => { if ([...cache.values()].some((c) => c.sale)) e.preventDefault(); });

// ---------- Ton IA : on ne montre que ce qu'on observe ----------
// « attend » vient de « ui.ts attends » (ia.json). « écrit » : un fichier a changé sans que cette page l'ait écrit.
let signe = 0, prepare = false, attend = 0;
const DICI = /(^|\/)(trace\.jsonl|en-cours\.md|ecran\.json|interface\.json|compagnon\.json|fetes\.json|ia\.json|\.[^/]*)$|\.(tmp|autre-version)$/;
function presence() {
  const s = (Date.now() - signe) / 1000, ecrit = signe && s < 12;
  const [etat, texte] = ecrit ? ["ecrit", prepare ? "Ton IA prépare une activité" : "Ton IA écrit"] : attend > Date.now() ? ["la", "Ton IA attend ton signal"] : signe ? ["", s < 90 ? "Ton IA vient d'écrire" : `Ton IA a écrit il y a ${Math.round(s / 60)} min`] : ["", "Aucun signe de ton IA pour l'instant"];
  racine.dataset.ia = ecrit && prepare ? "prepare" : ""; if ($("#ia").textContent !== texte) $("#ia").textContent = texte; $("#ia").dataset.etat = etat;
}
page.suivre("ia.json", (t) => { attend = Number(enObjet(t)?.attend) || 0; presence(); }); setInterval(presence, 3000);

const flux = new EventSource("/flux"); let attente;
flux.onmessage = ({ data }) => {
  const f = JSON.parse(data), w = f.match(/^widgets\/([\w-]+)\/widget\.js$/)?.[1];
  if (w) neufs[w] = Date.now(); // l'IA vient de changer un widget : on le remonte
  if (f === "interface.css") $("#perso").href = "/interface.css?" + Date.now();
  if (/^(ecran\.json|ecrans\/|widgets\/)|consigne\.md$/.test(f)) { clearTimeout(attente); attente = setTimeout(dessiner, 30); }
  if (/\.\w+$/.test(f) && !DICI.test(f) && !cache.get(f)?.sale && !(Date.now() - cache.get(f)?.ecritLe < 2000)) { signe = Date.now(); prepare = f.includes("/activites/"); presence(); }
  if (cache.has(f)) relire(f);
};
const ARRET = "L'atelier est arrêté";
flux.onerror = () => alerter(`${ARRET} : rien ne s'enregistre pour l'instant. Demande à ton IA de le relancer, cette page repartira toute seule.`);
flux.onopen = () => { if (!$("#alerte").textContent.startsWith(ARRET)) return; dessiner(); for (const [f, c] of cache) c.sale ? enregistrer(f) : relire(f); };
page.suivre("interface.json", regler);
await dessiner(); window.pret = true;
