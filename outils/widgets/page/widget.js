export default (el, ctx) => {
  const f = `${ctx.params.dossier}/page.html`, [, sujet, , id] = ctx.params.dossier.split("/"); let cadre, recu;
  const pied = Object.assign(document.createElement("p"), { className: "pied" }); pied.setAttribute("role", "status");
  const ouvrir = () => {
    cadre?.remove(); recu = false; pied.textContent = "";
    cadre = Object.assign(document.createElement("iframe"), { className: "vue", title: "Activité" });
    cadre.sandbox = "allow-scripts"; cadre.src = `${ctx.execution}/activite/${sujet}/${id}`; el.prepend(cadre);
  };
  const ecoute = ({ source, data }) => { // l'identité vient du cadre qui parle, jamais du message ; un seul résultat par ouverture
    if (source !== cadre?.contentWindow || recu || data?.type !== "fini") return;
    const s = JSON.stringify(data.donnees ?? {}); if (s.length > 4000) return;
    recu = true; ctx.noter("resultat", { donnees: JSON.parse(s) });
    pied.textContent = "Résultat enregistré. "; pied.append(Object.assign(document.createElement("button"), { textContent: "Recommencer", onclick: ouvrir }));
  };
  addEventListener("message", ecoute); el.append(pied);
  ctx.suivre(f, (t) => { if (t) ouvrir(); else pied.textContent = "page.html est absent."; });
  return { demonter: () => removeEventListener("message", ecoute) };
};
