const lum = (c) => { const [r, v, b] = c.match(/[\d.]+/g).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * v + 0.0722 * b; };
const [a, b] = [getComputedStyle(document.querySelector("h1")).color, getComputedStyle(document.body).backgroundColor].map(lum).sort((x, y) => y - x);
const contraste = (a + 0.05) / (b + 0.05);
if (contraste < 4.5) throw new Error(`le titre se lit mal : contraste de ${contraste.toFixed(1)}, il faut au moins 4,5`);
document.querySelector(".carte").parentElement.style.width = "300px";
const large = document.querySelector(".carte").getBoundingClientRect().width;
document.body.style.width = "";
if (large > 300) throw new Error(`sur un petit écran, .carte mesure encore ${Math.round(large)} pixels`);
