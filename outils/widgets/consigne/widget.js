export default (el, ctx) => {
  const f = `${ctx.params.dossier}/consigne.md`; let ouverts = 0, texte = "";
  el.innerHTML = `<div></div><div class="rang"><button>Un indice</button><button>Je bloque</button><button class="fort">J'ai fini</button></div><p class="doux" role="status"></p>`;
  const [corps, rang, etat] = el.children, [indice, bloque, fini] = rang.children;
  const rendre = () => {
    const [debut, ...ind] = texte.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").split(/^## Indice.*$/m), max = Math.min(ind.length, ctx.params.indices);
    indice.disabled = ouverts >= max; indice.textContent = `Un indice (${max - ouverts})`; indice.hidden = !max;
    return ctx.md(corps, debut + ind.slice(0, ouverts).map((t, i) => `\n### Indice ${i + 1}\n${t}`).join(""));
  };
  indice.onclick = () => { ouverts++; ctx.noter("indice", { n: ouverts }); rendre(); };
  const signal = (ev, t) => () => { ctx.noter(ev); etat.textContent = t; };
  bloque.onclick = signal("bloque", "Noté. Dis à ton IA ce que tu as essayé, elle voit où tu en es.");
  fini.onclick = signal("fini", "Noté. Retourne voir ton IA, elle va regarder ton travail.");
  ctx.suivre(f, (t) => { texte = t; rendre(); });
};
