/* LECTURE DU MASTER — essai, 27 déc. 2026
   Des mots placés sur une page (PDF ou photo) aux fiches de groupe. Aucune règle de caisse ici :
   une autre app (accueil groupe) peut s'en servir telle quelle.
   Mot attendu : { texte, cx, cy, w, h, a (angle), min (confiance du signe le plus faible) } */

const GABARIT = [ // libellés imprimés à un endroit fixe, en points (page lettre 612 x 792) : [texte, centre x, centre y ou null]
  ["Date d'activité", 52, null], ["Nbr. Part.", 119, null], ["Nom de l'activité", 193, null], ["Durée (min)", 393.5, null], ["Ressource", 453, null],
  ["Master", 46, 36], ["#Error", 42.5, 754]];
const SEUIL = 0.85;

const plat = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function ressemble(a, b) { // 1 = identique
  a = plat(a); b = plat(b); if (!a || !b) return 0;
  let d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(q + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = q; } }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}

function resoudre(A, b) { // élimination de Gauss
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-12) return null;
    for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; }
  }
  for (let i = n - 1; i >= 0; i--) { for (let j = i + 1; j < n; j++) b[i] -= A[i][j] * b[j]; b[i] /= A[i][i]; }
  return b;
}

/* Photo : retrouve la page à plat grâce aux libellés répétés. Renvoie les mots replacés en points, ou null. */
export function redresser(mots) {
  const angs = mots.filter(m => m.w > 4 * m.h).map(m => m.a).sort((a, b) => a - b), a0 = angs[angs.length >> 1] || 0, c = Math.cos(a0), s = Math.sin(a0);
  const M = mots.map(m => ({ ...m, u: m.cx * c + m.cy * s, v: m.cy * c - m.cx * s }));
  const T = []; // [mot, x, y ou null, rangée]
  for (const m of M) for (const [t, x, y] of GABARIT) if (ressemble(m.texte, t) >= 0.75) T.push({ m, x, y, t });
  const piedD = M.map(m => ({ m, k: /pag.{0,3}\s*\d+\s*de\s*\d+/i.test(m.texte) })).filter(o => o.k)[0];
  const noms = T.filter(t => t.y === null);
  if (noms.length < 4) return null;
  const rangs = [];
  noms.sort((p, q) => p.m.v - q.m.v).forEach(t => { const r = rangs.find(r => Math.abs(r.at(-1).m.v - t.m.v) < 2.2 * t.m.h && !r.some(o => o.t === t.t)); r ? r.push(t) : rangs.push([t]); });
  // échelle de départ : écart entre deux libellés d'une même rangée
  const ech = []; rangs.forEach(r => r.forEach(p => r.forEach(q => { if (q.x - p.x > 100) ech.push((q.m.u - p.m.u) / (q.x - p.x)); })));
  if (!ech.length) return null;
  ech.sort((a, b) => a - b); const k = ech[ech.length >> 1], fixes = T.filter(t => t.y !== null);
  const u0 = noms.map(t => t.m.u - k * t.x).sort((a, b) => a - b)[noms.length >> 1];
  const haut = fixes.find(t => t.t === "Master"), bas = fixes.find(t => t.t === "#Error");
  const v0 = haut ? haut.m.v - k * 36 : bas ? bas.m.v - k * 754 : rangs[0][0].m.v - k * 62;
  // page -> photo : u = (p0 x + p1 y + p2)/(p6 x + p7 y + 1) ; hauteur de chaque rangée inconnue
  const obs = []; rangs.forEach((r, i) => r.forEach(t => obs.push({ x: t.x, i, u: t.m.u, v: t.m.v }))); fixes.forEach(t => obs.push({ x: t.x, y: t.y, u: t.m.u, v: t.m.v }));
  if (piedD) obs.push({ x: 562, y: 762, u: piedD.m.u, v: piedD.m.v, faible: 1 });
  // sans repère du haut ni du bas, la hauteur absolue reste indéterminée : on la fixe à l'estimation
  const S = 1 / k; let P = [1, 0, 0, 0, 1, 0, 0, 0, ...rangs.map(r => (r[0].m.v - v0) / k)];
  const reste = P => { const e = []; for (const o of obs) { const y = o.y ?? P[8 + o.i], d = P[6] * o.x / 1000 + P[7] * y / 1000 + 1, w = o.faible ? 0.2 : 1;
      e.push(w * ((P[0] * o.x + P[1] * y + P[2]) / d - (o.u - u0) * S), w * ((P[3] * o.x + P[4] * y + P[5]) / d - (o.v - v0) * S)); }
    for (let i = 0; i < 8; i++) e.push((P[i] - [1, 0, 0, 0, 1, 0, 0, 0][i]) * [2, 2, .01, 2, 2, .01, 2, 2][i]); return e; };
  let lam = 1e-3, e = reste(P), cout = e.reduce((s, x) => s + x * x, 0);
  for (let it = 0; it < 40; it++) {
    const n = P.length, J = P.map((_, j) => { const Q = [...P], h = 1e-5; Q[j] += h; const f = reste(Q); return f.map((x, i) => (x - e[i]) / h); });
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, x, q) => s + x * b[q], 0))), g = J.map(a => -a.reduce((s, x, q) => s + x * e[q], 0));
    for (let i = 0; i < n; i++) A[i][i] *= 1 + lam;
    const d = resoudre(A, g); if (!d) break;
    const Q = P.map((x, i) => x + d[i]), f = reste(Q), cc = f.reduce((s, x) => s + x * x, 0);
    if (cc < cout) { const fin = cout - cc < 1e-9; P = Q; e = f; cout = cc; lam /= 5; if (fin) break; } else lam *= 8;
  }
  const inv = (U, V) => { const a = P[0] - U * P[6] / 1000, b = P[1] - U * P[7] / 1000, d = P[3] - V * P[6] / 1000, f = P[4] - V * P[7] / 1000, r1 = U - P[2], r2 = V - P[5], D = a * f - b * d; return [(r1 * f - b * r2) / D, (a * r2 - d * r1) / D]; };
  const out = M.map(m => { const U = (m.u - u0) * S, V = (m.v - v0) * S, da = m.a - a0, dx = m.w * S / 2 * Math.cos(da), dy = m.w * S / 2 * Math.sin(da);
    const g = inv(U - dx, V - dy), r = inv(U + dx, V + dy); return { ...m, x0: g[0], x1: r[0], x: (g[0] + r[0]) / 2, y: (g[1] + r[1]) / 2, pente: (r[1] - g[1]) / Math.max(1, r[0] - g[0]) }; });
  return aplanir(out.filter(m => m.x0 > 8 && m.x1 < 606 && m.y > 5 && m.y < 787)); // hors de la feuille : clavier, bureau, page voisine
}

/* Papier un peu gondolé : les lignes restent courbes. On suit chaque rangée de libellés, dont la hauteur doit être constante. */
function aplanir(mots) {
  const L = GABARIT.slice(0, 5).map(g => g[0]), pts = mots.filter(m => L.some(t => ressemble(m.texte, t) >= 0.75)).sort((a, b) => a.y - b.y), r = [];
  pts.forEach(m => { const g = r.find(g => Math.abs(g.reduce((s, o) => s + o.y, 0) / g.length - m.y) < 9); g ? g.push(m) : r.push([m]); });
  const X = [52, 119, 193, 393, 453], d = X.map((x, i) => { const v = r.filter(g => g.length >= 4).flatMap(g => { const m = g.find(o => Math.abs(o.x - x) < 15), b = g.find(o => Math.abs(o.x - 52) < 15); return m && b ? [m.y - b.y] : []; }).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; });
  const f = x => { if (x <= X[0]) return 0; for (let i = 1; i < 5; i++) if (x <= X[i]) return d[i - 1] + (d[i] - d[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return d[4]; };
  return mots.map(m => ({ ...m, y: m.y - f(m.x) }));
}

export const motsPdf = mots => mots.map(m => ({ ...m, x0: m.cx - m.w / 2, x1: m.cx + m.w / 2, x: m.cx, y: m.cy })); // le PDF est déjà en points

const SITES = [["Biodôme", /biod[oôóöõ0]me|^bio_/i], ["Insectarium", /insectar/i], ["Planétarium", /plan[eé]tar|voie\s*lact|th[eéêè][aâ]tre/i], ["Jardin botanique", /jardin/i], ["Biosphère", /biosph/i]];

/* Une page -> morceaux de fiches, dans l'ordre. Le premier morceau peut être la suite de la page d'avant. */
export function lirePage(mots) {
  mots = [...mots].sort((a, b) => a.y - b.y);
  const pied = mots.map(m => m.texte.match(/(\d+)\s*de\s*(\d+)\s*$/i)).filter((x, i) => x && mots[i].x > 480 && mots[i].y > 700)[0];
  const page = { numero: pied ? +pied[1] : null, total: pied ? +pied[2] : null, totaux: null, morceaux: [] };
  // tableau « Site », première page seulement
  const site = mots.find(m => m.x0 < 40 && m.y < 80 && plat(m.texte) === "site");
  if (site) { page.totaux = {}; for (const [n] of SITES) { const l = mots.find(m => m.x0 < 40 && m.y < 250 && ressemble(m.texte, n) > 0.8), v = l && mots.find(m => m.x > 124 && m.x < 182 && Math.abs(m.y - l.y) < 9 && /^\d+$/.test(m.texte)); page.totaux[n] = v ? +v.texte : null; } }
  // numéro de réservation : centré dans son cadre, parfois suivi d'une mention (« 1234567 confirmée 2 »)
  const nos = mots.filter(m => m.y > 50 && m.x0 > 18 && m.x1 < 206 && Math.abs(m.x - 109.5) < 14 && m.x1 - m.x0 > 25 && /^[\dOoIlSB]{5,9}(\s+\S.*)?$/.test(m.texte));
  const bornes = [-1e9, ...nos.map(m => m.y - 6), 742];
  for (let i = 0; i < bornes.length - 1; i++) {
    const zone = mots.filter(m => m.y >= bornes[i] && m.y < bornes[i + 1] && (i || !page.totaux || m.y > 251)), no = i ? nos[i - 1] : null, douteux = [];
    const morceau = { no: null, nom: null, notes: [], activites: [], douteux };
    if (no) { const [, n, mention] = no.texte.match(/^(\S+)\s*(.*)$/); morceau.no = n; if (mention) morceau.mention = mention; if (!/^\d{7}$/.test(morceau.no) || no.min < SEUIL) douteux.push("no"); }
    // ligne du contact : la première à gauche, entre le numéro et le tableau (une réservation interne n'a pas de « Tél: »). Seul le nom du groupe est gardé ; personne, téléphone et courriel sont ignorés.
    const entete = zone.find(m => m.x0 < 32 && (ressemble(m.texte, "Date d'activité") >= 0.75 || /^date d.?activit/i.test(m.texte))), tel = zone.find(m => /T.l\s*:/i.test(m.texte) && (!entete || m.y < entete.y));
    const debut = entete && zone.find(m => m.x0 < 32 && m.y < entete.y - 8 && m !== no && !/^(courriel|adresse|t.l|fax|master)\b/i.test(m.texte) && /[a-zà-ÿ]{2}/i.test(m.texte) && !/^\d{1,2}-\d\d-/.test(m.texte)), ref = tel || debut;
    if (ref && (no || tel)) {
      const l = zone.filter(m => Math.abs(m.y - ref.y) < 5 && m.x0 < (tel ? tel.x0 + 1 : 1e9)).sort((a, b) => a.x0 - b.x0), g = l[0];
      if (g && g.x0 < 32) {
        let t = g.texte.replace(/\s*T.l\s*:.*$/i, "").trim();
        if (tel && l.length < 3) { const c = t.match(/^(.+)\.\s*[A-ZÀ-Ý][^.;]*\.?$/); if (c && l.filter(m => m !== g && m !== tel).length === 0) { t = c[1]; douteux.push("nom"); } } // nom et personne collés
        morceau.nom = t.replace(/[\s.*,]+$/, ""); if (g.min < 0.6) douteux.push("nom");
      }
    }
    if (no && !morceau.nom) douteux.push("nom");
    if (no) morceau.notes = zone.filter(m => m.x0 > 200 && (ref ? m.y < ref.y - 6 : entete && m.y < entete.y - 40)).map(m => m.texte);
    // activités : une par date en première colonne
    const dates = zone.filter(m => m.x0 < 32 && /^\d{1,2}[-–.]?\d\d[-–.]?20\d\d/.test(m.texte.replace(/\s/g, "")) && !/^\d{10}$/.test(m.texte));
    dates.forEach((d, j) => {
      const fin = Math.min(dates[j + 1]?.y ?? 1e9, d.y + 45) - 5, r = zone.filter(m => m.y > d.y - 5 && m.y < fin && ressemble(m.texte, "Ressource") < 0.75), pb = [];
      const meme = r.filter(m => m !== d && m.x0 < 90 && Math.abs(m.y - d.y) < 5).sort((a, b) => a.x0 - b.x0), brut = [d, ...meme].map(m => m.texte).join(" ");
      const g = brut.replace(/\s/g, "").match(/^(\d{1,2})[-–.]?(\d\d)[-–.]?(20\d\d)(\d{1,2})[:.;]?(\d\d)/), a = { date: null, heure: null };
      if (g && +g[4] < 24 && +g[5] < 60) { a.date = `${g[1]}-${g[2]}-${g[3]}`; a.heure = `${+g[4]}:${g[5]}`; } else pb.push("heure");
      if (Math.min(d.min, ...meme.map(m => m.min)) < SEUIL || +g?.[5] % 5) pb.push("heure");
      const col = (x0, x1) => r.filter(m => m.x > x0 && m.x < x1).sort((p, q) => p.y - q.y);
      const nb = col(97, 153).filter(m => m !== d && !meme.includes(m) && Math.abs(m.y - d.y) < 10)[0];
      a.nb = nb && /^\d{1,3}$/.test(nb.texte) ? +nb.texte : null; if (nb && (a.nb === null || nb.min < SEUIL)) pb.push("nb"); // absent = non demandé
      const duree = col(368, 427)[0]; a.duree = duree && /^\d+$/.test(duree.texte) ? +duree.texte : null;
      a.activite = r.filter(m => m.x0 > 145 && m.x0 < 366).sort((p, q) => p.y - q.y).map(m => m.texte).join(" "); a.ressource = r.filter(m => m.x0 > 415).map(m => m.texte).join(" ");
      a.site = (SITES.find(([, x]) => x.test(a.ressource)) || SITES.find(([, x]) => x.test(a.activite)) || [null])[0]; if (!a.site) pb.push("site");
      a.douteux = [...new Set(pb)]; morceau.activites.push(a);
    });
    if (i || morceau.activites.length || morceau.nom) page.morceaux.push(morceau);
  }
  return page;
}

/* Toutes les pages, dans n'importe quel ordre -> la liste du jour, avec ses contrôles. */
export function assembler(pages) {
  const alertes = [], parNo = new Map(); let sansNo = 0;
  for (const p of pages) { if (p.numero === null) { alertes.push("Une page n'a pas de numéro lisible."); parNo.set(1000 + sansNo++, p); } else if (parNo.has(p.numero)) alertes.push(`Page ${p.numero} prise deux fois : la deuxième est ignorée.`); else parNo.set(p.numero, p); }
  const compte = {}; pages.forEach(p => { if (p.total) compte[p.total] = (compte[p.total] || 0) + 1; });
  const total = +(Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0) || null, manque = [];
  for (let i = 1; i <= total; i++) if (!parNo.has(i)) manque.push(i);
  if (manque.length) alertes.push(`Page manquante : ${manque.join(", ")} sur ${total}.`);
  const fiches = []; let avant = null;
  for (const n of [...parNo.keys()].sort((a, b) => a - b)) for (const m of parNo.get(n).morceaux) {
    if (m.no) { fiches.push({ ...m, page: n, douteux: [...m.douteux], activites: [...m.activites] }); avant = n; }
    else { const f = fiches.at(-1); if (f && (n - avant <= 1 || fiches.at(-1).suite === n - 1)) { f.activites.push(...m.activites); f.nom ||= m.nom; f.suite = n; } else alertes.push(`Page ${n} : début d'une fiche commencée sur une page absente.`); }
  }
  const j = {}; fiches.forEach(f => f.activites.forEach(a => { if (a.date) j[a.date] = (j[a.date] || 0) + 1; }));
  const jour = Object.entries(j).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const vus = new Set(); fiches.forEach(f => { if (vus.has(f.no)) f.douteux.push("no"); vus.add(f.no); if (!f.activites.length) f.douteux.push("activites"); });
  // le tableau de la page 1 compte les groupes du jour par site : il doit retomber juste
  const totaux = parNo.get(1)?.totaux ?? null, lus = {};
  if (totaux) for (const s of Object.keys(totaux)) { lus[s] = fiches.filter(f => f.activites.some(a => a.site === s && a.date === jour)).length; if (!manque.length && totaux[s] !== null && totaux[s] !== lus[s]) alertes.push(`${s} : ${lus[s]} groupes lus, le Master en annonce ${totaux[s]}.`); }
  return { jour, total, fiches, totaux, lus, alertes };
}
