// questions.json : [{ "q": "…", "choix": ["a", "b"], "juste": 1, "pourquoi": "…" }]. Sans « choix », la réponse est un texte. « juste » accepte une liste.
// Les réponses déjà données reviennent de trace.jsonl et de reponse.md : quitter puis revenir ne perd rien.
export default (el, ctx) => {
  const d = ctx.params.dossier, lire = (f) => new Promise((ok) => ctx.suivre(`${d}/${f}`, ok)); let vu = "", textes = {}, faites = {};
  el.innerHTML = `<div></div><div class="suite" hidden><h2>Tes réponses</h2><p role="status"></p><div class="rang"><button>Refaire les questions</button></div></div><div></div>`; const [corps, bilan, retour] = el.children;
  const el2 = (n, o = {}, ...enfants) => { const e = Object.assign(document.createElement(n), o); e.append(...enfants); return e; };
  const cle = (q) => q.q.slice(0, 60), pl = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  function compter(total) {
    const l = Object.values(faites), combien = (t) => l.filter(t).length; bilan.hidden = l.length < total; if (bilan.hidden) return;
    const justes = combien((r) => r.ok), doutes = combien((r) => r.ok && r.certitude !== "sur"), pieges = combien((r) => r.ok === false && r.certitude === "sur"), lues = combien((r) => r.ok == null);
    bilan.querySelector("p").textContent = [justes ? `${pl(justes, "juste")}${!doutes ? "" : doutes === justes ? ", sans en être sûr" : `, dont ${doutes} sans en être sûr`}.` : lues < total && "Rien de juste cette fois : relis les explications.", pieges && `${pl(pieges, "erreur")} dont tu étais sûr : c'est la trouvaille à raconter à ton IA.`, lues && `${pl(lues, "réponse")} que ton IA va lire.`].filter(Boolean).join(" ");
  }
  function poser(q, i, { length: total }) {
    const n = i + 1, bonnes = [q.juste].flat(), multi = Array.isArray(q.juste), f = el2("fieldset", {}, el2("legend", { textContent: `${n}. ${q.q}` }));
    const saisie = q.choix ? null : el2("textarea", { rows: 4, ariaLabel: `Réponse ${n}`, placeholder: "Écris avec tes mots." });
    const cases = (q.choix ?? []).map(() => el2("input", { type: multi ? "checkbox" : "radio", name: `q${n}` })), lignes = cases.map((c, k) => el2("label", { className: "choix" }, c, el2("span", { textContent: q.choix[k] })));
    const etat = el2("p", { className: "retour", tabIndex: -1 }), pari = el2("div", { className: "rang pari", ariaLabel: "Tu en es sûr ? Ce choix valide ta réponse." }, el2("span", { textContent: "Tu en es sûr ?" }), ...[["sur", "Sûr"], ["hesitant", "Hésitant"], ["hasard", "Au hasard"]].map(([v, t]) => el2("button", { textContent: t, onclick: () => valider(v) })));
    pari.setAttribute("role", "group"); etat.setAttribute("role", "status"); if (multi) f.append(el2("p", { className: "doux", textContent: "Plusieurs réponses possibles." }));
    f.append(...(saisie ? [saisie] : lignes), pari, etat);
    function corriger({ ok, choix = [] }) {
      f.querySelectorAll("input,textarea").forEach((x) => (x.disabled = true)); pari.hidden = true;
      lignes.forEach((l, k) => l.classList.add(...(bonnes.includes(k) ? ["juste"] : choix.includes(k) ? ["faux"] : [])));
      etat.className = `retour ${saisie ? "" : ok ? "bien" : "mal"}`; etat.textContent = saisie ? "Enregistré. Ton IA va lire ta réponse." : `${ok ? "Juste." : "Pas cette fois."} ${q.pourquoi ?? ""}`;
    }
    function valider(certitude) {
      const choix = cases.flatMap((c, k) => (c.checked ? [k] : []));
      if (saisie ? !saisie.value.trim() : !choix.length) { etat.textContent = "Réponds d'abord, puis dis si tu en es sûr."; return; }
      const r = { n, certitude, q: cle(q), ...(!saisie && { ok: choix.join() === [...bonnes].sort((a, b) => a - b).join(), choix }) };
      if (saisie) { textes[n] = `## ${n}. ${q.q}\n${saisie.value.trim()}\n\nPari : ${certitude}\n`; ctx.ecrire(`${d}/reponse.md`, Object.values(textes).join("\n")); }
      faites[n] = r; corriger(r); ctx.noter("reponse", r); etat.focus({ preventScroll: true }); compter(total);
    }
    const r = faites[n];
    if (r) { if (saisie) saisie.value = (textes[n] ?? "").replace(/^.*\n/, "").replace(/\s+Pari : \w+\s*$/, ""); r.choix?.forEach((k) => { if (cases[k]) cases[k].checked = true; }); corriger(r); }
    return f;
  }
  function rendre() {
    try { const qs = JSON.parse(vu); for (const n in faites) if (!qs[n - 1] || faites[n].q !== cle(qs[n - 1])) delete faites[n]; corps.replaceChildren(...qs.map(poser)); compter(qs.length); }
    catch (e) { corps.textContent = `questions.json illisible : ${e.message}`; }
  }
  bilan.querySelector("button").onclick = () => { faites = {}; rendre(); el.scrollIntoView(); corps.querySelector("input,textarea")?.focus(); };
  Promise.all([lire("trace.jsonl"), lire("reponse.md")]).then(([trace, rep]) => {
    for (const l of trace.split("\n")) try { const r = JSON.parse(l); if (r.ev === "reponse" && r.q) faites[r.n] = r; } catch {}
    for (const b of rep.split(/^(?=## \d+\. )/m)) { const n = b.match(/^## (\d+)\. /)?.[1]; if (n) textes[n] = b; }
    ctx.suivre(`${d}/questions.json`, (t) => { if (t !== vu) { vu = t; rendre(); } });
  });
  ctx.suivre(`${d}/retour.md`, (t) => t && ctx.md(retour, "## Le retour de ton IA\n" + t));
};
