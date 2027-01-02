/* LE MIROIR, sans écran. Une trace = une émotion notée à une heure réelle, avec deux intensités. Rien d'autre n'est déduit :
   ni moyenne, ni dominante, ni conseil. Les toiles sont des façons de montrer ces traces ; elles ne les changent jamais. */
import { isoJour } from "./journee.mjs";

export const EMOTIONS = {
  serenite: { nom: "Sérénité", teinte: "#2f8ba6", mots: ["Calme", "Apaisement", "Soulagement", "Confiance", "Présence", "Légèreté"] },
  fluidite: { nom: "Fluidité", teinte: "#4f9a6a", mots: ["Aisance", "Élan", "Concentration", "Curiosité", "Complicité", "Entrain"] },
  chaleur: { nom: "Chaleur", teinte: "#e2a12b", mots: ["Gratitude", "Tendresse", "Joie", "Accueil", "Émerveillement", "Partage"] },
  fierte: { nom: "Fierté", teinte: "#dc5f86", mots: ["Accomplissement", "Assurance", "Reconnaissance", "Dignité", "Satisfaction", "Courage"] },
  fatigue: { nom: "Fatigue", teinte: "#4d629a", mots: ["Lassitude", "Lourdeur", "Épuisement", "Ennui", "Vide", "Besoin de silence"] },
  stress: { nom: "Stress", teinte: "#c2661a", mots: ["Pression", "Inquiétude", "Urgence", "Agitation", "Débordement", "Doute"] },
  frustration: { nom: "Frustration", teinte: "#6a3a70", mots: ["Impuissance", "Déception", "Agacement", "Injustice", "Blocage", "Impatience"] },
  colere: { nom: "Colère", teinte: "#cb3526", mots: ["Irritation", "Indignation", "Exaspération", "Révolte", "Rancœur", "Blessure"] }
};
export const CLES = Object.keys(EMOTIONS), CLE = "risonatore-miroir", FORCES = { 1: "léger", 2: "intense" };
export const neuf = () => ({ v: 1, t: [], r: {} });

/* ---- Hasard qui se répète : la même trace donne toujours la même tache ---- */
export const hasard = g => { let a = g >>> 0 || 1; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ---- Traces ---- */
/* Hauteur libre sur la toile : loin des taches voisines dans le temps. Elle est gardée avec la trace, donc effacer une trace ne déplace pas les autres. */
function hauteur(L, m, h) { const decal = h() * .08; let mieux = .5, score = -1; for (let k = 0; k < 9; k++) { const y = .18 + decal + k * .07, d = L.length ? Math.min(...L.map(t => Math.hypot((t.m - m) / 75, (t.y - y) * 2.6))) : 1 - Math.abs(y - .42); const s = d - Math.abs(y - .5) * .12; if (s > score) { score = s; mieux = y; } } return Math.round(mieux * 1000) / 1000; }
export function noter(M, e, i = 1, quand = new Date()) { const jour = isoJour(quand), m = quand.getHours() * 60 + quand.getMinutes(); let id = quand.getTime(); while (M.t.some(t => t.id === id)) id++; const g = id % 2147483647, t = { id, jour, m, e, i, mot: "", y: hauteur(duJour(M, jour), m, hasard(g)), g }; M.t.push(t); return t; }
export const duJour = (M, jour) => M.t.filter(t => t.jour === jour).sort((a, b) => a.m - b.m || a.id - b.id);
export const trouver = (M, id) => M.t.find(t => t.id === +id) || null;
export const enlever = (M, id) => { M.t = M.t.filter(t => t.id !== +id); };
/* Corriger l'heure : jamais dans le futur */
export function decaler(M, id, delta, maintenant = new Date()) { const t = trouver(M, id); if (!t) return; const max = t.jour === isoJour(maintenant) ? maintenant.getHours() * 60 + maintenant.getMinutes() : 1439; t.m = Math.max(0, Math.min(max, t.m + delta)); }
export const nomme = t => t.mot || EMOTIONS[t.e].nom;

/* Les heures de la toile : celles du musée, élargies si une trace tombe avant ou après */
export function bornes(L, { ouvre = 9, ferme = 17 } = {}) { return L.reduce(([a, b], t) => [Math.min(a, Math.floor(t.m / 60)), Math.max(b, Math.ceil((t.m + 1) / 60))], [ouvre, ferme]); }

/* La recette d'une tache : des étapes { gouttes, pas }, en points. e : échelle (1 sur la toile du jour) */
export function tache(t, x, y, pig, e = 1) { const h = hasard(t.g), fort = t.i === 2, R = (fort ? 30 : 20) * e * (.92 + h() * .16), q = fort ? .78 : .36, eau = fort ? .95 : .8, a = h() * 6.28, mul = k => pig.map(v => v * k), g1 = [{ x, y, r: R, long: 1.22, angle: (h() - .5) * .5, pig: mul(q), eau, graine: h() * 97, dur: .85, net: 1 }];
  for (let k = 0, n = fort ? 4 : 2; k < n; k++) { const b = a + k * 2.1 + h(), d = R * (.55 + h() * .4); g1.push({ x: x + Math.cos(b) * d * 1.25, y: y + Math.sin(b) * d * .8, r: R * (.4 + h() * .25), pig: mul(q * .55), eau: eau * .7, graine: h() * 97, dur: .8 }); }
  const g2 = [{ x: x + Math.cos(a) * R * .3, y: y + Math.sin(a) * R * .25, r: R * .5, pig: mul(q * .7), eau: .25, graine: h() * 97, dur: .2 }, { x: x - Math.cos(a) * R * .5, y: y - Math.sin(a) * R * .4, r: R * .32, pig: [0, 0, 0], eau: .6, graine: h() * 97, dur: .4 }];
  if (fort) for (let k = 0, n = 3 + Math.floor(h() * 4); k < n; k++) { const b = h() * 6.28, d = R * (1.5 + h() * .9); g1.push({ x: x + Math.cos(b) * d * 1.2, y: y + Math.sin(b) * d * .8, r: (1.4 + h() * 2.6) * e, pig: mul(q), eau: .5, graine: h() * 97, dur: 1, net: .5 }); }
  return [{ gouttes: g1, pas: 50 }, { gouttes: g2, pas: 260 }]; }

/* ---- Relire : une semaine (lundi à dimanche) ou un mois ---- */
const midi = iso => new Date(iso + "T12:00"), plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function periode(genre, recul = 0, auj = new Date()) { // recul : 0 = en cours, 1 = la précédente
  const d = midi(isoJour(auj)); let debut, jours;
  if (genre === "semaine") { debut = plus(d, -((d.getDay() + 6) % 7) - 7 * recul); jours = 7; } else { debut = new Date(d.getFullYear(), d.getMonth() - recul, 1, 12); jours = new Date(debut.getFullYear(), debut.getMonth() + 1, 0).getDate(); }
  const J = Array.from({ length: jours }, (_, i) => isoJour(plus(debut, i))); return { genre, cle: (genre === "semaine" ? "s" : "m") + J[0], jours: J }; }
export const dedans = (M, P) => M.t.filter(t => t.jour >= P.jours[0] && t.jour <= P.jours.at(-1)).sort((a, b) => a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : a.m - b.m || a.id - b.id);
/* Le nuancier : la place de chaque couleur, sans chiffre ni classement affiché. Une trace intense compte comme deux. */
export function nuancier(L) { const s = {}; for (const t of L) s[t.e] = (s[t.e] || 0) + t.i; return CLES.filter(k => s[k]).map(k => ({ e: k, part: s[k] })); }

/* ---- Sauvegarde : à part de la journée de caisse. Effacer une journée ou changer de musée n'y touche pas. ---- */
const bonne = t => t && Number.isFinite(t.id) && /^\d{4}-\d\d-\d\d$/.test(t.jour) && Number.isInteger(t.m) && t.m >= 0 && t.m < 1440 && t.e in EMOTIONS && (t.i === 1 || t.i === 2) && typeof t.mot === "string" && Number.isFinite(t.y) && Number.isFinite(t.g);
export function charger(mem) { let brut = null; try { brut = mem.getItem(CLE); if (!brut) return { M: neuf() }; const x = JSON.parse(brut); if (x?.v === 1 && Array.isArray(x.t)) { const t = x.t.filter(bonne); return { M: { v: 1, t, r: x.r && typeof x.r === "object" ? x.r : {} }, abimee: t.length !== x.t.length }; } } catch { /* illisible */ } return { M: neuf(), abimee: !!brut }; }
export function garder(mem, M) { try { mem.setItem(CLE, JSON.stringify(M)); return true; } catch { return false; } }

/* ---- Cartographie : où est-ce ? x de 0 à 1 dans une silhouette (gauche à droite de l'image), y de 0 à 1 de la tête aux pieds ---- */
export function zoneCorps(x, y, dos) { const c = Math.abs(x - .5) * 2; // 0 au centre, 1 au bout des mains
  if (y < .145) return dos ? "tête" : y < .05 ? "front" : y < .1 ? "visage" : "mâchoire"; if (y < .185 && c < .38) return dos ? "nuque" : "gorge"; if (c > .5 && y > .225) return y > .5 ? "mains" : "bras"; if (y < .23) return "épaules"; if (y < .33) return dos ? "haut du dos" : "poitrine"; if (y < .41) return dos ? "milieu du dos" : "haut du ventre"; if (y < .49) return dos ? "bas du dos" : "ventre"; if (y < .56) return dos ? "fessiers" : "bassin"; if (y < .7) return "cuisses"; if (y < .76) return "genoux"; if (y < .92) return dos ? "mollets" : "jambes"; return "pieds"; }
