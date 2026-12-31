let clavier, stop, lancer, reste = 0;
const dire = (m) => postMessage(m);
const sortie = (texte) => { if (reste > 0) { dire({ type: "sortie", texte: texte.slice(0, reste) }); reste -= texte.length + 1; } }; // au-delà, la page n'affiche plus rien : une boucle qui écrit sans fin la figerait, bouton « Arrêter » compris
function ligne() { // bloque l'ouvrier, pas la page
  const i = new Int32Array(clavier, 0, 1); dire({ type: "attend" }); Atomics.wait(i, 0, 0);
  return new Uint8Array(clavier, 4, Atomics.exchange(i, 0, 0)).slice();
}
const absent = (l) => () => { throw Error(`${l} n'est pas encore installé. Demande à ton IA : « installe ${l} dans l'atelier ».`); };
const moteurs = {
  async js() {
    const voir = (x) => { if (typeof x === "string") return x; if (x instanceof Error || typeof x !== "object") return String(x); try { return JSON.stringify(x) ?? String(x); } catch { return String(x); } };
    for (const n of ["log", "info", "warn", "error"]) console[n] = (...a) => sortie(a.map(voir).join(" "));
    self.prompt = (q = "") => { if (q) sortie(q); return new TextDecoder().decode(ligne()).replace(/\n$/, ""); };
    return async (code) => {
      try { await new (async () => {}).constructor(code)(); }
      catch (e) { const l = e.stack?.match(/<anonymous>:(\d+):\d+/); throw Error(`${e.name ?? "Erreur"}${l ? `, ligne ${l[1] - 2}` : ""} : ${e.message ?? e}`); }
    };
  },
  async python() {
    const { loadPyodide } = await import("/moteurs/python/pyodide.mjs").catch(absent("Python"));
    const py = await loadPyodide({ indexURL: "/moteurs/python/" });
    py.setInterruptBuffer(new Uint8Array(stop)); py.setStdin({ stdin: () => new TextDecoder().decode(ligne()) });
    py.setStdout({ batched: sortie }); py.setStderr({ batched: sortie });
    return (code) => {
      const g = py.globals.get("dict")(); g.set("__name__", "__main__");
      try { py.runPython(code, { globals: g, filename: "programme.py" }); }
      catch (e) { const t = String(e.message), i = t.indexOf('  File "programme.py"'); throw Error((i < 0 ? t : t.slice(i)).trim()); } // la trace utile, sans les entrailles du moteur
      finally { py.runPython("import sys; sys.stdout.flush()"); g.destroy(); }
    };
  },
  async c() {
    const { runClang } = await import("/moteurs/clang/bundle.js").catch(absent("C")), { WASI, ConsoleStdout, Fd, wasi: d } = await import("/moteurs/wasi/index.js").catch(absent("C"));
    class Clavier extends Fd {
      reste = new Uint8Array();
      fd_fdstat_get() { return { ret: 0, fdstat: new d.Fdstat(d.FILETYPE_CHARACTER_DEVICE, 0) }; }
      fd_read(n) { if (!this.reste.length) this.reste = ligne(); const data = this.reste.slice(0, n); this.reste = this.reste.slice(n); return { ret: 0, data }; }
    }
    return async (code) => {
      let err = "", r;
      try { r = await runClang(["clang", "-O1", "-Wall", "programme.c", "-o", "a.out"], { "programme.c": code }, { stderr: (b) => { if (b) err += new TextDecoder().decode(b); } }); }
      catch (e) { throw Error(err.trim() || e.message); }
      if (err) sortie(err.trim());
      const s = ConsoleStdout.lineBuffered(sortie), w = new WASI([], [], [new Clavier(), s, s]);
      const { instance } = await WebAssembly.instantiate(r["a.out"], { wasi_snapshot_preview1: w.wasiImport }), n = w.start(instance);
      if (n) throw Error(`Le programme s'est terminé avec le code ${n}.`);
    };
  },
};
let suite = Promise.resolve();
onmessage = ({ data: m }) => (suite = suite.then(async () => {
  try {
    if (m.type === "init") { ({ clavier, stop } = m); const f = await moteurs[m.langage](); lancer = f; dire({ type: "charge" }); }
    else if (lancer) { reste = 1e5; await lancer(m.code); dire({ type: "fin" }); }
  } catch (e) { dire({ type: "erreur", texte: String(e.message).trim() }); if (!lancer) setTimeout(() => { throw e; }); }
}));
