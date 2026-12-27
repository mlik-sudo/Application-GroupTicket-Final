/* Une photo -> les mots utiles du Master, replacés sur la page. Réutilise vision.mjs d'Astrolabe.
   Rapide : on repère toutes les lignes, on lit quelques libellés pour savoir où est quoi, puis seulement les colonnes voulues.
   Téléphones, courriels et adresses ne sont normalement jamais lus. Si les libellés manquent, on revient à la lecture complète. */
import { redresser, ressemble } from "./lire-master.mjs"; import { lireTout } from "./lire-photo-complet.mjs";
const REPERES = ["Date d'activité", "Nbr. Part.", "Nom de l'activité", "Durée (min)", "Ressource"], est = (m, t) => ressemble(m.texte, t) >= 0.75;
const CAISSE = m => m.x0 > 415 && m.x0 < 480; // colonne « Ressource » : dit le musée
export const ACCUEIL = m => m.x0 > 97; // tout, sauf l'adresse et le courriel

export async function lirePhoto(vision, tourner, image, { cote = 1600, colonnes = CAISSE } = {}) {
  let img = image, boites = await chercher(img);
  async function chercher(i) { return (await vision.chercher(i, { x: 0, y: 0, w: i.width, h: i.height }, cote)).map((b, id) => ({ ...b, id })); }
  const debout = boites.filter(b => b.h > 2.2 * b.w).length, couche = boites.filter(b => b.w > 2.2 * b.h).length;
  for (const q of debout > couche ? [1, 3] : [0, 2]) {
    if (q) { img = tourner(image, q); boites = await chercher(img); }
    const r = await essayer(img, boites); if (r) return r;
  }
  return { ...(await lireTout(vision, tourner, image)), complet: true };

  async function essayer(img, boites) {
    const lu = new Map(), lire = async l => { l = l.filter(b => !lu.has(b.id)); (await vision.lireBoites(img, l)).forEach(m => lu.set(m.id, m)); l.forEach(b => lu.has(b.id) || lu.set(b.id, { ...b, texte: "", s: 0, min: 0 })); };
    const angs = boites.filter(b => b.w > 4 * b.h).map(b => b.a).sort((a, b) => a - b), a0 = angs[angs.length >> 1] || 0, c = Math.cos(a0), s = Math.sin(a0);
    const B = boites.map(b => ({ b, g: b.cx * c + b.cy * s - b.w / 2, v: b.cy * c - b.cx * s, r: b.w / b.h })), vs = B.map(o => o.v), v0 = Math.min(...vs), pas = (Math.max(...vs) - v0) / 8 || 1;
    // marge de gauche : le bord le plus à gauche de chaque tranche de page
    const bords = []; for (let i = 0; i < 8; i++) { const t = B.filter(o => o.r > 3 && o.v >= v0 + i * pas && o.v <= v0 + (i + 1) * pas).sort((p, q) => p.g - q.g)[0]; if (t) bords.push(t); }
    if (bords.length < 3) return null;
    const p = []; bords.forEach((a, i) => bords.slice(i + 1).forEach(b => { if (b.v - a.v > pas / 2) p.push((b.g - a.g) / (b.v - a.v)); })); p.sort((a, b) => a - b);
    const m = p[p.length >> 1] || 0, k = bords.map(o => o.g - m * o.v).sort((a, b) => a - b)[bords.length >> 1];
    await lire(B.filter(o => Math.abs(o.g - m * o.v - k) < 2 * o.b.h && o.r > 2.5 && o.r < 10).map(o => o.b));
    // rangées de libellés : à droite de chaque « Date d'activité »
    const dates = [...lu.values()].filter(o => est(o, REPERES[0]) || /^date d.?activit/i.test(o.texte));
    if (!dates.length || dates.reduce((s, o) => s + o.s, 0) / dates.length < 0.9) return null;
    dates.sort((a, b) => a.cy * c - a.cx * s - b.cy * c + b.cx * s);
    const trois = [...new Set([dates[0], dates[dates.length >> 1], dates.at(-1)])]; // trois rangées suffisent pour retrouver la perspective
    await lire(boites.filter(b => b.w / b.h < 14 && trois.some(d => { const dx = b.cx - d.cx, dy = b.cy - d.cy; return dx * Math.cos(d.a) + dy * Math.sin(d.a) > 0 && Math.abs(dy * Math.cos(a0) - dx * Math.sin(a0)) < 1.6 * d.h; })));
    // pied de page (« page: x de N ») : les lignes les plus basses
    await lire([...B].sort((p, q) => q.v - p.v).slice(0, 4).map(o => o.b));
    const place = () => redresser(boites.map(b => lu.get(b.id) || { ...b, texte: "", s: 0, min: 0 }));
    let P = place(); if (!P) return null;
    // la page est à plat : on sait dans quelle colonne tombe chaque ligne, même non lue
    const de = l => l.map(o => boites[o.id]), nos = P.filter(o => o.y > 50 && o.y < 742 && Math.abs(o.x - 109.5) < 16 && o.x1 < 210 && o.x1 - o.x0 > 32), pied = P.filter(o => o.y > 735 && o.x > 480), site = P.filter(o => o.x1 < 185 && o.y < 250);
    const deb = P.filter(o => o.x0 < 32 && o.y > 50 && o.y < 742).sort((a, b) => a.y - b.y), cont = [];
    for (const n of [{ y: 40 }, ...nos]) { const f = deb.find(o => o.y > n.y + 8); if (f) cont.push(f, ...P.filter(o => o !== f && Math.abs(o.y - f.y) < 5 && o.x0 > f.x1).sort((a, b) => a.x0 - b.x0).slice(0, 1)); }
    const sites = P.some(o => o.y < 80 && o.x0 < 40 && /^site$/i.test(o.texte)) || !P.some(o => o.y < 100 && est(o, REPERES[0])) ? site : [];
    await lire(de([...nos, ...pied, ...sites, ...cont, ...P.filter(o => colonnes(o) && !P.some(d => Math.abs(d.y - o.y) < 6 && est(d, REPERES[0]))), ...P.filter(o => o.x0 < 95 && o.x1 < 108 && o.y > 50 && o.y < 742)]));
    P = place(); const mots = P.filter(o => o.texte), brut = [...lu.values()];
    return { mots, brut, lues: lu.size, boites: boites.length, hauteur: brut.map(o => o.h).sort((a, b) => a - b)[brut.length >> 1], nettete: brut.reduce((s, o) => s + o.s, 0) / brut.length };
  }
}
