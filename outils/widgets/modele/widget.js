// donnees.json : { "question": "…", "attendu": 40, "tolerance": 5 }
export default (el, ctx) => {
  // 1. L'état du widget. Jamais de variable globale.
  let d = { question: "Combien de lettres dans « apprendre » ?", attendu: 9, tolerance: 0 }, essais = 0;

  // 2. Le HTML. Un vrai <button>, un <label> autour du champ, role="status" pour les messages.
  //    Jamais onclick="…" dans ce texte : la sécurité de la page le bloque.
  //    Un <div> d'abord ; ta balise <style>, si besoin, à la fin.
  el.innerHTML = `<div><p class="question"></p>
    <form><label>Ta réponse<input inputmode="decimal" autocomplete="off"></label>
    <div class="rang"><button class="fort">Valider</button></div></form><p role="status"></p></div>`;
  const question = el.querySelector(".question"), champ = el.querySelector("input"), etat = el.querySelector("[role=status]");

  // 3. Ce que fait l'apprenant. noter() raconte des faits à l'IA, sans donner de niveau.
  el.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const v = Number(champ.value.trim().replace(",", ".") || NaN);
    if (Number.isNaN(v)) { etat.textContent = "Écris un nombre."; return champ.focus(); }
    const ok = Math.abs(v - d.attendu) <= d.tolerance;
    if (++essais === 1) ctx.noter("reponse", { n: 1, ok, ecrit: champ.value });
    etat.className = ok ? "bien" : "mal"; // la couleur ne suffit jamais : le texte dit la même chose
    etat.textContent = ok ? "Juste." : v < d.attendu ? "Trop petit. Essaie encore." : "Trop grand. Essaie encore.";
    if (ok) ctx.noter("resultat", { donnees: { essais } });
  };

  // 4. Les données. suivre() rappelle la fonction à chaque changement du fichier ; texte vide s'il n'existe pas.
  ctx.suivre(ctx.params.donnees, (texte) => {
    try { if (texte) d = JSON.parse(texte); question.textContent = d.question; }
    catch (e) { etat.textContent = `${ctx.params.donnees} illisible : ${e.message}`; }
  });

  // 5. Le ménage, si tu as lancé un setInterval, un son ou un addEventListener sur window.
  return { demonter() {} };
};
