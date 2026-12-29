/* Les mots d'une page -> les lignes de la preuve de paiement. Même méthode pour une photo et pour un PDF.
   Seuls sortent d'ici : numéro, date, lignes du tableau, montants, et une catégorie devinée. Jamais le client ni ses coordonnées. */
import { lireLibelle, contient } from "../noyau/verifier.mjs";
import { deviner } from "../noyau/regles.mjs";

const nu = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""), est = (o, mot, k = 1) => { const t = nu(o.texte); return Math.abs(t.length - mot.length) <= k && contient(t, mot, k); };
const montant = t => { const m = /^([-–—]?)\s*(\d{1,3}(?:[ ,]?\d{3})*|\d+)\s?[.,]\s?(\d\d)(?:\s*\S)?$/.exec(t.trim()); return m ? (m[1] ? -1 : 1) * +`${m[2].replace(/\D/g, "")}.${m[3]}` : null; };
const DATE = /(\d\d)[/.-](\d\d)[/.-](20\d\d)/, HEURE = /\d\d[/.-]?\d\d[/.-]?20\d\d\s*\d\d[:.]?\d\d/;

export function lirePreuve(mots) {
  // l'en-tête donne la pente et les colonnes
  const Q = mots.filter(o => est(o, "quantite", 2)), entete = Q.map(q => {
    const droite = mots.filter(o => o.cx > q.cx && Math.abs(o.cy - q.cy) < 0.25 * (o.cx - q.cx) + q.h), P = droite.filter(o => est(o, "prix") || est(o, "prixunitaire", 2)).sort((a, b) => a.cx - b.cx)[0];
    if (!P) return null; const t = (P.cy - q.cy) / (P.cx - q.cx), T = droite.filter(o => est(o, "total") && o.cx > P.cx).sort((a, b) => Math.abs(a.cy - P.cy - t * (a.cx - P.cx)) - Math.abs(b.cy - P.cy - t * (b.cx - P.cx)))[0];
    return T ? { q, P, T } : null; }).find(Boolean);
  if (!entete) return null;
  const { q, P, T } = entete, a = Math.atan2(T.cy - q.cy, T.cx - q.cx), c = Math.cos(a), s = Math.sin(a), M = mots.map(o => ({ ...o, u: o.cx * c + o.cy * s, v: o.cy * c - o.cx * s })), poser = o => M[mots.indexOf(o)];
  const uq = poser(q).u, up = poser(P).u, ut = poser(T).u, v0 = poser(q).v, h = q.h, bas = M.filter(o => o.v > v0 && (est(o, "tps", 0) || est(o, "tvq", 0) || est(o, "montantdu"))).sort((x, y) => x.v - y.v)[0]?.v ?? Infinity;
  const colonne = o => { const d = [["q", uq], ["prix", up], ["total", ut]].map(([k, u]) => [k, Math.abs(o.u - u)]).sort((x, y) => x[1] - y[1])[0]; return d[1] < 0.75 * Math.min(up - uq, ut - up) ? d[0] : null; };

  // les rangées : ce qui est à la même hauteur dans les trois colonnes de chiffres
  const R = [], montants = [];
  for (const o of M.filter(o => o.v > v0 + 0.5 * h).sort((x, y) => x.v - y.v)) {
    const k = colonne(o), entier = /^\D?(\d{1,3})\D?$/.exec(o.texte.trim()), x = k === "q" ? entier && o.v < bas ? +entier[1] : null : k ? montant(o.texte) : null;
    if (x === null) continue;
    if (k === "total") montants.push({ v: o.v, x });
    if (o.v >= bas) continue;
    let r = R.find(r => Math.abs(r.v / r.n - o.v) < 0.7 * h && !(k in r)); if (!r) R.push(r = { v: 0, n: 0 });
    r.v += o.v; r.n++; r[k] = x; if (k === "q") r.min = o.min ?? 1;
  }
  const rangs = R.map(r => ({ ...r, v: r.v / r.n })).filter(r => r.prix !== undefined && r.prix >= 0 && (r.q !== undefined || r.total !== undefined) || r.q !== undefined && r.total !== undefined).sort((x, y) => x.v - y.v);

  // les libellés : tout le texte à gauche, coupé après chaque date et heure de visite
  const gauche = M.filter(o => o.v > v0 + 0.5 * h && o.v < bas && o.u + o.w / 2 < uq + 0.5 * h && !(colonne(o) === "q" && /^\d{1,3}$/.test(o.texte.trim()))).sort((x, y) => x.v - y.v), G = [];
  for (const o of gauche) { const l = G.at(-1); if (l && Math.abs(l.v - o.v) < 0.5 * h) l.m.push(o); else G.push({ v: o.v, m: [o] }); }
  for (const l of G) l.t = l.m.sort((x, y) => x.u - y.u).map(o => o.texte).join(" ");
  const blocs = [{ t: "", v: [] }]; for (const l of G) { const x = blocs.at(-1); x.t += " " + l.t; x.v.push(l.v); if (HEURE.test(x.t)) blocs.push({ t: "", v: [] }); }
  const G0 = rangs.length, pleins = blocs.filter(x => HEURE.test(x.t));
  // autant de libellés que de rangées : ils vont ensemble dans l'ordre. Sinon, chacun à sa hauteur ; un libellé sans chiffres devient une ligne à compléter, jamais une ligne oubliée.
  if (pleins.length !== rangs.length) for (const x of pleins) { const r = rangs.find(r => !r.t && r.v > x.v[0] - 0.8 * h && r.v < x.v.at(-1) + 0.8 * h); if (r) r.t = x.t; else rangs.push({ v: x.v[0], t: x.t }); } else rangs.forEach((r, i) => { r.t = pleins[i].t; });
  /* Un vide dans le tableau : une ligne est peut-être cachée (pli, doigt, reflet). Une gratuité à 0,00 cachée ne change pas le total, seul ce vide la trahit. */
  const ecarts = pleins.slice(1).map((x, i) => x.v[0] - pleins[i].v.at(-1)), pas = Math.min(0.95 * h, [...ecarts, ...pleins.flatMap(x => x.v.slice(1).map((v, i) => v - x.v[i]))].sort((x, y) => x - y)[Math.floor((ecarts.length + pleins.reduce((n, x) => n + x.v.length - 1, 0)) / 2)] ?? h);
  const fin = pleins.at(-1)?.v.at(-1), suivant = montants.find(m => m.v > fin + 0.3 * h)?.v, trou = pleins.length > 0 && (ecarts.some(e => e > 1.6 * pas) || pleins[0].v[0] - v0 > 1.7 * h || suivant - fin > 2 * h);
  const decale = pleins.length !== G0;
  rangs.sort((x, y) => x.v - y.v);
  const lignes = rangs.map((r, i) => {
    const suite = rangs[i + 1]?.v ?? Math.min(bas, r.v + 3.2 * h), L = lireLibelle(r.t ?? G.filter(l => l.v > r.v - 0.7 * h && l.v < suite - 0.7 * h).map(l => l.t).join(" "));
    const prix = r.prix ?? null, total = r.total ?? null; let qte = r.q ?? null, flou = qte !== null && (r.min < 0.9 || decale); // libellés et chiffres pas en même nombre : une quantité à 0,00 a pu glisser d'une ligne
    if (qte === null && prix > 0 && total !== null && Math.abs(total / prix - Math.round(total / prix)) < 1e-6) { qte = Math.round(total / prix); flou = false; }
    return { ...L, q: qte, prix, total, flou, ...(qte === null ? { ou: { cx: uq * c - r.v * s, cy: uq * s + r.v * c, w: 2.4 * h, h: 1.1 * h, a } } : {}) };
  });

  // numéro, date, et une piste de catégorie d'après le premier nom sous le titre
  const haut = M.filter(o => o.v < v0).sort((x, y) => x.v - y.v), R0 = haut.find(o => contient(nu(o.texte), "reservation")), sept = o => /(?<!\d)\d{7}(?!\d)/.exec(o.texte)?.[0];
  const no = R0 && (sept(R0) || haut.filter(o => o !== R0 && o.u > R0.u && Math.abs(o.v - R0.v) < 1.2 * h).map(sept).find(Boolean)) || "";
  const D = haut.map(o => DATE.exec(o.texte)).find(Boolean), date = D ? `${D[3]}-${D[1]}-${D[2]}` : lignes.find(l => l.date)?.date ?? null, vd = haut.filter(o => DATE.test(o.texte)).at(-1)?.v ?? R0?.v ?? -Infinity;
  const nom = haut.filter(o => o.v > vd + 0.6 * h && !est(o, "client", 0) && !/@|\d{5}/.test(o.texte)).slice(0, 1)[0]?.texte, piste = nom ? deviner(nom) : null;
  const pris = new Set(rangs.filter(r => r.total !== undefined).map(r => r.v));
  return { no, date, piste, lignes, trou, montants: montants.filter(m => ![...pris].some(v => Math.abs(v - m.v) < 0.7 * h)).map(m => m.x) };
}

/* Une photo : on cherche le bon sens, puis on relit de près les quantités manquées (un « 1 » tout seul passe facilement inaperçu). */
export async function photoDePreuve(vision, tourner, image, cote = 1920) {
  let img = image, boites = await chercher(img);
  function chercher(i) { return vision.chercher(i, { x: 0, y: 0, w: i.width, h: i.height }, cote); }
  const debout = boites.filter(b => b.h > 2.2 * b.w).length, couche = boites.filter(b => b.w > 2.2 * b.h).length;
  for (const q of debout > couche ? [1, 3] : [0, 2]) {
    if (q) { img = tourner(image, q); boites = await chercher(img); }
    const mots = await vision.lireBoites(img, boites), d = lirePreuve(mots);
    if (!d?.lignes.length) continue;
    for (const l of d.lignes) if (l.ou) { const [m] = await vision.lireBoites(img, [l.ou]), n = m && /^\D?(\d{1,3})\D?$/.exec(m.texte.trim()); if (n) { l.q = +n[1]; l.flou = m.min < 0.9; } }
    for (const l of d.lignes) delete l.ou;
    return d;
  }
  return null;
}
