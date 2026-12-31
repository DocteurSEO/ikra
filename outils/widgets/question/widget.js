// questions.json : [{ "q": "…", "choix": ["a", "b"], "juste": 1, "pourquoi": "…" }]. Sans « choix », la réponse est un texte. « juste » accepte une liste.
export default (el, ctx) => {
  const d = ctx.params.dossier, textes = {}; let vu = "";
  el.innerHTML = `<div></div><div></div>`; const [corps, retour] = el.children;
  const el2 = (n, o = {}, ...enfants) => { const e = Object.assign(document.createElement(n), o); e.append(...enfants); return e; };
  function poser(q, i) {
    const n = i + 1, bonnes = [q.juste].flat(), multi = Array.isArray(q.juste), f = el2("fieldset", {}, el2("legend", { textContent: `${n}. ${q.q}` }));
    const saisie = q.choix ? null : el2("textarea", { rows: 4, ariaLabel: `Réponse ${n}` });
    const cases = (q.choix ?? []).map((c) => el2("input", { type: multi ? "checkbox" : "radio", name: `q${n}` }));
    f.append(...(saisie ? [saisie] : cases.map((c, k) => el2("label", { className: "choix" }, c, el2("span", { textContent: q.choix[k] })))));
    const etat = el2("p", { className: "doux", textContent: "Tu en es sûr ? Choisis pour valider." }); etat.setAttribute("role", "status");
    const valider = (certitude) => {
      const pris = cases.flatMap((c, k) => (c.checked ? [k] : []));
      if (saisie ? !saisie.value.trim() : !pris.length) { etat.textContent = "Réponds d'abord."; return; }
      f.querySelectorAll("button,input,textarea").forEach((x) => (x.disabled = true));
      if (saisie) {
        textes[n] = `## ${n}. ${q.q}\n${saisie.value.trim()}\n\nPari : ${certitude}\n`;
        ctx.ecrire(`${d}/reponse.md`, Object.values(textes).join("\n")); etat.textContent = "Enregistré. Ton IA va lire ta réponse."; return ctx.noter("reponse", { n, certitude });
      }
      const ok = pris.join() === [...bonnes].sort((a, b) => a - b).join();
      etat.className = ok ? "bien" : "mal"; etat.textContent = `${ok ? "Juste." : `Non. Réponse : ${bonnes.map((k) => q.choix[k]).join(", ")}.`} ${q.pourquoi ?? ""}`;
      ctx.noter("reponse", { n, certitude, ok });
    };
    f.append(el2("div", { className: "rang" }, ...[["sur", "Sûr"], ["hesitant", "Hésitant"], ["hasard", "Au hasard"]].map(([v, t]) => el2("button", { textContent: t, onclick: () => valider(v) }))), etat);
    return f;
  }
  ctx.suivre(`${d}/questions.json`, (t) => {
    if (t === vu) return; vu = t;
    try { corps.replaceChildren(...JSON.parse(t).map(poser)); } catch (e) { corps.textContent = `questions.json illisible : ${e.message}`; }
  });
  ctx.suivre(`${d}/retour.md`, (t) => t && ctx.md(retour, "## Retour\n" + t));
};
