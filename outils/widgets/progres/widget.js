// Affiche GET /progres, sans rien calculer : tout vient des preuves, par outils/ikra.ts.
const jour = (d) => new Date(d + "T12:00").toLocaleDateString("fr", { day: "numeric", month: "long" });
const fr = (t) => String(t).replace(/(?<=«) | (?=[»:!?;])/g, "\u00a0"); // jamais un guillemet seul en début de ligne
const e = (n, { textContent = "", ...o } = {}, ...enfants) => { const x = Object.assign(document.createElement(n), o, { textContent: fr(textContent) }); x.append(...enfants.filter(Boolean)); return x; };
const STYLE = `.mon-objectif{
.obj{font-size:clamp(1.4rem,3vw,2rem);line-height:1.2;margin:.15em 0 .5em;text-wrap:balance;letter-spacing:-.02em}.sur{margin:0;font-weight:600;color:var(--accent)}
ul{list-style:none;padding:0;margin:12px 0;display:grid;gap:8px}li{display:flex;gap:10px}.gagnes li{display:block}
.marque{flex:none;width:1.5em;height:1.5em;border-radius:50%;border:2px solid var(--trait);display:grid;place-items:center;font-size:.85em;line-height:1}.fait .marque{background:var(--bien);border-color:var(--bien);color:var(--carte)}
progress{width:100%;height:10px;accent-color:var(--bien)}.pas{margin:20px 0;padding:14px;border-radius:10px;background:color-mix(in srgb,var(--accent) 9%,transparent)}.pas p{margin:0 0 10px}.pas [role=status]{margin:10px 0 0}.pas [role=status]:empty{display:none}summary{cursor:pointer;padding:6px 0}}`;

export default (el, ctx) => {
  const corps = e("div", { className: "mon-objectif" }), etat = e("p", { className: "doux" }); etat.setAttribute("role", "status");
  el.append(corps, e("style", { textContent: STYLE }));

  function objectif(p) {
    const o = p.objectif;
    if (!o) return p.suite.raison === "bienvenue"
      ? [e("p", { className: "sur", textContent: "Bienvenue" }), e("h2", { className: "obj", textContent: "Ici, tu apprends en fabriquant quelque chose à toi." }), e("p", { textContent: "Ton IA te pose quelques questions, vous choisissez un projet, et ta première activité apparaît sur cette page." })]
      : [e("p", { className: "sur", textContent: p.projet ? "Ton projet" : "Ton objectif" }), e("h2", { className: "obj", textContent: p.projet || p.but || "Il se choisit avec ton IA, à ta mesure." }), p.etape && e("p", { textContent: `Étape en cours : ${p.etape}` })];
    const faites = o.etapes.filter((x) => x.fait).length, retard = o.date < p.auj;
    const quand = o.accompli ? `Objectif accompli le ${jour(o.accompli)}` : !o.date ? "Ton objectif" : retard ? `Ton objectif, prévu le ${jour(o.date)}. La date se déplace : dis-le à ton IA.` : `Ton objectif, pour le ${jour(o.date)}`;
    const barre = faites > 0 && e("progress", { max: o.etapes.length, value: faites }); if (barre) barre.setAttribute("aria-label", `${faites} étapes prouvées sur ${o.etapes.length}`);
    return [e("p", { className: "sur", textContent: quand }), e("h2", { className: "obj", textContent: o.titre }), barre,
      e("ul", { className: "etapes" }, ...o.etapes.map((x) => { const m = e("span", { className: "marque", textContent: x.fait ? "✓" : "" }); m.setAttribute("aria-hidden", "true"); return e("li", { className: x.fait ? "fait" : "" }, m, e("span", {}, x.texte, x.fait && e("span", { className: "doux", textContent: `, prouvé le ${jour(x.fait)}` }))); }))];
  }
  function suite({ raison, activite, titre, dire }) {
    const mot = { prete: "Ta prochaine activité est prête.", reprise: "Tu y étais presque : un nouvel essai ?", rappel: "Un court rappel maintenant, et ça tient plus longtemps.", etape: "Le prochain pas vers ton objectif.", objectif: "La suite se choisit avec ton IA.", bienvenue: "Pour commencer, dis ce mot à ton IA, dans ce dossier." }[raison];
    const b = e("button", { className: "fort", textContent: activite ? titre : `Copier « ${dire} »` });
    b.onclick = () => activite ? ctx.ouvrir(activite) : navigator.clipboard.writeText(dire).then(() => { etat.textContent = "Copié. Colle-le dans la conversation avec ton IA."; }, () => { etat.textContent = `Écris à ton IA : ${dire}`; });
    return e("div", { className: "pas" }, e("p", { textContent: mot }), b, etat);
  }
  function gagne(p) {
    const groupes = p.niveaux.filter((g) => g.n && g.comps.length), out = [e("h2", { textContent: "Ce que tu as gagné" })];
    if (p.gagnes.length) out.push(e("ul", { className: "gagnes" }, ...p.gagnes.map((g) => e("li", {}, e("strong", { textContent: g.nom }), fr(` : ${g.dit}, `), e("span", { className: "doux", textContent: `prouvé le ${jour(g.le)}` })))));
    if (!groupes.length) out.push(e("p", { className: "doux", textContent: "Ta première réussite s'inscrira ici, avec sa date." }));
    else if (groupes.flatMap((g) => g.comps).length > p.gagnes.length) out.push(...groupes.map((g) => e("details", {}, e("summary", {}, e("strong", { textContent: g.comps.length }), fr(` ${g.comps.length > 1 ? "compétences" : "compétence"} : ${g.dit}`)), e("p", { className: "doux", textContent: g.comps.map((c) => c.nom).join(", ") }))));
    const avant = p.accomplis.filter((o) => o.id !== p.objectif?.id);
    if (avant.length) out.push(e("h2", { textContent: "Objectifs accomplis" }), e("ul", { className: "gagnes" }, ...avant.map((o) => e("li", {}, e("strong", { textContent: o.titre }), e("span", { className: "doux", textContent: `, le ${jour(o.accompli)}` })))));
    return out;
  }

  let tour = 0, vu = "";
  async function maj() {
    const moi = ++tour;
    try {
      const p = await ctx.progres(); if (moi !== tour) return;
      if (JSON.stringify(p) !== vu) { vu = JSON.stringify(p); etat.textContent = ""; corps.replaceChildren(...[...objectif(p), suite(p.suite), ...gagne(p)].filter(Boolean)); }
      if (p.feter.length && !document.hidden) { // le serveur ne rend chaque fête qu'une fois ; onglet caché, elle attend
        const l = await (await fetch("/fete", { method: "POST" })).json();
        if (l.length) { const t = `Objectif accompli : ${l.map((o) => o.titre).join(", ")}`; ctx.feter?.(t); if (!ctx.feter) etat.textContent = t; }
      }
      return p;
    } catch (x) { if (!vu) corps.textContent = `Les progrès ne s'affichent pas : ${x.message}`; } // sinon, on garde le dernier affichage
  }
  let attente; const bientot = () => { clearTimeout(attente); attente = setTimeout(maj, 60); };
  document.addEventListener("visibilitychange", bientot);
  maj().then((p) => ["index.md", "objectifs.json", p && `preuves/${p.auj.slice(0, 7)}.jsonl`].filter(Boolean).forEach((f) => ctx.suivre(f, bientot)));
  return { demonter() { clearTimeout(attente); document.removeEventListener("visibilitychange", bientot); } };
};
