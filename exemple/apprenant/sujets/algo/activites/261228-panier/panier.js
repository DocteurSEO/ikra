const panier = [
  { nom: "pain", prix: "5" },
  { nom: "brioche", prix: 3 },
];

function total(articles) {
  let somme = 0;
  for (const a of articles) somme = somme + a.prix;
  return somme;
}

console.log(total(panier));
