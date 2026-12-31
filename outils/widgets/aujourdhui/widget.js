export default (el, ctx) => {
  el.innerHTML = `<div></div><h2>Tes activités</h2><ul class="liste"></ul>`;
  const [texte, , liste] = el.children;
  ctx.suivre("index.md", async (t) => {
    const partie = (n) => t.match(new RegExp(`^## ${n}\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"))?.[1].replace(/<!--.*?-->/g, "").replace(/\]\([^)]*\)/g, "]").replace(/[[\]]/g, "").trim();
    await ctx.md(texte, partie("Reprendre ici") ? `## Reprendre ici\n${partie("Reprendre ici")}\n\n## Niveau\n${partie("Niveau") || "Pas encore mesuré."}` : "## Bienvenue\nÉcris « bonjour » à ton IA dans ce dossier. Elle prépare ta première activité, et elle apparaît ici.");
  });
  ctx.activites().then((as) => {
    liste.replaceChildren(...as.map((a) => {
      const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("span");
      b.textContent = a.titre; s.textContent = [a.sujet, a.forme].filter(Boolean).join(", "); s.className = "doux"; b.append(s);
      b.onclick = () => ctx.ouvrir(a.activite); li.append(b); return li;
    }));
    if (!as.length) liste.innerHTML = `<li class="doux">Aucune pour l'instant.</li>`;
  });
};
