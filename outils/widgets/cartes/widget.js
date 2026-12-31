// cartes.json : [{ "recto": "…", "verso": "…", "accepte": ["…"], "comp": "es.passe", "pourquoi": "…" }]
// Pas de calendrier ici : l'IA note une preuve par compétence, et ikra.ts calcule la prochaine date.
const plat = (s) => String(s).normalize("NFC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/^[\s¡¿]+|[\s.,;:!?…]+$/g, "").replace(/^./u, (c) => c.toLowerCase());
const nu = (s) => plat(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const h = (n, o = {}, ...e) => { const x = Object.assign(document.createElement(n), o); x.append(...e); return x; };
export default (el, ctx) => {
  const { cartes, comp, combien } = ctx.params, vises = String(comp).split(/[\s,]+/).filter(Boolean), vues = []; let file = [], total = 0, carte, vu;
  el.innerHTML = `<style>.recto{font-size:1.35rem;margin:.4em 0 .8em}.recto,.verso{overflow-wrap:anywhere}.fin{outline:0}.verso{font-size:1.2rem;font-weight:600;margin:.2em 0}</style>
<p class="doux" style="margin-top:0"></p><div class="recto" dir="auto"></div><form hidden><label>Ta réponse, de mémoire<input dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
<div class="rang"><button value="sur">Sûr</button><button value="hesitant">Hésitant</button><button value="hasard">Au hasard</button><button value="">Je ne sais pas</button></div><p class="doux">Entrée valide avec « Sûr ».</p></form><div role="status"></div>`;
  const [, avance, recto, form, suite] = el.children, champ = form.querySelector("input"), aide = form.lastElementChild;
  function poser() {
    carte = file.shift(); if (!carte) return bilan();
    avance.textContent = carte.vues ? "Une carte déjà vue revient" : `Carte ${vues.length + 1} sur ${total}`;
    ctx.md(recto, carte.recto); suite.replaceChildren(); champ.value = ""; form.hidden = false;
  }
  const suivante = () => { poser(); if (carte) champ.focus(); };
  form.onsubmit = (e) => {
    e.preventDefault(); const certitude = e.submitter?.value ?? "sur", ecrit = champ.value.trim(), bons = [carte.verso, ...(carte.accepte ?? [])];
    if (certitude && !ecrit) { aide.textContent = "Écris ta réponse, ou choisis « Je ne sais pas »."; return champ.focus(); }
    const ok = !!certitude && bons.some((b) => plat(b) === plat(ecrit)), presque = !ok && !!ecrit && bons.some((b) => nu(b) === nu(ecrit)), c = carte;
    if (!c.vues) { c.ok = ok; vues.push(c); ctx.noter("reponse", { n: vues.length, comp: c.comp, certitude: certitude || "ne sait pas", ok, ecrit }); } // seul le premier essai compte
    c.vues = (c.vues ?? 0) + 1; if (!ok && c.vues < 3) file.splice(3, 0, c);
    form.hidden = true;
    const suivant = h("button", { className: "fort", textContent: "Suivante", onclick: suivante }), rang = h("div", { className: "rang" }, suivant);
    if (!ok && ecrit) rang.append(h("button", { textContent: "Ma réponse était juste", onclick: (x) => { c.conteste = ecrit; file = file.filter((f) => f !== c); x.target.replaceWith("Noté : ton IA tranchera."); suivant.focus(); } }));
    suite.replaceChildren(h("p", { className: ok ? "bien" : "mal", textContent: ok ? "Juste." : presque ? `Presque : regarde les accents et les majuscules. Tu as écrit « ${ecrit} ».` : ecrit ? `Non. Tu as écrit « ${ecrit} ».` : "Pas grave, elle revient dans un instant." }), h("p", { className: "verso", dir: "auto", textContent: c.verso }), h("p", { textContent: c.pourquoi ?? "" }), rang);
    suivant.focus();
  };
  function bilan() {
    const justes = vues.filter((c) => c.ok).length, ratees = vues.filter((c) => !c.ok), par = {};
    for (const c of vues) { const p = (par[c.comp ?? "?"] ??= [0, 0]); p[0] += c.ok; p[1]++; }
    ctx.noter("resultat", { donnees: { premier_coup: `${justes}/${vues.length}`, par_comp: Object.fromEntries(Object.entries(par).map(([k, p]) => [k, p.join("/")])), contestees: ratees.filter((c) => c.conteste).map((c) => `${c.recto} : ${c.conteste}`), ratees: ratees.map((c) => c.recto) } });
    const phrase = `${justes} carte${justes > 1 ? "s" : ""} sur ${vues.length} retrouvée${justes > 1 ? "s" : ""} du premier coup.`;
    const liste = h("div"); ctx.md(liste, ratees.map((c) => `- ${c.recto} → **${c.verso}**`).join("\n"));
    avance.textContent = "Série finie"; recto.textContent = phrase;
    suite.replaceChildren(...(ratees.length ? [h("p", { textContent: "À garder en tête :" }), liste] : []), h("p", { className: "doux fin", tabIndex: -1, textContent: "Dis-le à ton IA : elle note ce que tu as prouvé, et la date de la prochaine révision se calcule." }));
    suite.lastElementChild.focus(); if (justes === vues.length) ctx.feter?.(phrase);
  }
  ctx.suivre(cartes, (t) => {
    if (t === vu || vues.length) return; vu = t; // une série commencée ne change pas en route
    try { file = t ? JSON.parse(t) : []; } catch (e) { avance.textContent = `${cartes} illisible : ${e.message}`; return; }
    file = file.filter((c) => !vises.length || !c.comp || vises.includes(c.comp)).map((c) => [Math.random(), { ...c }]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, combien); total = file.length;
    total ? poser() : (avance.textContent = `Aucune carte${vises.length ? " pour " + vises.join(", ") : ""} dans ${cartes}.`);
  });
};
