// oral.json : { "texte": "…", "langue": "es-ES", "secondes": 30, "criteres": ["On entend…"] }. Aucun son ne quitte cette page.
const SEUIL = 0.12, PAUSE = 0.6; // ponytail: silence = 12 % du volume maximal ; à régler si une pièce bruyante fausse les pauses
const h = (n, o = {}, ...e) => { const x = Object.assign(document.createElement(n), o); x.append(...e); return x; };
export function analyser(b) { // enveloppe du volume par tranches de 50 ms, puis durée parlée et pauses
  const d = b.getChannelData(0), pas = Math.round(b.sampleRate / 20), env = [];
  for (let i = 0; i < d.length; i += pas) { let s = 0; const f = Math.min(i + pas, d.length); for (let k = i; k < f; k++) s += d[k] * d[k]; env.push(Math.sqrt(s / (f - i))); }
  const max = Math.max(...env, 1e-4), voix = env.map((v) => v / max > SEUIL), a = voix.indexOf(true), z = voix.lastIndexOf(true); if (a < 0) return {}; let pauses = 0, trou = 0;
  for (let i = a; i <= z; i++) { trou = voix[i] ? 0 : trou + 1; if (trou === PAUSE * 20) pauses++; }
  return { env: env.map((v) => v / max), duree: Math.round((z - a + 1) / 2) / 10, pauses };
}
export default (el, ctx) => {
  let o = {}, prises = [], rec, flux, son, lecture, tic, vu;
  el.innerHTML = `<style>.oral svg{width:100%;height:56px;display:block}.oral .prise{border-top:1px solid var(--trait);padding:10px 0}.oral .texte{font-size:1.2rem}.oral .texte>:first-child{margin-top:0}</style><div class="oral"><div class="texte" dir="auto"></div><div class="rang"><button hidden>Écouter le modèle</button><button class="fort">M'enregistrer</button><output class="doux"></output></div><p role="status" class="doux">Ctrl+Entrée démarre et arrête (Cmd+Entrée sur Mac). Ta voix ne quitte pas cette page.</p><div></div></div>`;
  const [texte, rang, etat, liste] = el.lastElementChild.children, [modele, bouton, chrono] = rang.children;
  const audio = () => (son ??= new AudioContext()), dire = (t, c = "doux") => { etat.className = c; etat.textContent = t; };
  modele.onclick = (e) => {
    const v = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.slice(0, 2) === o.langue.slice(0, 2)); if (!v.length) return e ? setTimeout(modele.onclick, 800) : dire(speechSynthesis.getVoices().length ? `Aucune voix « ${o.langue} » sur cet ordinateur.` : "Les voix de l'ordinateur ne sont pas prêtes. Réessaie dans un instant.", "mal");
    const u = new SpeechSynthesisUtterance(texte.textContent); u.voice = v.find((x) => x.lang.replace("_", "-") === o.langue) ?? v[0]; u.lang = u.voice.lang; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u);
  };
  const ecouter = (b) => { lecture?.stop(); lecture = audio().createBufferSource(); lecture.buffer = b; lecture.connect(audio().destination); lecture.start(); };
  const arreter = () => { clearInterval(tic); if (rec?.state === "recording") rec.stop(); flux?.getTracks().forEach((t) => t.stop()); flux = null; bouton.textContent = "M'enregistrer"; }; // le voyant du micro s'éteint
  async function enregistrer() {
    if (flux) return arreter(); speechSynthesis.cancel(); lecture?.stop();
    try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return dire(e.name === "NotFoundError" ? "Aucun micro trouvé." : "Le micro est refusé. Autorise-le à gauche de l'adresse, puis recommence.", "mal"); }
    const bouts = [], debut = Date.now(), max = o.secondes ?? 60; rec = new MediaRecorder(flux); rec.ondataavailable = (e) => bouts.push(e.data);
    rec.onstop = async () => { try { ajouter(await audio().decodeAudioData(await new Blob(bouts).arrayBuffer())); } catch { dire("Prise trop courte, recommence.", "mal"); } };
    rec.start(); bouton.textContent = "Arrêter"; dire("Ça enregistre. Parle.");
    tic = setInterval(() => { const s = Math.floor((Date.now() - debut) / 1000); chrono.textContent = `${s} s sur ${max}`; if (s >= max) arreter(); }, 200);
  }
  bouton.onclick = enregistrer;
  function ajouter(b) {
    const { env, duree, pauses } = analyser(b); if (!duree) return dire("Je n'ai rien entendu. Vérifie que le bon micro est choisi.", "mal");
    const n = prises.push(b), toile = h("div"), l = 800 / env.length;
    toile.innerHTML = `<svg viewBox="0 0 800 56" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="${env.map((v, i) => `M${(i * l).toFixed(1)} ${(28 - v * 27).toFixed(1)}h${Math.max(1, l - 1).toFixed(1)}v${Math.max(1, v * 54).toFixed(1)}h-${Math.max(1, l - 1).toFixed(1)}z`).join("")}"/></svg>`;
    const cases = (o.criteres ?? []).map((c) => [c, h("input", { type: "checkbox" })]), valider = h("button", { textContent: "Garder ce bilan" });
    valider.onclick = () => { const oui = cases.filter(([, c]) => c.checked).map(([t]) => t), non = cases.filter(([, c]) => !c.checked).map(([t]) => t); ctx.noter("resultat", { donnees: { prise: n, duree, pauses, entendu: oui, pas_entendu: non } }); valider.disabled = true; dire(non.length ? `Noté. Pour la prochaine prise, un seul but : « ${non[0]} »` : "Tu entends tout ce que tu cherchais. Maintenant, dis-le à quelqu'un pour de vrai."); };
    const jouer = h("button", { textContent: `Réécouter la prise ${n}`, onclick: () => ecouter(b) });
    liste.prepend(h("div", { className: "prise" }, h("div", { className: "rang" }, jouer, h("span", { className: "doux", textContent: `${duree.toLocaleString("fr-FR")} s, ${pauses} pause${pauses > 1 ? "s" : ""}` })), toile,
      ...(cases.length ? [h("p", { textContent: "Réécoute-toi, puis coche ce que tu entends vraiment :" }), ...cases.map(([t, c]) => h("label", { className: "choix" }, c, h("span", { textContent: t })))] : []), valider));
    dire(`Prise ${n} prête. Réécoute-la avant de la juger.`); jouer.focus();
  }
  ctx.suivre(ctx.params.oral, (t) => {
    if (t === vu) return; vu = t; try { o = JSON.parse(t || "{}"); } catch (e) { return dire(`${ctx.params.oral} illisible : ${e.message}`, "mal"); }
    ctx.md(texte, o.texte ?? ""); modele.hidden = !(o.langue && o.texte); if (o.langue) { texte.lang = o.langue; speechSynthesis.getVoices(); }
  });
  return { enregistrer, demonter() { arreter(); lecture?.stop(); speechSynthesis.cancel(); son?.close(); } };
};
