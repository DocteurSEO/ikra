{
  const verifie = (articles, attendu) => { const r = total(articles); if (r !== attendu) throw new Error(`total attendu : ${attendu}, obtenu : ${JSON.stringify(r)}`); };
  verifie([{ prix: "5" }, { prix: 3 }], 8);
  verifie([{ prix: "2.5" }, { prix: "2.5" }], 5);
  verifie([], 0);
}
