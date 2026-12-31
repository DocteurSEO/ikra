// ordre.json : ["première ligne", "deuxième", …] dans le bon ordre.
export default (el, ctx) => {
  const { ordre, code } = ctx.params; let bon = [], essais = 0, vu, tenu;
  el.innerHTML = `<style>.ordre{list-style:none;padding:0;margin:0;counter-reset:l}.ordre li{counter-increment:l;display:flex;align-items:center;gap:10px;padding:4px 6px 4px 12px;margin-bottom:6px;border:1px solid var(--trait);border-radius:8px;background:var(--fond);cursor:grab}
.ordre li::before{content:counter(l);color:var(--doux);min-width:1.4em}.ordre li>span{flex:1}.ordre.code span{font:14px/1.6 ui-monospace,monospace;white-space:pre-wrap}.ordre button{padding:4px 12px}</style>
<p class="doux" style="margin-top:0">Fais glisser les lignes. Au clavier : Tab choisit une ligne, ↑ et ↓ la déplacent.</p><ol class="ordre${code ? " code" : ""}"></ol>
<div class="rang"><span>Ton ordre est bon ?</span><button value="sur">Sûr</button><button value="hesitant">Hésitant</button><button value="hasard">Au hasard</button></div><p role="status"></p>`;
  const [, , liste, rang, etat] = el.children;
  const bouger = (li, sens) => {
    const voisin = sens < 0 ? li.previousElementSibling : li.nextElementSibling; if (!voisin || rang.hidden) return;
    sens < 0 ? voisin.before(li) : voisin.after(li); li.focus();
    etat.className = "doux"; etat.textContent = `Ligne ${[...liste.children].indexOf(li) + 1} sur ${bon.length}`;
  };
  const ligne = (t) => {
    const li = document.createElement("li"), s = document.createElement("span"); s.textContent = t; li.tabIndex = 0; li.draggable = true; li.append(s);
    for (const [signe, nom, sens] of [["↑", "Monter", -1], ["↓", "Descendre", 1]]) { const b = Object.assign(document.createElement("button"), { textContent: signe, tabIndex: -1, onclick: () => bouger(li, sens) }); b.setAttribute("aria-label", `${nom} : ${t}`); li.append(b); }
    li.onkeydown = (e) => { const sens = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (sens) { e.preventDefault(); bouger(li, sens); } };
    li.ondragstart = () => (tenu = li); li.ondragover = (e) => { e.preventDefault(); if (!tenu || tenu === li || rang.hidden) return; const r = li.getBoundingClientRect(); e.clientY < r.top + r.height / 2 ? li.before(tenu) : li.after(tenu); };
    return li;
  };
  rang.onclick = ({ target: b }) => {
    if (!b.value) return; const l = [...liste.children].map((li) => li.firstChild.textContent), ok = l.every((t, i) => t === bon[i]), debut = ok ? l.length : l.findIndex((t, i) => t !== bon[i]);
    if (!essais++) ctx.noter("reponse", { n: 1, certitude: b.value, ok, a_leur_place: `${l.filter((t, i) => t === bon[i]).length}/${l.length}` });
    etat.className = ok ? "bien" : "mal";
    if (!ok) { etat.textContent = debut ? `Le début est bon jusqu'à la ligne ${debut}. Qu'est-ce qui doit venir juste après ?` : "La première ligne n'est pas la bonne. Par quoi faut-il commencer ?"; return; }
    rang.hidden = true; etat.textContent = `C'est le bon ordre${essais > 1 ? `, au bout de ${essais} essais` : ", du premier coup"}. Explique à ton IA pourquoi deux lignes ne peuvent pas s'échanger.`;
    ctx.noter("resultat", { donnees: { essais } }); if (essais === 1) ctx.feter?.("Le bon ordre, du premier coup.");
  };
  ctx.suivre(ordre, (t) => {
    if (t === vu || essais) return; vu = t;
    try { bon = JSON.parse(t || "[]"); } catch (e) { etat.textContent = `${ordre} illisible : ${e.message}`; return; }
    if (new Set(bon).size < 2) { etat.textContent = `${ordre} : il faut au moins deux lignes différentes.`; return; }
    let m; do m = bon.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); while (m.every((x, i) => x === bon[i]));
    liste.replaceChildren(...m.map(ligne)); etat.textContent = "";
  });
};
