/* BASSIN. Des passages à la caisse aux poissons : qui est dans l'écosystème, combien, et jusqu'à quand. Aucun dessin ici.
   Le réel seulement : un groupe existe dans le bassin dès que sa facturation commence à cette caisse. La sortie est toujours une estimation. */
import { HORAIRE, SEJOUR } from "./regles.mjs";
import { isoJour, total, tous } from "./journee.mjs";

const MIN = 60000;

/* ---- Quand le groupe ressort ----
   suite : lignes du Master ce jour-là [{ m, site, repas, accueil }] ; s : minute du début de la facturation.
   Rend { m, avant } ; avant : "repas", le nom d'un autre musée, ou null (durée habituelle). */
export function sortie({ suite = [], visites = [] }, musee, s) {
  const ici = visites.find(v => v.site === musee), chez = suite.filter(x => x.site === musee && !x.repas), visite = chez.find(x => !x.accueil) || chez[0];
  const prevue = ici?.main ? ici.m : visite?.m ?? null, debut = Math.max(s, prevue ?? s); // un groupe en avance attend l'heure de sa visite
  const borne = suite.filter(x => x.m > debut && x.m - debut <= SEJOUR.loin && (x.repas || (x.site && x.site !== musee))).sort((a, b) => a.m - b.m)[0];
  if (!borne) return { m: debut + SEJOUR.duree, avant: null };
  const sur_place = borne.repas && (!borne.site || borne.site === musee);
  return { m: Math.max(borne.m - (sur_place ? 0 : SEJOUR.trajet), s + SEJOUR.plancher), avant: borne.repas ? "repas" : borne.site };
}

/* Tous les séjours du musée affiché, finis ou non, dans l'ordre d'entrée. n = 0 : facturation commencée, nombre pas encore connu. */
export function sejours(S) {
  const master = S.jm || S.jour;
  return tous(S).flatMap(g => {
    const r = S.g[`${S.musee}|${g.id}`], fini = r?.done, p = fini ? (fini.n === null ? null : fini) : r?.tm; if (!p) return []; // passé à une autre caisse : nombre inconnu, pas de poisson
    const n = fini ? fini.n : total(r); if (fini && !n) return [];
    const entree = p.e ?? new Date(`${S.jour}T00:00`).getTime() + p.s * MIN, jour = new Date(entree), s = jour.getHours() * 60 + jour.getMinutes();
    const x = sortie(isoJour(jour) === master ? g : {}, S.musee, s); // les heures d'un Master d'un autre jour ne disent rien
    // connu : le nombre est compté à partir de la fin de la facturation, comme il l'a été à l'écran ce moment-là
    const connu = entree + (fini ? p.d ? Math.min(p.d * 1000, Math.max(0, (p.m - p.s) * MIN)) : Math.max(0, (p.m - p.s) * MIN) || 0 : (p.acc || 0) * 1000);
    return [{ id: g.id, no: g.no, nom: g.nom, type: r.type, n, connu, encours: !fini, entree, sortie: entree + (x.m - s) * MIN, avant: x.avant }];
  }).sort((a, b) => a.entree - b.entree);
}
export const presents = (L, t) => L.filter(g => g.entree <= t && g.sortie > t);
export const personnes = L => L.reduce((s, g) => s + g.n, 0);

/* ---- La journée, heure par heure ----
   L : séjours ; t : maintenant ; ouvre, ferme : heures du musée. L'axe s'allonge si un groupe entre avant ou sort après.
   pas : [moment, personnes] à chaque changement ; tranches : une par heure, avec ses entrées, ses sorties estimées et sa pointe. */
export function journee(L, t, { ouvre, ferme }) {
  const a_h = h => new Date(t).setHours(h, 0, 0, 0), l = L.filter(g => g.entree >= a_h(0) && g.entree < a_h(24)), heure = x => x >= a_h(24) ? 24 : (x - a_h(0)) / (60 * MIN);
  const h0 = Math.min(ouvre, ...l.map(g => new Date(g.entree).getHours())), h1 = Math.max(ferme, ...l.map(g => g.sortie >= a_h(24) ? 24 : Math.ceil(heure(g.sortie)))), debut = a_h(h0), fin = a_h(h1), combien = x => personnes(presents(l, x).filter(g => (g.connu ?? g.entree) <= x));
  const pas = [debut, ...new Set(l.flatMap(g => [g.connu ?? g.entree, g.sortie]).filter(x => x > debut && x < fin).sort((p, q) => p - q))].map(x => [x, combien(x)]);
  const tranches = Array.from({ length: h1 - h0 }, (_, i) => { const h = h0 + i, de = a_h(h), a = a_h(h + 1), dans = x => x >= de && x < a;
    return { h, de, a, entrees: l.filter(g => dans(g.entree)), sorties: l.filter(g => dans(g.sortie)).sort((p, q) => p.sortie - q.sortie), pointe: Math.max(combien(de), ...pas.filter(p => dans(p[0])).map(p => p[1])) }; });
  return { debut, fin, pas, tranches };
}
/* Heures gardées sur l'appareil, par musée : des heures entières, sinon celles de départ. */
export const horaire = (H, musee) => { const x = H?.[musee]; return Number.isInteger(x?.ouvre) && Number.isInteger(x?.ferme) && x.ouvre >= 0 && x.ferme <= 24 && x.ouvre < x.ferme ? x : HORAIRE; };

/* ---- Quel poisson ----
   f : fichier ; l : longueur en mètres d'un petit poisson de banc ; k : silhouette allongée ; vif : force des couleurs */
export const ESPECES = {
  saumon: { f: "salmo-salar", nom: "saumon" }, morue: { f: "gadus-morhua", nom: "morue" }, sebaste: { f: "sebastes-norvegicus", nom: "sébaste" }, omble: { f: "salvelinus-alpinus", nom: "omble" },
  raie: { f: "raja-clavata", nom: "raie", robe: [1.05, .97, .84] }, bar: { f: "dicentrarchus-labrax", nom: "bar" }, esturgeon: { f: "huso-huso", nom: "esturgeon", k: 1.45, robe: [1.0, .84, .60] },
  kohaku: { f: "koi-kohaku", nom: "koï blanche et rouge", k: 1.34 }, sanke: { f: "koi-sanke", nom: "koï tricolore", k: 1.34 }, asagi: { f: "koi-asagi", nom: "koï bleue", k: 1.34 },
  harengs: { f: "clupea-harengus", nom: "banc de harengs", l: .17, vif: .75, robe: [.92, 1.04, 1.16] }, maquereaux: { f: "scomber-scombrus", nom: "banc de maquereaux", l: .20, vif: 1.7 }, capelans: { f: "shishamo", nom: "banc de capelans", l: .135, vif: 1.5 }, sebastes: { f: "sebastes-banc", nom: "banc de sébastes", l: .125, vif: 1.0, robe: [.92, 1.05, .92] }
};
const PAR_TYPE = { sc: ["harengs", "kohaku", "saumon"], to: ["sebastes", "sanke", "esturgeon", "sebaste"], st: ["maquereaux", "asagi", "morue"], cj: ["capelans", "omble"], cv: ["raie"], bp: ["bar"] };
const banc = e => !!ESPECES[e].l, BANC = [8, 64]; // en dehors, un seul grand poisson

/* Donne une espèce à chaque groupe présent, et s'en souvient (S.poissons) : le même groupe garde le même poisson. Jamais deux bancs pareils à la fois. */
export function peupler(S, L) {
  const P = S.poissons ??= {}, cle = g => `${S.musee}|${g.id}`, choix = g => PAR_TYPE[g.type] || PAR_TYPE.st, out = new Map();
  const garde = g => { const e = P[cle(g)]; return choix(g).includes(e) && (!banc(e) || (g.n >= BANC[0] && g.n <= BANC[1] * 1.4)) ? e : null; };
  for (const g of L) { const e = garde(g); if (e) out.set(g, e); } // un banc sorti laisse sa place : seuls comptent les groupes présents en même temps
  for (const g of L) {
    if (out.has(g)) continue;
    const ensemble = x => !(x.sortie <= g.entree || g.sortie <= x.entree), pris = e => [...out].filter(([x, y]) => y === e && ensemble(x)).length, seuls = choix(g).filter(e => !banc(e)).sort((a, b) => pris(a) - pris(b)), b = choix(g).find(banc);
    const e = !g.encours && b && !pris(b) && g.n >= BANC[0] && g.n <= BANC[1] ? b : seuls[0];
    out.set(g, e); if (!g.encours) P[cle(g)] = e; // la forme définitive vient à « Terminer »
  }
  return L.map(g => ({ ...g, esp: out.get(g) }));
}

/* ---- Le langage discret : une étoile de mer = 50 personnes, une anémone rouge = 250 ---- */
export const PAR_ETOILE = 50, PAR_ANEMONE = 250, AFFLUENCE = ["Fluide", "Animé", "Beaucoup de monde"];
export function code(n) { const u = n > 0 ? Math.max(1, Math.round(n / PAR_ETOILE)) : 0, a = Math.min(8, Math.floor(u * PAR_ETOILE / PAR_ANEMONE)); return { a, e: Math.min(4, u - a * PAR_ANEMONE / PAR_ETOILE) }; }
