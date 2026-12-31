// L'énoncé, les indices un par un, puis la suite. Tout l'état vient de trace.jsonl : recharger la page ne perd rien.
export default (el, ctx) => {
  const d = ctx.params.dossier, [, sujet, , id] = d.split("/"), moi = `${sujet}/${id}`;
  el.innerHTML = `<div class="enonce"></div><div class="indices" aria-live="polite"></div><div class="rang actions"><button>Un indice</button><button>Je bloque</button><button>J'ai fini</button></div><p class="retour" role="status"></p>
<div class="suite" tabindex="-1" hidden><h2>Et maintenant ?</h2><p></p><div class="rang"><button>Copier « j'ai fini »</button><button></button><button>Continuer celle-ci</button></div></div>`;
  const [enonce, indices, rang, etat, suite] = el.children, [indice, bloque, fini] = rang.children, dit = suite.querySelector("p"), [copier, prochaine, continuer] = suite.querySelectorAll("button");
  let ouverts = 0, texte = "", trace = [], total = 0, ia = {}, mot = "", clicFini = false;
  const tete = () => texte.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)?.[0] ?? "";

  async function rendreTexte() {
    const [debut, ...ind] = texte.slice(tete().length).split(/^## Indice.*$/m), max = Math.min(ind.length, ctx.params.indices);
    indice.hidden = !max; indice.disabled = ouverts >= max; indice.textContent = ouverts >= max ? "Plus d'indice" : `Un indice (${max - ouverts})`;
    await ctx.md(enonce, debut);
    for (const s of enonce.querySelectorAll("p > strong:first-child")) if (!s.previousSibling) s.className = "surligne"; // « Réussi quand » saute aux yeux
    for (let i = indices.children.length; i < Math.min(ouverts, ind.length); i++) { const x = document.createElement("div"); await ctx.md(x, `### Indice ${i + 1}\n${ind[i]}`); indices.children.length === i && indices.append(x); }
  }
  // Ce qui est prouvé dans la trace, et rien de plus : c'est ce qui allume « J'ai fini ».
  function acquis() {
    const der = (ev) => trace.findLast((l) => l.ev === ev), v = der("verification"), rep = new Set(trace.filter((l) => l.ev === "reponse").map((l) => l.n)).size;
    if (/^tests *:/m.test(tete())) return v?.ok ? "Les tests passent. Dis à ton IA que tu as fini." : "";
    if (total) return rep >= total ? "Tu as répondu à tout. Dis à ton IA que tu as fini." : "";
    return der("resultat") ? "Ton résultat est enregistré. Dis à ton IA que tu as fini." : der("execution")?.ok ? " " : ""; // sans tests, un programme qui tourne ne prouve rien : le bouton s'allume, sans un mot
  }
  function rendreEtat() {
    const der = trace.at(-1), termine = der?.ev === "fini", bloquee = der?.ev === "bloque", recu = ia.recu >= Date.parse(der?.t) - 1000, pret = acquis();
    if (termine && suite.hidden) suivante();
    suite.hidden = !termine; rang.hidden = termine; fini.className = pret ? "fort" : "";
    dit.textContent = mot || (recu ? "Ton IA a reçu ton signal, elle regarde ton travail. Sa réponse arrive dans votre conversation." : "Ton travail est enregistré. Ton IA le lira quand tu lui écriras « j'ai fini » dans votre conversation.");
    copier.className = recu ? "" : "fort"; copier.hidden = recu;
    etat.textContent = termine ? "" : bloquee ? (recu ? "Ton IA a reçu ton signal. Va la retrouver dans votre conversation." : "C'est noté. Va dire à ton IA ce que tu as essayé : elle voit où tu en es.") : pret.trim();
    etat.classList.toggle("bien", !bloquee && !!pret);
  }
  async function suivante() { // la plus proche créée après celle-ci, sinon l'accueil
    const as = await ctx.activites(), a = as[as.findIndex((x) => x.activite === moi) - 1];
    prochaine.textContent = a ? `Activité suivante : ${a.titre}` : "Revenir à l'accueil"; prochaine.onclick = () => ctx.ouvrir(a?.activite ?? "");
  }
  indice.onclick = async () => { ouverts++; ctx.noter("indice", { n: ouverts }); await rendreTexte(); indices.lastElementChild?.scrollIntoView({ block: "nearest" }); };
  bloque.onclick = () => ctx.noter("bloque");
  fini.onclick = () => { mot = ""; clicFini = true; ctx.noter("fini"); };
  continuer.onclick = () => { ctx.noter("reprise"); fini.focus(); };
  copier.onclick = () => navigator.clipboard.writeText("j'ai fini").then(() => { mot = "Copié. Colle-le dans la conversation avec ton IA."; }, () => { mot = "La copie est bloquée ici : écris toi-même « j'ai fini » à ton IA."; }).then(rendreEtat);
  ctx.suivre(`${d}/trace.jsonl`, (t) => {
    trace = t.trim().split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    ouverts = Math.max(ouverts, ...trace.filter((l) => l.ev === "indice").map((l) => l.n)); rendreTexte(); rendreEtat();
    if (clicFini && !suite.hidden) { clicFini = false; suite.focus(); suite.scrollIntoView({ block: "nearest" }); }
  });
  ctx.suivre("ia.json", (t) => { try { ia = Object(JSON.parse(t || "{}")); } catch { ia = {}; } rendreEtat(); });
  ctx.suivre(`${d}/questions.json`, (t) => { try { total = JSON.parse(t).length; } catch { total = 0; } rendreEtat(); });
  ctx.suivre(`${d}/consigne.md`, (t) => { if (t !== texte) indices.replaceChildren(); texte = t; rendreTexte(); rendreEtat(); });
};
