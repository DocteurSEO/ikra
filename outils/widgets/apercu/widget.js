// Assemble la page et ses fichiers voisins dans page.html, montré par l'origine isolée : ni réseau, ni accès au dossier.
// Le cadre isolé bloque les formulaires avant même « submit » : la sonde le déclenche elle-même.
const sonde = (n) => `<script>{const d=(type,texte,ligne)=>parent.postMessage({type,texte,ligne,n:${n}},"*"),t=(v)=>{try{return v instanceof Element?v.outerHTML:typeof v=="object"?JSON.stringify(v):String(v)}catch{return String(v)}};d("vue");
addEventListener("error",e=>d("erreur",e.message,e.lineno));addEventListener("unhandledrejection",e=>d("erreur",String(e.reason)));for(const k of["log","warn","error"])console[k]=(...x)=>d("console",x.map(t).join(" "));window.alert=(x)=>d("console","alert : "+t(x));
addEventListener("click",e=>{const b=e.target.closest?.("button,input"),f=b?.form;if(!f||e.defaultPrevented||!["submit","image"].includes(b.type))return;e.preventDefault();if((f.noValidate||f.reportValidity())&&f.dispatchEvent(new SubmitEvent("submit",{submitter:b,bubbles:true,cancelable:true})))d("console","Le formulaire part et la page se recharge. Pour l'éviter : e.preventDefault().")})}</script>`.replaceAll("\n", "");
const essai = (n, code) => `<script>addEventListener("load",async()=>{let r={ok:true};try{await(async()=>{${code}\n})()}catch(e){r={ok:false,texte:e.message}}parent.postMessage({type:"verification",n:${n},...r},"*")})</script>`;
export default (el, ctx) => {
  const { dossier, page, tests } = ctx.params, sortie = `${dossier}/page.html`, [, sujet, , id] = dossier.split("/"), textes = {}; let n = Date.now(), connu = false, vue = 0, verif = false, plan = [], minuteur, relance;
  el.innerHTML = `<div style="padding:8px 12px;border-bottom:1px solid var(--trait)"><div class="rang" style="margin:0"><label>Largeur <select style="font:inherit;color:inherit;background:var(--fond);border:1px solid var(--trait);border-radius:8px;min-height:40px;padding:0 8px"><option value="">ordinateur</option><option value="375px">téléphone</option></select></label>${tests ? "<button>Vérifier</button>" : ""}<span role="status"></span></div><pre role="log" tabindex="0" aria-label="Console" style="max-height:9em;margin-top:8px" hidden></pre></div><iframe class="vue" sandbox="allow-scripts" title="Aperçu de ta page"></iframe>`;
  const cadre = el.lastElementChild, choix = el.querySelector("select"), etat = el.querySelector("[role=status]"), log = el.querySelector("pre");
  choix.onchange = () => Object.assign(cadre.style, { maxWidth: choix.value, alignSelf: "center" });
  const lire = (f) => { if (f in textes) return textes[f]; textes[f] = ""; ctx.suivre(f, (t) => { textes[f] = t; plusTard(); }); return textes[f]; };
  const voisin = (u) => (/^(\w+:|\/)/.test(u) ? "" : new URL(u, `http://x/${page}`).pathname.slice(1)); // un lien absolu ou externe reste tel quel
  function fabriquer() {
    const d = new DOMParser().parseFromString(textes[page], "text/html"), suivis = [];
    for (const l of d.querySelectorAll("link[rel=stylesheet][href]")) { const f = voisin(l.getAttribute("href")); if (f.endsWith(".css")) l.replaceWith(Object.assign(d.createElement("style"), { textContent: lire(f) })); }
    for (const s of d.querySelectorAll("script[src]")) { const f = voisin(s.getAttribute("src")); if (!f.endsWith(".js")) continue; const c = lire(f).replaceAll("</script", "<\\/script"); s.removeAttribute("src"); s.textContent = c; suivis.push([f, c]); if (s.defer) d.body.append(s); }
    n++; const html = `<!doctype html>${d.documentElement.outerHTML}`.replace(/<head>/, (x) => x + sonde(n)) + (verif ? essai(n, textes[tests]) : "");
    plan = suivis.filter(([, c]) => c).map(([f, c]) => [f, html.slice(0, html.indexOf(c)).split("\n").length, c.split("\n").length]);
    ctx.ecrire(sortie, html, lu); if (!verif) etat.textContent = ""; log.textContent = ""; log.hidden = true; vue = 0; clearTimeout(relance); relance = setTimeout(montrer, 380, 0);
  }
  function montrer(fois) { // la page dit son numéro : tant que ce n'est pas le bon, le disque n'est pas à jour
    if (vue === n) return; if (fois > 12) { etat.textContent = "L'aperçu ne répond pas."; return; }
    cadre.src = `${ctx.execution}/activite/${sujet}/${id}?${n}.${fois}`; relance = setTimeout(montrer, 250 + 150 * fois, fois + 1);
  }
  const plusTard = () => { clearTimeout(minuteur); minuteur = setTimeout(() => connu && textes[page] && fabriquer(), 250); };
  const lu = () => { connu = true; plusTard(); };
  const verifier = () => { if (!tests) return; verif = true; etat.className = "doux"; etat.textContent = "Vérification…"; fabriquer(); verif = false; };
  const ecoute = ({ source, data: m }) => {
    if (source !== cadre.contentWindow || m?.n !== n) return;
    if (m.type === "vue") { vue = n; clearTimeout(relance); }
    if (m.type === "verification" && etat.textContent === "Vérification…") { etat.className = m.ok ? "bien" : "mal"; etat.textContent = m.ok ? "Tests réussis" : `Tests ratés : ${m.texte}`; ctx.noter("verification", { ok: m.ok, ...(!m.ok && { erreur: String(m.texte).slice(0, 500) }) }); }
    if (["console", "erreur"].includes(m.type) && log.childNodes.length < 200) {
      const [f, debut] = plan.find(([, a, l]) => m.ligne >= a && m.ligne < a + l) ?? [];
      log.hidden = false; log.append(Object.assign(document.createElement("span"), { className: m.type === "erreur" ? "mal" : "", textContent: `${m.texte}${f ? ` (${f.split("/").pop()}, ligne ${m.ligne - debut + 1})` : ""}\n` }));
    }
  };
  addEventListener("message", ecoute); if (tests) { el.querySelector("button").onclick = verifier; ctx.suivre(tests, (t) => (textes[tests] = t)); }
  lire(page); ctx.suivre(sortie, lu);
  return { verifier, demonter() { removeEventListener("message", ecoute); clearTimeout(minuteur); clearTimeout(relance); } };
};
