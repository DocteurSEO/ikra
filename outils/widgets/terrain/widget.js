// etapes.json : [{ "faire": "…", "attention": "…", "minutes": 5, "mesure": "Largeur", "unite": "mm", "vise": 99, "tolerance": 2 }]
export default (el, ctx) => {
  const { etapes, dossier } = ctx.params; let liste = [], i = 0, essai = 1, faits = [], avant = [], vu, tic, veille;
  const h = (n, o = {}, ...e) => { const x = Object.assign(document.createElement(n), o); x.append(...e); return x; };
  const nombre = (x) => x.toLocaleString("fr-FR"), cible = (e) => `${nombre(e.vise)} ± ${nombre(e.tolerance ?? 0)} ${e.unite ?? ""}`.trim();
  el.innerHTML = `<style>.terrain{font-size:1.15rem}.terrain>:first-child{margin-top:0}.terrain .faire{font-size:1.6rem;line-height:1.35;font-weight:600;margin:.2em 0 .6em;outline:0}.terrain button{min-height:56px;padding:8px 22px}.terrain input{max-width:10em;margin-inline-start:.4em;font-size:1.4rem}.terrain output{font-size:2.4rem;font-weight:700;font-variant-numeric:tabular-nums}</style><div class="terrain"></div><p role="status"></p>`;
  const [, corps, etat] = el.children;
  const sonner = () => { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.7); o.onended = () => a.close(); };
  const minuteur = (min) => {
    const s = h("output", { textContent: `${min} min` }), b = h("button", { textContent: "Lancer le minuteur" }); s.setAttribute("role", "timer");
    b.onclick = () => { // l'heure de fin fait foi : un onglet endormi ne fausse rien
      const fin = Date.now() + min * 6e4; clearInterval(tic); b.textContent = "Relancer";
      const battre = () => { const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); s.textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`; if (!r) { clearInterval(tic); sonner(); etat.textContent = "C'est l'heure."; } };
      battre(); tic = setInterval(battre, 250);
    };
    return h("div", { className: "rang" }, s, b);
  };
  function poser(message = "", classe = "doux") {
    clearInterval(tic); etat.textContent = i < liste.length ? message : ""; etat.className = classe; if (i >= liste.length) return bilan();
    const e = liste[i], num = "vise" in e, champ = num && h("input", { inputMode: "decimal", autocomplete: "off" }), ici = i, titre = h("p", { className: "faire", tabIndex: -1, textContent: e.faire });
    const passer = (fait) => {
      const v = num ? Number(champ.value.trim().replace(",", ".") || NaN) : null;
      if (fait && num && Number.isNaN(v)) { etat.className = "mal"; etat.textContent = "Écris la mesure en chiffres."; return champ.focus(); }
      const ok = fait && (!num || Math.abs(v - e.vise) <= (e.tolerance ?? 0) + 1e-9);
      faits[ici] = { fait, ok, v }; if (num && fait) ctx.noter("reponse", { n: ici + 1, ok, ecrit: `${v} ${e.unite ?? ""}`.trim() });
      i++; veille ??= navigator.wakeLock?.request("screen").catch(() => null); // les mains prises, l'écran reste allumé
      poser(!fait ? "Noté comme pas réussi. Continue si tu peux." : !num ? "" : ok ? `${nombre(v)} ${e.unite ?? ""} : dans la tolérance.` : `${nombre(v)} ${e.unite ?? ""} : hors tolérance, il fallait ${cible(e)}.`, !fait || !ok ? "mal" : "bien"); corps.querySelector(".faire")?.focus();
    };
    corps.replaceChildren(h("p", { className: "doux", textContent: `Étape ${i + 1} sur ${liste.length}${essai > 1 ? `, essai ${essai}` : ""}` }), titre, ...(e.attention ? [h("p", { className: "mal", textContent: `Attention : ${e.attention}` })] : []), ...(e.minutes ? [minuteur(e.minutes)] : []),
      ...(num ? [h("label", {}, `${e.mesure ?? "Mesure"}${e.unite ? ` (${e.unite})` : ""} `, champ)] : []), ...(avant[i]?.v != null ? [h("p", { className: "doux", textContent: `La dernière fois : ${nombre(avant[i].v)} ${e.unite ?? ""}` })] : []),
      h("div", { className: "rang" }, h("button", { className: "fort", textContent: "C'est fait", onclick: () => passer(true) }), h("button", { textContent: "Pas réussi", onclick: () => passer(false) })));
    if (champ) champ.onkeydown = (k) => k.key === "Enter" && passer(true);
  }
  function bilan() {
    const mes = faits.flatMap((f, k) => (f.v != null && f.fait ? [[f, liste[k]]] : [])), bonnes = mes.filter(([f]) => f.ok).length, ratees = faits.flatMap((f, k) => (f.fait ? [] : [k + 1])), zone = h("textarea", { rows: 3 });
    ctx.noter("resultat", { donnees: { essai, mesures: mes.map(([f, e]) => `${e.mesure ?? "mesure"} ${f.v} (visé ${cible(e)})`), ratees } });
    const b = h("button", { className: "fort", textContent: "Enregistrer" });
    b.onclick = () => { if (!zone.value.trim()) return zone.focus(); ctx.ecrire(`${dossier}/reponse.md`, `## Bilan, essai ${essai}\n${zone.value.trim()}\n`); etat.className = "doux"; etat.textContent = "Enregistré. Montre une photo à ton IA, ou le résultat à quelqu'un : c'est ce qui en fera une preuve."; };
    const phrase = mes.length ? `${bonnes} mesure${bonnes > 1 ? "s" : ""} sur ${mes.length} dans la tolérance.` : `${faits.filter((f) => f.fait).length} étapes faites sur ${liste.length}.`;
    corps.replaceChildren(h("p", { className: "faire", tabIndex: -1, textContent: phrase }), ...(mes.length ? [h("ul", {}, ...mes.map(([f, e]) => h("li", { textContent: `${e.mesure ?? "Mesure"} : ${nombre(f.v)} pour ${cible(e)}${f.ok ? "" : ", hors tolérance"}` })))] : []),
      h("label", {}, "Qu'est-ce que tu feras autrement la prochaine fois ?", zone), h("div", { className: "rang" }, b, h("button", { textContent: "Recommencer", onclick: () => { avant = faits; faits = []; i = 0; essai++; poser(); corps.querySelector(".faire").focus(); } })));
    if (mes.length && bonnes === mes.length && !ratees.length) ctx.feter?.(phrase);
  }
  ctx.suivre(etapes, (t) => {
    if (t === vu || i) return; vu = t;
    try { liste = JSON.parse(t || "[]"); } catch (e) { etat.textContent = `${etapes} illisible : ${e.message}`; return; }
    liste.length ? poser() : (etat.textContent = `${etapes} est vide ou absent.`);
  });
  return { demonter() { clearInterval(tic); veille?.then((v) => v?.release()); } };
};
