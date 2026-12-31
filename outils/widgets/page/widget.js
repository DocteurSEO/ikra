export default (el, ctx) => {
  const f = `${ctx.params.dossier}/page.html`, [, sujet, , id] = ctx.params.dossier.split("/"); let cadre, recu;
  const pied = document.createElement("div"), dit = document.createElement("span"), encore = document.createElement("button"); pied.className = "pied"; dit.setAttribute("role", "status"); encore.textContent = "Recommencer";
  pied.append(dit, encore); // toujours là : s'il apparaissait à la fin, le cadre changerait de taille en pleine partie
  const ouvrir = () => {
    cadre?.remove(); recu = false; dit.textContent = "Va jusqu'au bout : ton résultat s'enregistre tout seul.";
    cadre = Object.assign(document.createElement("iframe"), { className: "vue", title: "Activité" });
    cadre.sandbox = "allow-scripts"; cadre.src = `${ctx.execution}/activite/${sujet}/${id}`; el.prepend(cadre);
  };
  const ecoute = ({ source, data }) => { // l'identité vient du cadre qui parle, jamais du message ; un seul résultat par ouverture
    if (source !== cadre?.contentWindow || recu || data?.type !== "fini") return;
    const s = JSON.stringify(data.donnees ?? {}); if (s.length > 4000) return;
    recu = true; const donnees = JSON.parse(s); ctx.noter("resultat", { donnees });
    const faits = Object.entries(donnees ?? {}).filter(([, v]) => /number|string/.test(typeof v)).slice(0, 4).map(([k, v]) => `${k.replaceAll("_", " ")} : ${String(v).slice(0, 40)}`).join(", ");
    dit.textContent = `Résultat enregistré${faits && ` (${faits})`}.`;
  };
  encore.onclick = ouvrir; addEventListener("message", ecoute); el.append(pied);
  ctx.suivre(f, (t) => { encore.hidden = !t; if (t) ouvrir(); else dit.textContent = "page.html est absent."; });
  return { demonter: () => removeEventListener("message", ecoute) };
};
