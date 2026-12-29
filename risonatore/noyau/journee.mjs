/* JOURNÉE. Les groupes attendus, ce qui s'est passé à la caisse, et la sauvegarde sur l'appareil.
   Gardé : numéro, nom, musées, heures et repas du Master, catégorie, quantités, heures de passage. Jamais de coordonnées ni de document. */
import { MUSEES, RETARD, TYPES, deviner } from "./regles.mjs";

export const VERSION = 1, CLE = "risonatore-journee";
export const isoJour = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const neuve = (musee = null, jour = isoJour()) => ({ v: VERSION, jour, musee, tri: "h", ph: "debut", src: "", groupes: [], x: [], g: {}, cur: null, imp: null });

/* ---- Du Master aux groupes ---- */
const minutes = h => { const m = /^(\d{1,2}):(\d\d)$/.exec(h || ""); return m ? +m[1] * 60 + +m[2] : null; };
export const isoMaster = j => { const m = /^(\d{1,2})-(\d\d)-(20\d\d)$/.exec(j || ""); return m ? `${m[3]}-${m[2]}-${m[1].padStart(2, "0")}` : null; };

// Salle de dîner ou de boîte à lunch, d'après la colonne « Ressource » : « Bio_Dîn_Poly B1 », « PLA_Dîner P14 Boîte à Lunch », « Dîner | Salle B5 »
const mots = a => `${a.ressource || ""} ${a.activite || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const estRepas = a => a.repas ?? /(^|[^a-z])d[il1]n(er)?([^a-z]|$)|lunch|repas/.test(mots(a)), estAccueil = a => a.accueil ?? /accueil/.test(mots(a)); // l'accueil précède la visite ou le spectacle
/* Ne garde d'une page lue que l'utile : notes, contact et nombre prévu disparaissent ici. */
export const alleger = p => ({ numero: p.numero, total: p.total, totaux: p.totaux, morceaux: p.morceaux.map(m => ({ no: m.no, nom: m.nom, notes: [], douteux: m.douteux, activites: m.activites.map(a => ({ date: a.date, heure: a.heure, site: a.site, douteux: a.douteux, ...(estRepas(a) ? { repas: true } : {}), ...(estAccueil(a) ? { accueil: true } : {}) })) })) });

/* r : sortie d'assembler(). corr : corrections faites à la relecture, par clé de fiche. */
export function groupesDuMaster(r, corr = {}) {
  const vus = {};
  return r.fiches.flatMap(f => {
    const base = `${f.no}|${f.page}`, cle = (vus[base] = (vus[base] || 0) + 1) > 1 ? `${base}|${vus[base]}` : base, visites = new Map();
    let ailleurs = 0;
    for (const a of f.activites) {
      if (a.date && a.date !== r.jour && !a.douteux.includes("heure")) { ailleurs++; continue; } // ligne d'un autre jour
      const m = minutes(a.heure), flou = m === null || a.douteux.includes("heure") || (a.date !== null && a.date !== r.jour), v = visites.get(a.site);
      if (!v) visites.set(a.site, { site: a.site, m, flou });
      else { if (m !== null && (v.m === null || m < v.m)) v.m = m; v.flou ||= flou; }
    }
    if (!visites.size && ailleurs) return [];
    if (!visites.size) visites.set(null, { site: null, m: null, flou: true });
    // tout ce que le groupe fait ce jour-là, pour estimer sa sortie ; une heure mal lue n'y entre pas
    const suite = f.activites.filter(a => (!a.date || a.date === r.jour) && !a.douteux.includes("heure") && minutes(a.heure) !== null).map(a => ({ m: minutes(a.heure), site: a.site, repas: estRepas(a), ...(estAccueil(a) ? { accueil: true } : {}) })).sort((a, b) => a.m - b.m);
    const g = { cle, page: f.page, no: f.no, nom: f.nom || "", visites: [...visites.values()], suite, doute: f.douteux.filter(d => d === "no" || d === "nom") }, c = corr[cle];
    if (c?.retire) return [];
    if (c) { for (const k of ["no", "nom"]) if (c[k] !== undefined) g[k] = c[k]; if (c.vu) { g.doute = []; g.visites.forEach(v => v.flou = false); } }
    const heures = () => { for (const [s, m] of Object.entries(c?.m || {})) { const v = g.visites.find(v => String(v.site) === s); if (v) { v.m = m; v.main = true; } } };
    heures(); if (c?.nom !== undefined) g.corrige = true; if (c?.no !== undefined && f.no && f.no !== c.no) g.lu = f.no;
    if (c?.site) { g.choisi = c.site; const v = g.visites.find(v => v.site === null), deja = g.visites.find(v => v.site === c.site); if (v && !deja) v.site = c.site; else if (v) g.visites = g.visites.filter(x => x !== v); }
    heures();
    return [g];
  });
}

/* Les groupes d'un musée. Un groupe dont le musée est illisible apparaît partout, à vérifier. */
export const visite = (g, musee) => g.visites?.find(v => v.site === musee) || g.visites?.find(v => v.site === null) || null;
export const douteux = (g, musee) => { const v = visite(g, musee), d = [...(g.doute || [])]; if (!/^\d{7}$/.test(g.no) && !d.includes("no")) d.push("no"); if (v?.flou) d.push("heure"); if (v && v.site === null) d.push("musée"); return d; };
export const duMusee = (groupes, musee) => groupes.filter(g => visite(g, musee));

/* Une trace : quelque chose s'est passé à la caisse pour ce groupe. */
export const trace = r => !!(r && (r.done || r.tm || r.abs || total(r)));
/* Remplace la liste du Master sans perdre ce qui est déjà fait : même numéro = même groupe.
   ajouter : le Master est incomplet, on garde aussi les autres groupes. */
export function installer(S, nouveaux, ajouter = false) {
  const pris = new Set(), liste = nouveaux.map(({ cle, page, choisi, ...g }) => { const lu = g.lu ? null : S.groupes.find(x => x.lu && x.lu === g.no); if (lu) Object.assign(g, { no: lu.no, lu: lu.lu, doute: (g.doute || []).filter(d => d !== "no") }); let id = "n" + (g.no || "sans"), k = 2; while (pris.has(id)) id = `n${g.no || "sans"}-${k++}`; pris.add(id); const avant = S.groupes.find(x => x.id === id); if (avant?.corrige && !g.corrige) Object.assign(g, { nom: avant.nom, corrige: true, doute: (g.doute || []).filter(d => d !== "nom") }); for (const v of g.visites) { const w = avant?.visites.find(w => w.main && w.site === v.site); if (w && !v.main) Object.assign(v, { m: w.m, flou: false, main: true }); } return { id, ...g }; });
  const gardes = S.groupes.filter(g => !pris.has(g.id) && (ajouter || MUSEES.some(m => trace(S.g[`${m}|${g.id}`]))));
  for (const k of Object.keys(S.g)) { const id = k.slice(k.indexOf("|") + 1), r = S.g[k]; if (id[0] === "n" && !trace(r) && !r.main && pris.has(id)) delete S.g[k]; }
  S.groupes = [...liste, ...gardes];
  return gardes.length;
}

/* ---- Un groupe à la caisse ---- */
export const total = r => Object.values(r.n).reduce((s, x) => s + x, 0) + (r.type === "sc" ? r.prof : 0) + (r.aut || 0);
export function fiche(S, g) { // l'état du groupe dans le musée du moment
  const k = `${S.musee}|${g.id}`;
  if (S.g[k]) return S.g[k];
  const d = g.extra ? { type: null, sur: false, pistes: [] } : deviner(g.nom), vis = {}, ici = visite(g, S.musee);
  for (const v of g.visites || []) if (v.site && v !== ici) vis[v.site] = v.m === null || ici?.m == null ? "?" : v.m < ici.m ? "avant" : "après";
  return S.g[k] = { n: { ad: 0, ai: 0, et: 0, en: 0, bb: 0 }, type: d.type, pistes: d.pistes, prof: 0, cl: 0, hote: d.type === "to" ? 1 : 0, ch: 0, acc: 0, aut: 0, frais: false, vis, divise: false, tot: 0, main: false, done: null, abs: "", tm: null, ok: false };
}
export const tous = S => [...duMusee(S.groupes, S.musee).map(g => ({ ...g, m: visite(g, S.musee).m })), ...S.x.filter(x => x.musee === S.musee).map(x => ({ ...x, m: null, extra: true }))];

/* done.hors : passage noté un autre jour que celui du Master, donc jamais « en retard ».
   attendu, retard (pas arrivé), fact(uration), heure, tard (venu en retard), autre (caisse), an(nulé), np (non présenté).
   t : minutes depuis minuit, ou null si la journée affichée n'est pas aujourd'hui */
export function etat(g, r, t) {
  if (r.done) return r.done.n === null ? "autre" : !r.done.hors && g.m !== null && r.done.s - g.m > RETARD ? "tard" : "heure";
  if (r.tm) return "fact";
  if (r.abs) return r.abs;
  return g.m !== null && t !== null && t - g.m > RETARD ? "retard" : "attendu";
}
export const FAMILLE = { fact: "at", attendu: "at", retard: "at", heure: "ok", tard: "ok", autre: "ok", an: "no", np: "no" };

/* Chronomètre : acc = secondes déjà comptées, run = départ en cours (ms), s = minute du début */
export const secondes = (t, ms = Date.now()) => Math.max(0, Math.round(t.acc + (t.run ? (ms - t.run) / 1000 : 0)));
export const arreter = (t, ms = Date.now()) => { t.acc = secondes(t, ms); t.run = null; };

/* ---- Sauvegarde ---- */
export function valide(S) {
  const obj = x => x && typeof x === "object", nb = x => Number.isInteger(x) && x >= 0;
  return !!(obj(S) && S.v === VERSION && /^\d{4}-\d\d-\d\d$/.test(S.jour) && (S.musee === null || MUSEES.includes(S.musee)) && ["debut", "pages", "relire", "jour"].includes(S.ph) && ["h", "c"].includes(S.tri)
    && Array.isArray(S.groupes) && S.groupes.every(g => g.id && typeof g.nom === "string" && Array.isArray(g.visites)) && Array.isArray(S.x) && S.x.every(x => x.id && typeof x.nom === "string") && obj(S.g)
    && Object.values(S.g).every(r => obj(r) && obj(r.n) && ["ad", "ai", "et", "en", "bb"].every(k => nb(r.n[k])) && ["prof", "cl", "hote", "ch"].every(k => nb(r[k])) && ["acc", "aut", "tot"].every(k => r[k] === undefined || nb(r[k])) && (r.type === null || r.type in TYPES) && obj(r.vis))
    && (S.imp === null || (Array.isArray(S.imp.pages) && obj(S.imp.corr))));
}
export function charger(mem) {
  let brut = null; // une journée illisible est abandonnée, sans en garder de copie
  try { brut = mem.getItem(CLE); if (!brut) return { S: neuve() }; const S = JSON.parse(brut); if (valide(S)) { for (const r of Object.values(S.g)) { r.acc ??= 0; r.aut ??= 0; } return { S }; } } catch { /* illisible : on repart à neuf */ }
  return { S: neuve(), abimee: !!brut };
}
export function garder(mem, S) { try { mem.setItem(CLE, JSON.stringify(S)); return true; } catch { return false; } }
