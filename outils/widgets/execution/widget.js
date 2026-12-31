const LANGAGES = { js: "js", mjs: "js", py: "python", c: "c" };
export default (el, ctx) => {
  const { fichier, pari, tests } = ctx.params, langage = LANGAGES[fichier.split(".").pop()];
  if (!langage) { el.textContent = `Le navigateur ne sait pas lancer ${fichier}. Lance-le dans ton terminal, avec ton IA.`; return; }
  const touches = /Mac/.test(navigator.platform) ? "⌘ Entrée" : "Ctrl Entrée";
  el.innerHTML = `${pari ? `<label>Ton pari : que va-t-il afficher ?<input autocomplete="off"></label>` : ""}<div class="rang"><button class="fort">Lancer<kbd aria-hidden="true">${touches}</kbd></button><button hidden>Vérifier avec les tests</button><button hidden>Arrêter</button><span class="doux" role="status"></span></div><pre role="log" tabindex="0" aria-label="Sortie"></pre><form hidden><label>Le programme attend une ligne<input autocomplete="off"></label></form>`;
  const champ = pari && el.querySelector("label input"), rang = el.querySelector(".rang"), [bLancer, bTests, bStop, etat] = rang.children, pre = el.querySelector("pre"), form = el.querySelector("form"), ligne = form.querySelector("input");
  bTests.hidden = !tests;
  let code = "", essai = "", cours = null, sortie = "", pret = false, fete = false;
  const cadre = Object.assign(document.createElement("iframe"), { src: ctx.execution + "/", hidden: true, title: "Exécution" }); cadre.allow = "cross-origin-isolated";
  let enAttente = []; // clics faits avant que le cadre soit chargé
  const dire = (m) => (enAttente ? enAttente.push(m) : cadre.contentWindow.postMessage(m, ctx.execution));
  const actif = (b) => { bLancer.disabled = bTests.disabled = b; bStop.hidden = !b; if (!b) form.hidden = true; };
  const fin = (ok, erreur) => {
    if (!cours) return; const { type, attendu } = cours; cours = null; actif(false);
    const s = sortie.replace(/\n$/, "");
    if (erreur) pre.append(Object.assign(document.createElement("span"), { className: "mal", textContent: erreur }));
    if (type === "verification") { etat.className = ok ? "bien" : "mal"; etat.textContent = ok ? "Tests réussis" : "Tests ratés : le message dit ce qui était attendu."; ctx.noter(type, { ok, ...(erreur && { erreur }) }); if (ok && !fete) { fete = true; ctx.feter("Les tests passent : ton code le prouve."); } return; }
    const juste = attendu === undefined ? {} : { pari: attendu, pari_juste: ok && attendu.trim() === s.trim() };
    etat.className = "doux"; etat.textContent = attendu === undefined || !ok ? "" : juste.pari_juste ? "Pari juste." : `Tu avais prévu « ${attendu.trim()} ». D'où vient l'écart ?`;
    ctx.noter("execution", { ok, sortie: s.slice(0, 2000), ...(erreur && { erreur: erreur.slice(0, 2000) }), ...juste });
  };
  const partir = (type) => {
    if (cours) return;
    if (type === "execution" && champ && !champ.value.trim()) { etat.className = "mal"; etat.textContent = "Écris d'abord ton pari."; return champ.focus(); }
    cours = { type, attendu: type === "execution" && champ ? champ.value : undefined }; sortie = ""; pre.textContent = ""; actif(true);
    etat.className = "doux"; etat.textContent = pret ? "En cours…" : "Préparation du langage…";
    dire({ type: "run", langage, code: type === "verification" ? `${code}\n${essai}` : code });
  };
  const ecoute = ({ source, origin, data: m }) => {
    if (source !== cadre.contentWindow || origin !== ctx.execution) return;
    if (m.type === "pret") { const file = enAttente ?? []; enAttente = null; file.forEach(dire); }
    if (m.type === "charge") { pret = true; if (cours) etat.textContent = "En cours…"; }
    if (m.type === "sortie") { if (sortie.length < 1e5) { sortie += m.texte + "\n"; pre.append(m.texte + "\n"); } }
    if (m.type === "attend") { form.hidden = false; ligne.focus(); }
    if (m.type === "fin") fin(true); if (m.type === "erreur") fin(false, m.texte); if (m.type === "arret") { pret = m.garde; fin(false, "Arrêté."); }
  };
  addEventListener("message", ecoute); el.append(cadre);
  bLancer.onclick = () => partir("execution"); bTests.onclick = () => partir("verification"); bStop.onclick = () => dire({ type: "arreter" });
  form.onsubmit = (e) => { e.preventDefault(); form.hidden = true; pre.append(ligne.value + "\n"); dire({ type: "ligne", texte: ligne.value + "\n" }); ligne.value = ""; };
  ctx.suivre(fichier, (t) => (code = t)); if (tests) ctx.suivre(tests, (t) => (essai = t));
  return { lancer: () => partir("execution"), demonter: () => removeEventListener("message", ecoute) };
};
