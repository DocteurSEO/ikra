// publier : met un projet en ligne, à une adresse publique. Aucune dépendance.
// bun outils/publier.ts <commande>, ou la même chose avec node (22.18 ou plus)
//   demander <adresse> [--mot "qui je suis"]   une seule fois : donne une clé, active dès que la demande est acceptée (--code <code> : tout de suite)
//   <dossier> [--nom <projet>]  montre ce qui partirait, puis attend l'accord de l'apprenant
//   etat | garder               voir ses projets | repousser la mise en pause
//   retirer <projet>            enlève un projet
//   tout-effacer                enlève tout et rend la place
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { basename, join, relative, resolve, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const TYPES = /\.(html|css|js|mjs|json|txt|png|jpe?g|gif|webp|avif|svg|ico|woff2)$/i, TEXTE = /\.(html|css|js|mjs|json|txt|svg)$/i;
const FICHIERS_MAX = 500, TAILLE_MAX = 25e6;
const SECRETS = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-(?:ant-|proj-)?[\w-]{20,}|[sr]k_live_\w{16,}|gh[pousr]_\w{30,}|github_pat_\w{30,}|glpat-[\w-]{20}|hf_[A-Za-z]{30,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|xox[abprs]-[\w-]{10,}|ikra_[\w-]{43}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})|(?:api[_-]?key|secret|token|password|mot[_-]?de[_-]?passe)["']?\s*[:=]\s*["'][^"'\s]{16,}["']/i;
const COURRIEL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const AILLEURS = /<(?:script|link|img|iframe|audio|video|source)\b[^>]*\b(?:src|href)=["']?(?:https?:)?\/\/|url\(["']?(?:https?:)?\/\/|@import\s+["'](?:https?:)?\/\/|\bfetch\(["'`]https?:/i; // la cage du service le bloquera
const LIEU = ["GPSLatitude", Buffer.from("88250004", "hex"), Buffer.from("25880400", "hex")]; // la balise GPS d'une photo, écrite dans un sens ou dans l'autre
const empreinte = (b: Buffer) => createHash("sha256").update(b).digest("hex");

class Arret extends Error {}
const stop = (m: string): never => { throw new Arret(m); };
const poids = (n: number) => (n < 1e6 ? `${Math.ceil(n / 1e3)} Ko` : `${(n / 1e6).toFixed(1)} Mo`);

// --- La clé vit hors du projet, lisible par l'utilisateur seul. Elle n'est jamais affichée.
const CONFIG = join(process.env.XDG_CONFIG_HOME ?? (process.platform === "win32" && process.env.APPDATA ? process.env.APPDATA : join(homedir(), ".config")), "ikra");
const FICHE = join(CONFIG, "hebergement.json");
type Fiche = { service: string; slug: string; cle: string };
function fiche(): Fiche {
  if (!existsSync(FICHE)) stop("Pas encore d'adresse. Demande à l'apprenant celle qu'il veut, par exemple son prénom, puis : publier.ts demander <adresse>");
  if (process.platform !== "win32" && statSync(FICHE).mode & 0o077) chmodSync(FICHE, 0o600);
  return JSON.parse(readFileSync(FICHE, "utf8"));
}

async function appel(f: { service: string; cle?: string }, methode: string, route: string, corps?: unknown) {
  const brut = Buffer.isBuffer(corps), r = await fetch(`${f.service}/_api/${route}`, {
    method: methode, redirect: "error", // jamais de clé envoyée ailleurs
    headers: { ...(f.cle && { Authorization: `Bearer ${f.cle}` }), ...(corps !== undefined && { "Content-Type": brut ? "application/octet-stream" : "application/json" }) },
    body: corps === undefined ? undefined : brut ? (corps as Buffer<ArrayBuffer>) : JSON.stringify(corps),
  }).catch(() => stop("Le service ne répond pas. Rien n'est perdu : réessaie plus tard."));
  const j = (await r.json().catch(() => ({}))) as Record<string, any>;
  return r.ok ? j : stop(j.erreur ?? `Le service a répondu ${r.status}`);
}

async function demander(slug: string, mot: string | undefined, code: string | undefined) {
  const service = (process.env.IKRA_HEBERGEMENT ?? "https://ikra.gogokodo.com").replace(/\/$/, "");
  if (!service.startsWith("https://")) stop("Le service doit être en https.");
  if (!slug) stop("Il faut une adresse : publier.ts demander <adresse>");
  if (existsSync(FICHE)) { // une demande refusée ou effacée laisse une clé morte : elle peut être remplacée
    const f = fiche(), r = await fetch(`${f.service}/_api/etat`, { redirect: "error", headers: { Authorization: `Bearer ${f.cle}` } }).catch(() => stop("Le service ne répond pas : réessaie plus tard."));
    if (r.status !== 401) stop(`Déjà inscrit avec l'adresse ${f.slug} : publier.ts etat`);
  }
  mkdirSync(CONFIG, { recursive: true, mode: 0o700 });
  const { cle, etat } = await appel({ service }, "POST", "inscription", { slug, mot, code });
  writeFileSync(`${FICHE}.tmp`, JSON.stringify({ service, slug, cle }), { mode: 0o600 });
  renameSync(`${FICHE}.tmp`, FICHE);
  console.log(`${etat === "attente" ? "Demande envoyée. Tu pourras publier dès qu'elle sera acceptée ; pour le savoir : publier.ts etat" : "C'est prêt, tu peux publier."}\nTes projets seront à ${service}/${slug}/\nTa clé est rangée dans ${FICHE}. Ne la partage pas.`);
}

/** Seuls un projet ou une activité peuvent partir : jamais le profil, les preuves ou le journal. */
function dossierPermis(arg: string) {
  const racine = join(realpathSync(process.env.IKRA ?? resolve(import.meta.dirname, "..")), "apprenant");
  if (!existsSync(arg) || !statSync(arg).isDirectory()) stop(`Dossier introuvable : ${arg}`);
  const d = realpathSync(arg), m = relative(racine, d).split(sep);
  const projet = m[0] === "projets" && m.length >= 2, activite = m[0] === "sujets" && m[2] === "activites" && m.length >= 4;
  if (!(projet || activite) || m.some((s) => s.startsWith(".") || s === "node_modules")) stop("Seul un dossier de apprenant/projets/ ou une activité de apprenant/sujets/ peut être publié.");
  return { d, activite };
}

type Envoi = { chemin: string; source: string; sha: string; taille: number };
function inventaire(d: string, activite: boolean) {
  const envois: Envoi[] = [], laisses: string[] = [], refus: string[] = [], alertes: string[] = [];
  const page = activite && !existsSync(join(d, "index.html")) && existsSync(join(d, "page.html")); // une activité faite d'une seule page
  (function lire(sous: string) {
    for (const e of readdirSync(join(d, sous), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const local = sous ? `${sous}/${e.name}` : e.name;
      if (e.name.startsWith(".") || e.name === "node_modules" || e.isSymbolicLink()) laisses.push(local); // un lien peut mener hors du projet
      else if (e.isDirectory()) lire(local);
      else if (!e.isFile() || !TYPES.test(e.name) || (activite && (local === "tests.js" || (local === "page.html" && !page)))) laisses.push(local);
      else {
        const source = join(d, local), contenu = readFileSync(source), chemin = page && local === "page.html" ? "index.html" : local.normalize("NFC");
        if (contenu.length > TAILLE_MAX) refus.push(`${local} : plus de ${poids(TAILLE_MAX)}`);
        if (TEXTE.test(e.name)) contenu.toString("utf8").split("\n").forEach((l, i) => {
          if (SECRETS.test(l)) refus.push(`${local}:${i + 1} : ressemble à une clé ou à un mot de passe`);
          else if (COURRIEL.test(l)) alertes.push(`${local}:${i + 1} : adresse e-mail`);
          if (AILLEURS.test(l)) alertes.push(`${local}:${i + 1} : vient d'un autre site, ne marchera pas en ligne`);
        });
        else if (/exif/i.test(contenu.toString("latin1")) && LIEU.some((l) => contenu.includes(l))) alertes.push(`${local} : cette photo dit où elle a été prise. Enlève la position, ou refais-en une copie d'écran`);
        envois.push({ chemin, source, sha: empreinte(contenu), taille: contenu.length });
      }
    }
  })("");
  if (!envois.some((e) => e.chemin === "index.html")) refus.push("il manque index.html à la racine du dossier");
  if (envois.length > FICHIERS_MAX) refus.push(`plus de ${FICHIERS_MAX} fichiers`);
  return { envois, laisses, refus, alertes };
}

/** L'accord porte sur un contenu précis : si un fichier change, le code change et il faut redemander. */
async function accord(question: string, code: string, donne: string | undefined, commande: string) {
  if (donne === code) return;
  if (donne) stop("Le contenu a changé depuis l'accord, ou le code est faux. Montre à nouveau la liste à l'apprenant.");
  if (!process.stdin.isTTY) stop(`\nRien n'est envoyé. Montre ce qui précède à l'apprenant et attends son accord explicite.\nS'il dit oui : ${commande} --oui ${code}`);
  const q = createInterface({ input: process.stdin, output: process.stdout }), r = await q.question(`\n${question} (oui/non) `);
  q.close();
  if (r.trim().toLowerCase() !== "oui") stop("Rien n'est envoyé.");
}

async function publier(arg: string, nom: string | undefined, oui: string | undefined) {
  const f = fiche(), { d, activite } = dossierPermis(arg);
  const projet = nom ?? basename(d).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32).replace(/^-|-$/g, "");
  const { envois, laisses, refus, alertes } = inventaire(d, activite), url = `${f.service}/${f.slug}/${projet}/`;
  console.log(`À publier : ${url}\nPublic : toute personne qui a l'adresse pourra voir ces fichiers.\n`);
  for (const e of envois) console.log(`  ${e.chemin}  ${poids(e.taille)}`);
  console.log(`  ${envois.length} fichier(s), ${poids(envois.reduce((n, e) => n + e.taille, 0))}`);
  if (laisses.length) console.log(`\nLaissés de côté : ${laisses.slice(0, 20).join(", ")}${laisses.length > 20 ? ` et ${laisses.length - 20} autres` : ""}`);
  if (alertes.length) console.log(`\nÀ vérifier avant de dire oui :\n  ${alertes.slice(0, 20).join("\n  ")}`);
  if (refus.length) stop(`\nPublication refusée :\n  ${refus.slice(0, 20).join("\n  ")}`);
  if ((await appel(f, "GET", "etat")).etat === "attente") stop(`\nLa demande pour ${f.slug} n'est pas encore acceptée. Rien n'est envoyé : la liste ci-dessus partira plus tard, si l'apprenant est d'accord.`);
  const code = createHash("sha256").update(JSON.stringify([url, envois.map((e) => [e.chemin, e.sha])])).digest("hex").slice(0, 8);
  await accord("Publier ces fichiers ?", code, oui, `publier.ts ${JSON.stringify(arg)}${nom ? ` --nom ${nom}` : ""}`);

  const { id, manquants } = await appel(f, "POST", "publier", { projet, fichiers: envois.map((e) => [e.chemin, e.sha, e.taille]) });
  const reste = envois.filter((e, i) => manquants.includes(e.sha) && envois.findIndex((x) => x.sha === e.sha) === i);
  await Promise.all(Array.from({ length: 6 }, async () => { for (let e; (e = reste.pop()); ) {
    const contenu = readFileSync(e.source); if (empreinte(contenu) !== e.sha) stop(`${e.chemin} a changé depuis l'accord : rien de nouveau n'est envoyé. Relance sans --oui et montre la nouvelle liste.`);
    await appel(f, "PUT", `fichier/${e.sha}`, contenu);
  } }));
  const fin = await appel(f, "POST", "finir", { id });
  if (fin.etat === "relecture") return console.log(`\nBien reçu. L'équipe Ikra regarde cette version avant de la mettre en ligne : c'est automatique, pas un reproche. Si une version était déjà en ligne, elle y reste.\nCe qui a été remarqué :\n  ${fin.motifs.join("\n  ")}\nPour savoir où ça en est : publier.ts etat. Le détail est facile à enlever ? Enlève-le et publie à nouveau, sans attendre.`);
  console.log(`\nEn ligne, dans la minute : ${url}`);
}

async function main() {
  const { positionals: [cmd, a], values } = parseArgs({ allowPositionals: true, options: { nom: { type: "string" }, oui: { type: "string" }, mot: { type: "string" }, code: { type: "string" } } });
  if (cmd === "demander") return demander(a, values.mot, values.code);
  if (cmd === "etat" || cmd === "garder") {
    if (cmd === "garder") await appel(fiche(), "POST", "garder");
    const e = await appel(fiche(), "GET", "etat"), jour = (t: number) => new Date(t).toLocaleDateString("sv");
    if (e.etat === "attente") return console.log(`${fiche().service}/${e.slug}/ : demande envoyée, pas encore acceptée.`);
    console.log(`${fiche().service}/${e.slug}/ : ${e.etat}, ${poids(e.octets)} sur ${poids(e.quota)}\nSans nouvelle publication ni « garder » : pause le ${jour(e.pause_le)}, effacement le ${jour(e.efface_le)}`);
    for (const p of e.projets) console.log(`  ${p.projet} : ${p.fichiers} fichier(s)`);
    for (const p of e.relectures ?? []) console.log(`  ${p.projet} : ${p.refusee ? "nouvelle version refusée par l'équipe Ikra. Corrige-la et publie à nouveau" : "nouvelle version en relecture, pas encore en ligne"}`);
  } else if (cmd === "retirer" && a) {
    await accord(`Retirer ${a} d'Internet ?`, a, values.oui, `publier.ts retirer ${a}`);
    await appel(fiche(), "DELETE", `projet/${encodeURIComponent(a)}`);
    console.log("Retiré, dans la minute. Tes fichiers restent sur ton ordinateur.");
  } else if (cmd === "tout-effacer") {
    const { slug } = fiche();
    await accord(`Effacer tout ${slug} d'Internet et rendre la place ?`, slug, values.oui, "publier.ts tout-effacer");
    await appel(fiche(), "DELETE", "tout");
    console.log("Tout est effacé en ligne. Tes fichiers restent sur ton ordinateur.");
  } else if (cmd) return publier(cmd, values.nom, values.oui);
  else stop("publier.ts <dossier> | demander <adresse> | etat | garder | retirer <projet> | tout-effacer");
}
await main().catch((e) => { console.error(e instanceof Arret || e?.code?.startsWith?.("ERR_PARSE_ARGS") ? e.message : e); process.exitCode = 1; });
