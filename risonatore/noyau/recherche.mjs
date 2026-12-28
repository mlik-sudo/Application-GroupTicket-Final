/* RECHERCHE d'un groupe, au clavier ou à la dictée : débuts de mots, sans accents ni ponctuation, et petites fautes.
   Ne choisit jamais : renvoie des propositions, la meilleure d'abord. */
const nu = t => String(t || "").replace(/œ/gi, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const couper = t => nu(t).replace(/&/g, " et ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
const PLEINS = { st: "saint", ste: "sainte" };
const PETITS = new Set("a au aux chercher cherche d de des du en et groupe je l la le les no numero of pour reservation the trouve trouver un une".split(" "));
const U = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
const D = { vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };

/* « six cinq deux », « six cent cinquante-deux », « 652 0870 » : les chiffres mis bout à bout. null si autre chose qu'un numéro. */
export function numero(mots) {
  const m = mots.filter(x => !["le", "la", "no", "numero", "reservation", "de", "et", "cherche", "chercher"].includes(x)); let out = "", i = 0;
  const petit = () => { // de 0 à 99
    if (m[i] === "quatre" && /^vingts?$/.test(m[i + 1] || "")) { i += 2; const u = U[m[i]]; if (u > 0) { i++; if (u === 10 && U[m[i]] >= 7 && U[m[i]] <= 9) return 90 + U[m[i++]]; return 80 + u; } return 80; }
    if (m[i] in D) { const d = D[m[i++]], u = U[m[i]]; if (u > 0 && (u < 10 || d === 60)) { i++; if (u === 10 && U[m[i]] >= 7 && U[m[i]] <= 9) return d + 10 + U[m[i++]]; return d + u; } return d; }
    if (m[i] in U) { const u = U[m[i++]]; if (u === 10 && U[m[i]] >= 7 && U[m[i]] <= 9) return 10 + U[m[i++]]; return u; }
    return null; };
  while (i < m.length) {
    if (/^\d+$/.test(m[i])) { out += m[i++]; continue; }
    if (/^cents?$/.test(m[i])) { i++; out += 100 + (petit() ?? 0); continue; }
    const n = petit(); if (n === null) return null;
    if (n > 1 && n < 10 && /^cents?$/.test(m[i] || "")) { i++; out += n * 100 + (m[i] === "zero" ? 0 : petit() ?? 0); } else out += n;
  }
  return out || null;
}

// Fautes entre ce qui est tapé et le DÉBUT d'un mot. Deux lettres inversées comptent pour une seule faute.
export function fautes(t, mot) {
  let pp = null, p = Array.from({ length: mot.length + 1 }, (_, j) => j);
  for (let i = 1; i <= t.length; i++) { const q = [i]; for (let j = 1; j <= mot.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (t[i - 1] === mot[j - 1] ? 0 : 1)); if (pp && j > 1 && t[i - 1] === mot[j - 2] && t[i - 2] === mot[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1); } pp = p; p = q; }
  return Math.min(...p);
}
const note = (t, G) => { // 4 mot entier, 3 début de mot, 2 mots collés, 1 au milieu
  let n = 0; for (const x of [t, PLEINS[t]]) if (x) G.mots.forEach((m, i) => { n = Math.max(n, m === x ? 4 : m.startsWith(x) ? 3 : x.length > 3 && G.mots.slice(i).join("").startsWith(x) ? 2 : x.length > 2 && m.includes(x) ? 1 : 0); });
  return n;
};
const presque = (t, G) => t.length > 2 && !/\d/.test(t) && G.mots.some(m => m.length > 2 && (t.length > 3 || m[0] === t[0]) && fautes(t, m) <= (t.length > 7 ? 2 : 1));

/* L : groupes { nom, no }. Renvoie { l, exact } : exact = false quand ce ne sont que des ressemblances. */
export function chercher(L, texte) {
  const mots = couper(texte); if (!mots.length) return { l: L, exact: true };
  const G = L.map((g, i) => { const m = couper(g.nom).map(x => PLEINS[x] || x); if (/petite enfance/.test(m.join(" "))) m.push("cpe"); else if (m.includes("cpe")) m.push("centre", "petite", "enfance"); return { g, i, mots: m, no: String(g.no || "").replace(/\D/g, "") }; });
  const lu = numero(mots), no = lu && (mots.some(x => /\d/.test(x)) || lu.length > 2) ? lu : "";
  const utiles = mots.filter(m => !PETITS.has(m)), Q = utiles.length ? utiles : mots, suite = Q.filter(m => /^\d+$/.test(m)).join("");
  const trie = l => l.sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.g);
  // « acad no » : le dernier petit mot est peut-être le début d'un vrai mot. On l'essaie d'abord.
  const essai = Q => G.flatMap(x => {
    let n = no && x.no ? x.no === no ? 100 : x.no.startsWith(no) ? 60 : x.no.includes(no) ? 20 : 0 : 0;
    const parMot = Q.map(t => note(t, x) || (/^\d+$/.test(t) && suite.length > 1 && x.no.includes(suite) ? 3 : 0)); // « école 652 »
    if (parMot.every(Boolean)) n = Math.max(n, 10 * parMot.reduce((s, v) => s + v, 0) / parMot.length + (x.mots[0].startsWith(mots[0]) ? 5 : 0));
    return n ? [{ ...x, n }] : [];
  });
  const surs = [...(PETITS.has(mots.at(-1)) && utiles.length ? essai([...Q, mots.at(-1)]) : [])]; if (!surs.length) surs.push(...essai(Q));
  if (surs.length) return { l: trie(surs), exact: true };
  if (no.length > 5) return { l: trie(G.flatMap(x => x.no.length > 5 && Math.max(fautes(no, x.no), fautes(x.no, no)) <= 1 ? [{ ...x, n: 1 }] : [])).slice(0, 5), exact: false };
  // un mot rare (Garancière) pèse plus qu'un mot commun (école)
  const vus = Q.map(t => G.map(x => note(t, x) ? 1 : presque(t, x) ? 0.8 : 0)), poids = vus.map(v => Math.log(1 + G.length / (v.filter(Boolean).length || 1))), tout = poids.reduce((s, v) => s + v, 0);
  return { l: trie(G.flatMap((x, i) => { const n = vus.reduce((s, v, k) => s + v[i] * poids[k], 0) / tout; return n >= 0.4 ? [{ ...x, n }] : []; })).slice(0, 5), exact: false };
}
