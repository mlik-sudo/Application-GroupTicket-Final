/* HISTORIQUE. Une ligne par passage terminé, sur plusieurs jours et dans tous les musées, gardée sur l'appareil.
   Gardé : date, musée, nom du groupe, heure prévue, heure de facturation, nombre de personnes, « exigeant ». Jamais de personne ni de contact.
   La clé k contient le numéro de réservation, seulement pour retrouver un passage qu'on annule. */
import { RETARD } from "./regles.mjs";

export const CLE = "risonatore-historique";
export const neuf = () => ({ v: 1, l: [], alias: {}, non: [] });
export const cleNom = nom => (nom || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const chef = (H, cle) => { for (let i = 0; H.alias[cle] && i < 50; i++) cle = H.alias[cle]; return cle; };

/* Met l'historique d'accord avec la journée. S.h : passages déjà notés, pour retirer ceux qu'on annule.
   S.o : passages effacés de l'historique à la main.
   Une journée effacée n'enlève rien ici. groupes : ceux de tous les musées, { cle: "musée|id", nom, m }. */
export function noter(H, S, groupes, aujourdhui) {
  S.h ??= {}; S.o ??= {}; let change = false;
  for (const g of groupes) {
    const r = S.g[g.cle], k = `${S.jour}|${g.cle}`, i = H.l.findIndex(x => x.k === k), venu = r?.done && r.done.n !== null;
    if (!cleNom(g.nom) || !(venu || r?.abs === "np")) { if (S.h[g.cle]) { if (i >= 0) { H.l.splice(i, 1); change = true; } delete S.h[g.cle]; } delete S.o[g.cle]; continue; }
    if (S.o[g.cle]) continue;
    // vrai : noté le jour même. Sinon, l'heure ne se compare pas à celle du Master.
    const x = { k, j: S.jour, mu: g.cle.slice(0, g.cle.indexOf("|")), nom: g.nom, m: g.m, s: venu ? r.done.s : null, n: venu ? r.done.n : 0, x: !!(venu && r.done.x), vrai: !r.done?.hors && (S.h[g.cle] && i >= 0 ? H.l[i].vrai : S.jour === aujourdhui) };
    if (i < 0) { H.l.push(x); change = true; } else if (JSON.stringify(H.l[i]) !== JSON.stringify(x)) { H.l[i] = x; change = true; }
    S.h[g.cle] = 1;
  }
  return change; // rien de nouveau : inutile de tout réécrire
}

// Après un effacement : les passages du jour ne reviennent pas d'eux-mêmes
export const oublier = (H, S) => { const la = new Set(H.l.map(x => x.k)); for (const c of Object.keys(S.h || {})) if (!la.has(`${S.jour}|${c}`)) { S.o[c] = 1; delete S.h[c]; } };

/* Un résumé par groupe. Seuls les passages notés le jour même, avec une heure prévue, comptent pour les retards. */
export function resumer(H) {
  const G = new Map();
  for (const x of H.l) { const c = chef(H, cleNom(x.nom)); if (!G.has(c)) G.set(c, []); G.get(c).push(x); }
  return [...G].map(([cle, l]) => {
    l.sort((a, b) => b.j.localeCompare(a.j) || (b.s ?? 0) - (a.s ?? 0));
    const venus = l.filter(x => x.s !== null), compares = venus.filter(x => x.vrai && x.m !== null), tards = compares.filter(x => x.s - x.m > RETARD);
    return { cle, nom: l[0].nom, noms: [...new Map(l.map(x => [cleNom(x.nom), x.nom])).values()], l, venus: venus.length, absents: l.length - venus.length, compares: compares.length, tards: tards.length, moyenne: tards.length ? Math.round(tards.reduce((s, x) => s + x.s - x.m, 0) / tards.length) : 0, exigeants: venus.filter(x => x.x).length };
  });
}

/* ---- Deux écritures d'un même groupe : proposées, jamais réunies seules ---- */
function ecart(a, b, max) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (Math.min(...q) > max) return max + 1; p = q; }
  return p[b.length];
}
const paire = (a, b) => [a, b].sort().join("|");
export function proches(H, R = resumer(H), combien = 3) {
  const out = [], non = new Set(H.non), V = R.map(r => ({ r, mots: r.cle.split(" ") }));
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length && out.length < combien; j++) {
    const [a, b] = [V[i], V[j]]; if (non.has(paire(a.r.cle, b.r.cle))) continue;
    const [court, long] = a.mots.length <= b.mots.length ? [a.mots, b.mots] : [b.mots, a.mots], inclus = court.filter(m => m.length > 2).length >= 2 && court.every(m => long.includes(m));
    const n = Math.min(a.r.cle.length, b.r.cle.length), max = Math.max(1, Math.floor(n * 0.12));
    if (inclus || (n >= 8 && Math.abs(a.r.cle.length - b.r.cle.length) <= max && ecart(a.r.cle, b.r.cle, max) <= max)) out.push([a.r, b.r]);
  }
  return out;
}
export const reunir = (H, a, b) => { a = chef(H, a); b = chef(H, b); if (a !== b) H.alias[b] = a; };
export const differents = (H, a, b) => { const p = paire(a, b); if (!H.non.includes(p)) H.non.push(p); };
export function separer(H, cle) { for (const k of Object.keys(H.alias)) if (chef(H, k) === cle) delete H.alias[k]; }
export function effacer(H, cle) { H.l = H.l.filter(x => chef(H, cleNom(x.nom)) !== cle); separer(H, cle); H.non = H.non.filter(p => !p.split("|").includes(cle)); }

/* ---- Sauvegarde ---- */
const valide = H => !!(H && H.v === 1 && Array.isArray(H.l) && H.l.every(x => x && typeof x.k === "string" && typeof x.nom === "string" && /^\d{4}-\d\d-\d\d$/.test(x.j) && (x.s === null || Number.isInteger(x.s)) && (x.m === null || Number.isInteger(x.m)) && Number.isInteger(x.n)) && H.alias && typeof H.alias === "object" && Array.isArray(H.non));
export function charger(mem) { let brut = null; try { brut = mem.getItem(CLE); const H = JSON.parse(brut); if (valide(H)) return { H }; } catch { /* illisible */ } return { H: neuf(), abimee: !!brut }; }
export function garder(mem, H) { try { mem.setItem(CLE, JSON.stringify(H)); return true; } catch { return false; } }
