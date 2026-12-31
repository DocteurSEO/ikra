// Où reprendre, puis les activités. Commencée ou faite : lu dans trace.jsonl, jamais supposé. Le niveau est l'affaire du widget « progres ».
const glyphe = (forme) => forme.match(/\b[23]D\b/i)?.[0].toUpperCase() ?? (/quiz|qcm|question|carte/i.test(forme) ? "?" : /bug|code|exercice|trou|algo/i.test(forme) ? "{ }" : (forme[0] ?? "•").toUpperCase());
export default async (el, ctx) => {
  el.innerHTML = `<div class="reprise" hidden><h2>Reprendre ici</h2><div></div></div><h2>Tes activités</h2><ul class="liste tuiles"></ul>`;
  const [reprise, , liste] = el.children, traces = new Map(); let as = [];
  const etat = (a) => { const t = traces.get(a.activite); return !t ? "" : /"ev":"fini"/.test(t) ? "faite" : "commencée"; };
  function rendre() {
    liste.replaceChildren(...as.map((a) => {
      const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("span"), f = document.createElement("small");
      b.dataset.glyphe = glyphe(a.forme); f.textContent = [a.forme || a.sujet, etat(a)].filter(Boolean).join(", "); f.classList.toggle("bien", etat(a) === "faite"); s.append(a.titre, f); b.append(s);
      b.onclick = () => ctx.ouvrir(a.activite); li.append(b); return li;
    }));
    if (!as.length) liste.innerHTML = `<li class="doux">Aucune pour l'instant. La première apparaîtra ici toute seule.</li>`;
  }
  const actualiser = async () => { // rappelé par la page quand l'IA ajoute une activité
    as = await ctx.activites();
    await Promise.all(as.filter((a) => !traces.has(a.activite)).map((a) => new Promise((ok) => { traces.set(a.activite, ""); ctx.suivre(`sujets/${a.activite.replace("/", "/activites/")}/trace.jsonl`, (t) => { if (traces.get(a.activite) !== t) { traces.set(a.activite, t); rendre(); } ok(); }); })));
    rendre();
  };
  ctx.suivre("index.md", (t) => {
    const ici = (t.match(/^## Reprendre ici\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] ?? "").replace(/<!--.*?-->/g, "").replace(/\]\([^)]*\)/g, "]").replace(/[[\]]/g, "").trim();
    reprise.hidden = !ici || ici === "…"; ctx.md(reprise.lastElementChild, ici);
  });
  await actualiser(); return { actualiser };
};
