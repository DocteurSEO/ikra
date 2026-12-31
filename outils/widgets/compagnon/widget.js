// Un fennec posé sur un livre ouvert. Il grandit avec les compétences prouvées (GET /progres) et ne rétrécit jamais.
// Règle : aucune phrase ne parle d'absence, de retard ou de série perdue.
const AGES = ["tout petit fennec", "bébé fennec", "jeune fennec", "grand fennec", "fennec adulte"], TAILLE = [0.62, 0.72, 0.82, 0.92, 1], HAUT = [54, 36, 18, 2, 0]; // HAUT : pas de vide au-dessus d'un petit
const fr = (t) => t.replace(/(?<=«) | (?=[»:!?;])/g, "\u00a0");
const YEUX = {
  ouverts: `<g class="yeux"><ellipse cx="82" cy="92" rx="8" ry="10" fill="#2e211b"/><ellipse cx="118" cy="92" rx="8" ry="10" fill="#2e211b"/><circle cx="85" cy="88" r="3" fill="#fff"/><circle cx="121" cy="88" r="3" fill="#fff"/></g>`,
  ravis: `<path d="M73 94q9-12 18 0M109 94q9-12 18 0" fill="none" stroke="#2e211b" stroke-width="4.5" stroke-linecap="round"/>`,
};
const dessin = (stade, ravi) => `<svg viewBox="0 ${HAUT[stade]} 200 ${212 - HAUT[stade]}" aria-hidden="true">
<g class="livre"><path d="M100 196q-38-16-82-6v-14q44-10 82 6q38-16 82-6v14q-44-10-82 6z" fill="var(--accent)"/><path d="M100 188q-36-15-76-6v-10q40-9 76 6q36-15 76-6v10q-40-9-76 6z" fill="#fffaf0" stroke="#d9c7a8"/></g>
<g transform="translate(100 180) scale(${TAILLE[stade]}) translate(-100 -180)"><g class="corps">
<g class="queue"><path d="M128 172q46 4 50-34q2-20-12-26q4 20-10 28q-16 8-32 6z" fill="#e6b06c"/><path d="M178 138q2-20-12-26q3 13-3 21q8 6 15 5z" fill="#6b4a37"/></g>
<path d="M68 178q-4-58 32-58t32 58q-32 10-64 0z" fill="#e6b06c"/><path d="M82 180q-2-44 18-44t18 44q-18 5-36 0z" fill="#fff1dc"/>
<ellipse cx="84" cy="178" rx="12" ry="7" fill="#fff1dc"/><ellipse cx="116" cy="178" rx="12" ry="7" fill="#fff1dc"/>
${stade > 1 ? `<path d="M70 124q30 16 60 0l2 11q-32 17-64 0z" fill="var(--accent)"/><path d="M112 134l12 26l-14-3l-6-19z" fill="var(--accent)"/>` : ""}
<g class="tete"><g class="oreilles"><path d="M66 74Q34 40 40 6q32 14 48 50z" fill="#e6b06c"/><path d="M64 62Q46 40 48 19q18 12 30 37z" fill="#f3a994"/><path d="M134 74q32-34 26-68q-32 14-48 50z" fill="#e6b06c"/><path d="M136 62q18-22 16-43q-18 12-30 37z" fill="#f3a994"/></g>
<path d="M100 46c32 0 48 18 48 40c0 24-26 42-48 42s-48-18-48-42c0-22 16-40 48-40z" fill="#e6b06c"/><path d="M100 98c8-16 44-20 47-6c-3 22-27 36-47 36s-44-14-47-36c3-14 39-10 47 6z" fill="#fff1dc"/>
${ravi ? YEUX.ravis : YEUX.ouverts}<ellipse cx="68" cy="107" rx="7" ry="4" fill="#f3a994" opacity=".7"/><ellipse cx="132" cy="107" rx="7" ry="4" fill="#f3a994" opacity=".7"/>
<path d="M94 104q6-4 12 0q-2 7-6 7t-6-7z" fill="#2e211b"/><path d="M100 111q-1 7-9 6M100 111q1 7 9 6" fill="none" stroke="#2e211b" stroke-width="2.5" stroke-linecap="round"/>
${stade > 2 ? `<g fill="none" stroke="#4a3427" stroke-width="3"><circle cx="82" cy="92" r="14"/><circle cx="118" cy="92" r="14"/><path d="M96 90q4-3 8 0"/></g>` : ""}
${stade > 3 ? `<path d="M100 28l4 9l10 1l-7.5 6.5l2.2 9.5l-8.7-5l-8.7 5l2.2-9.5l-7.5-6.5l10-1z" fill="#f2c14e" stroke="#b98618" stroke-width="1.5"/>` : ""}</g></g></g></svg>`;
const STYLE = `.compagnon{display:block;width:min(100%,220px);margin:0 auto;padding:0;border:0;background:none}.compagnon svg{display:block;width:100%;overflow:visible}.bulle{margin:8px 0 0;text-align:center;font-weight:600;text-wrap:balance}.bulle+p{text-align:center;margin:4px 0 0}.compagnon[hidden],form[hidden]{display:none}.nommer label{flex-basis:100%}.nommer input{flex:1;width:auto}.reglages{justify-content:center;gap:0;margin-top:4px}.reglages button{border-color:transparent;background:none;color:var(--doux);font-size:.88rem}
@media(prefers-reduced-motion:no-preference){.corps{animation:souffle 3.5s ease-in-out infinite;transform-origin:100px 180px}.yeux{animation:cligne 5s infinite;transform-origin:100px 92px}.queue{animation:queue 2.8s ease-in-out infinite;transform-origin:128px 170px}.saute .corps{animation:saute .7s ease-out 3}
@keyframes souffle{50%{transform:scale(1.015,.985)}}@keyframes cligne{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}@keyframes queue{50%{transform:rotate(-7deg)}}@keyframes saute{40%{transform:translateY(-12px) scale(.97,1.04)}80%{transform:scale(1.05,.94)}}}`;

export default (el, ctx) => {
  el.innerHTML = `<button class="compagnon"></button><p class="bulle" role="status"></p><p class="doux"></p><form class="rang nommer" hidden><label for="nom-compagnon">Quel nom lui donnes-tu ?</label><input id="nom-compagnon" maxlength="20" required autocomplete="off"><button class="fort">C'est son nom</button></form><div class="rang reglages"><button>Renommer</button><button>Masquer</button></div><style>${STYLE}</style>`;
  const [bete, bulle, age, form, rang] = el.children, [renommer, masquer] = rang.children, champ = form.querySelector("input");
  let moi = {}, p, n = 0, nommer = false;
  const garder = (o) => { nommer = false; ctx.ecrire("compagnon.json", JSON.stringify({ ...moi, ...o })); };

  // La première phrase réagit à la dernière preuve. Le toucher en donne une autre, toujours un fait.
  function phrases() {
    const c = p.compagnon, g = p.gagnes[0], solides = p.niveaux.filter((x) => x.n > 2).flatMap((x) => x.comps);
    return [
      { curieux: "Bonjour ! Qu'est-ce qu'on fabrique ?", retrouvailles: "Content de te voir ! On reprend par quelque chose de court ?", tetu: "Celui-là résiste. Maintenant, on sait quoi travailler.", content: "Je suis prêt. On continue ?",
        fier: g && `« ${g.nom} » : ${g.dit} !`, fete: `Objectif accompli : ${p.accomplis[0]?.titre} !` }[c.humeur],
      c.prouvees && `${c.prouvees > 1 ? `${c.prouvees} compétences prouvées` : "Une compétence prouvée"} : c'est ça qui me fait grandir.`,
      c.prochain && `Je grandis encore à ta ${c.prochain === 1 ? "première" : c.prochain + "e"} compétence prouvée.`,
      solides.length && `Sans aide, tu sais faire : ${solides[(n >> 2) % solides.length].nom}.`,
    ].filter(Boolean);
  }
  function rendre(saute) {
    if (!p) return;
    const { stade, humeur } = p.compagnon, masque = moi.masque === true, l = phrases();
    for (const x of [bete, bulle, age]) x.hidden = masque;
    el.style.cssText = masque ? "padding:0;border:0;background:none" : "";
    form.hidden = masque || (!!moi.nom && !nommer); renommer.hidden = masque || !moi.nom || nommer; masquer.textContent = masque ? `Afficher ${moi.nom || "le compagnon"}` : "Masquer";
    bete.innerHTML = dessin(stade, ["fete", "fier", "retrouvailles"].includes(humeur) || saute); bete.classList.toggle("saute", !!saute || ["fete", "fier"].includes(humeur));
    bete.setAttribute("aria-label", `${moi.nom || "Ton compagnon"}, ${AGES[stade]}. Le toucher pour qu'il parle.`);
    bulle.textContent = fr(l[n % l.length]); age.textContent = [moi.nom, AGES[stade]].filter(Boolean).join(", ");
  }
  const maj = () => ctx.progres().then((x) => { p = x; n = 0; rendre(); return x; }).catch(() => { bulle.textContent = ""; });
  bete.onclick = () => { n++; rendre(true); };
  renommer.onclick = () => { nommer = true; champ.value = moi.nom; rendre(); champ.focus(); };
  masquer.onclick = () => garder({ masque: moi.masque !== true });
  form.onsubmit = (ev) => { ev.preventDefault(); const nom = champ.value.trim(); if (nom) { garder({ nom }); bete.focus(); } };
  ctx.suivre("compagnon.json", (t) => { try { moi = Object(JSON.parse(t || "{}")); } catch { moi = {}; } if (typeof moi.nom !== "string") delete moi.nom; rendre(); });
  let attente; const bientot = () => { clearTimeout(attente); attente = setTimeout(maj, 60); };
  maj().then((x) => x && ["objectifs.json", `preuves/${x.auj.slice(0, 7)}.jsonl`].forEach((f) => ctx.suivre(f, bientot)));
  return { demonter: () => clearTimeout(attente) };
};
