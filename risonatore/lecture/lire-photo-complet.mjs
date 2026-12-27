/* Une photo -> les mots du Master, replacés sur la page. Réutilise vision.mjs d'Astrolabe (aucune modification). */
import { redresser, ressemble } from "./lire-master.mjs";
const REPERES = ["Date d'activité", "Nbr. Part.", "Nom de l'activité", "Durée (min)", "Ressource"], reperes = m => m.filter(o => REPERES.some(r => ressemble(o.texte, r) >= 0.75));
export async function lireTout(vision, tourner, image, cote = 1920) {
  let img = image, boites = await vision.chercher(img, { x: 0, y: 0, w: img.width, h: img.height }, cote);
  const debout = boites.filter(b => b.h > 2.2 * b.w).length, couche = boites.filter(b => b.w > 2.2 * b.h).length; let bon = null;
  for (const q of debout > couche ? [1, 3] : [0, 2]) { // à l'endroit ? on lit tout ; assez de libellés = oui
    if (q) { img = tourner(image, q); boites = await vision.chercher(img, { x: 0, y: 0, w: img.width, h: img.height }, cote); }
    const mots = await vision.lireBoites(img, boites), net = mots.reduce((s, m) => s + m.s, 0) / (mots.length || 1), n = reperes(mots).length * net ** 4;
    if (!bon || n > bon.n) bon = { mots, n };
    if (n >= 3 && net > 0.9) break; // à l'envers, quelques libellés se lisent encore, mais la lecture hésite
  }
  const mots = redresser(bon.mots), h = bon.mots.map(m => m.h).sort((a, b) => a - b)[bon.mots.length >> 1];
  return { mots, brut: bon.mots, hauteur: h, nettete: bon.mots.reduce((s, m) => s + m.s, 0) / (bon.mots.length || 1) };
}
