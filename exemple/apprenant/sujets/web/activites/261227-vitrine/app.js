const heure = new Date().getHours();
document.querySelector("#etat").textContent = heure >= 7 && heure < 19 ? "Ouvert, jusqu'à 19 h" : "Fermé, à demain 7 h";

document.querySelector("button").addEventListener("click", () => {
  console.log("Une commande arrive !");
});
