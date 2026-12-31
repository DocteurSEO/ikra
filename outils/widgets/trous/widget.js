// trous.md : du Markdown. Chaque trou s'écrit {{réponse}} ou {{réponse|variante}}.
const plat = (s) => s.normalize("NFC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/^[\s¡¿]+|[\s.,;:!?…]+$/g, "").replace(/^./u, (c) => c.toLowerCase());
const nu = (s) => plat(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
export default (el, ctx) => {
  const { texte, langue } = ctx.params; let bons = [], champs = [], essais = 0, justes = 0, vu;
  el.innerHTML = `<style>.trous>div>:first-child{margin-top:0}.trou{display:inline-block;width:auto;padding:2px 8px;margin:2px;max-width:100%}.trou.bien{border-color:var(--bien)}.trou.mal{border:2px dashed var(--mal)}.trous pre{max-height:none;line-height:2.4}.trous .dit{min-height:32px;padding:2px 10px;margin-inline:0 8px}.trous [dir=rtl] .dit,.trous p:dir(rtl) .dit{margin-inline:8px 0}</style>
<form class="trous" novalidate><div dir="auto"></div>${langue ? `<label class="rang"><input type="checkbox" style="width:auto">Lire lentement</label>` : ""}
<div class="rang"><button value="sur">Sûr</button><button value="hesitant">Hésitant</button><button value="hasard">Au hasard</button><button value="voir" hidden>Voir les réponses</button></div></form><p role="status" class="doux">Remplis tout, puis dis si tu en es sûr.</p>`;
  const [, form, etat] = el.children, corps = form.firstElementChild, lent = form.querySelector("[type=checkbox]"), voir = form.querySelector("[value=voir]");
  const dire = (t, encore = true) => { // seulement une voix installée : le texte ne part pas sur internet
    const v = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.slice(0, 2) === langue.slice(0, 2)), u = new SpeechSynthesisUtterance(t);
    if (!v.length && encore) return setTimeout(dire, 800, t, false); // la liste des voix arrive un peu après la page
    if (!v.length) { etat.textContent = speechSynthesis.getVoices().length ? `Aucune voix « ${langue} » sur cet ordinateur. Ton IA peut t'aider à en ajouter une.` : "Les voix de l'ordinateur ne sont pas prêtes. Réessaie dans un instant."; return; }
    u.voice = v.find((x) => x.lang.replace("_", "-") === langue) ?? v[0]; u.lang = u.voice.lang; u.rate = lent.checked ? 0.55 : 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u);
  };
  const champ = (i, parent) => {
    const c = Object.assign(document.createElement("input"), { className: "trou", dir: "auto", size: Math.max(6, ...bons.map((b) => b[0].length)), autocomplete: "off", autocapitalize: "off", spellcheck: false, ariaLabel: `Trou ${i + 1}` });
    c.exact = !!parent.closest("code"); return (champs[i] = c); // même largeur partout : elle ne trahit pas la réponse
  };
  const juste = (c, i) => bons[i].some((b) => (c.exact ? b === c.value.trim() : plat(b) === plat(c.value)));
  form.onsubmit = (e) => {
    e.preventDefault(); const certitude = e.submitter?.value ?? "sur", vide = champs.find((c) => !c.value.trim());
    if (certitude === "voir") {
      champs.forEach((c, i) => { if (!juste(c, i)) c.value = bons[i][0]; c.readOnly = true; }); fin(true); return;
    }
    if (vide) { etat.textContent = "Il reste un trou vide. Tu ne sais pas ? Mets un tiret."; return vide.focus(); }
    const oks = champs.map(juste), faux = champs.filter((_, i) => !oks[i]);
    if (!essais++) { justes = oks.filter(Boolean).length; oks.forEach((ok, i) => ctx.noter("reponse", { n: i + 1, certitude, ok, ecrit: champs[i].value })); }
    champs.forEach((c, i) => { c.classList.toggle("bien", oks[i]); c.classList.toggle("mal", !oks[i]); c.readOnly = oks[i]; c.setAttribute("aria-invalid", !oks[i]); });
    if (!faux.length) return fin(false);
    const proche = champs.some((c, i) => !oks[i] && bons[i].some((b) => nu(b) === nu(c.value)));
    etat.className = "mal"; etat.textContent = `${faux.length === 1 ? "Un trou" : `${faux.length} trous`} à revoir, en pointillés.${proche ? " Tu y es presque : regarde les accents et les majuscules." : ""}`; voir.hidden = essais < 2; faux[0].focus();
  };
  function fin(vue) {
    form.lastElementChild.hidden = true; const phrase = `${justes} trou${justes > 1 ? "s" : ""} sur ${champs.length} du premier coup.`;
    etat.className = vue ? "doux" : "bien"; etat.textContent = vue ? `${phrase} Ferme la page et refais-le demain, sans regarder.` : phrase;
    ctx.noter("resultat", { donnees: { premier_coup: `${justes}/${champs.length}`, essais, solution_vue: vue } }); if (justes === champs.length) ctx.feter?.(phrase);
  }
  ctx.suivre(texte, async (t) => {
    if (t === vu || essais) return; vu = t; bons = []; champs = [];
    await ctx.md(corps, t.replace(/\{\{(.+?)\}\}/g, (_, r) => `⟦${bons.push(r.split("|").map((x) => x.trim())) - 1}⟧`));
    if (!bons.length) { etat.textContent = `${texte} : aucun trou. Écris-les {{comme ceci}}.`; return; }
    const blocs = langue ? [...corps.querySelectorAll("p,li:not(:has(p))")].map((b) => [b, b.textContent.replace(/⟦(\d+)⟧/g, (_, i) => bons[i][0])]) : [];
    const w = document.createTreeWalker(corps, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) ns.push(w.currentNode);
    for (const n of ns) { const m = n.data.split(/⟦(\d+)⟧/), p = n.parentElement; if (m.length > 1) n.replaceWith(...m.map((x, i) => (i % 2 ? champ(+x, p) : x))); }
    for (const [b, dit] of blocs) b.prepend(Object.assign(document.createElement("button"), { type: "button", dir: "ltr", className: "dit", textContent: "Écouter", onclick: () => dire(dit) }));
  });
  if (langue) corps.lang = langue, speechSynthesis.getVoices(); // réveille la liste, vide au premier appel
  return { demonter: () => langue && speechSynthesis.cancel() };
};
