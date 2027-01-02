// node --test   (données inventées seulement)
import { test } from "node:test"; import assert from "node:assert/strict"; import { statSync, readdirSync } from "node:fs";
import * as J from "../risonatore/noyau/journee.mjs"; import { sortie, sejours, presents, personnes, journee as heures, horaire, peupler, code, ESPECES } from "../risonatore/noyau/bassin.mjs"; import { PIECES } from "../risonatore/bassin/reserve.mjs";
const h = (a, b = 0) => a * 60 + b, B = "Biodôme", L = (m, site, repas = false) => ({ m, site, repas }), N = o => ({ ad: 0, ai: 0, et: 0, en: 0, bb: 0, ...o });

test("sortie : activité ailleurs, dîner, ou durée habituelle", () => { for (const [quoi, suite, s, m, avant] of [
  ["rien d'autre", [L(h(10), B)], h(10), h(11, 15), null],
  ["Planétarium après", [L(h(13, 30), B), L(h(14, 30), "Planétarium")], h(13, 30), h(14, 15), "Planétarium"],
  ["dîner sur place : à l'heure du repas", [L(h(9, 45), B), L(h(10), B), L(h(11, 45), B, true)], h(9, 50), h(11, 45), "repas"],
  ["dîner dans une salle sans musée lisible", [L(h(9, 30), B), L(h(11), null, true)], h(9, 30), h(11), "repas"],
  ["dîner dans un autre musée : le temps d'y aller", [L(h(10, 30), B), L(h(12, 30), "Planétarium", true)], h(10, 30), h(12, 15), "repas"],
  ["le premier des deux", [L(h(10), B), L(h(11, 30), B, true), L(h(12, 30), "Insectarium")], h(10), h(11, 30), "repas"],
  ["atelier sans musée lisible : ne fait pas sortir", [L(h(10), B), L(h(10, 30), null)], h(10), h(11, 15), null],
  ["dîner AVANT la visite : ne compte pas", [L(h(12, 30), B, true), L(h(13), B)], h(12, 25), h(14, 15), null],
  ["une autre moitié ailleurs à la même heure", [L(h(13), B), L(h(13), "Jardin botanique")], h(12, 50), h(14, 15), null],
  ["accueil, puis spectacle : compté depuis le spectacle", [{ ...L(h(10), B), accueil: true }, L(h(10, 45), B)], h(10), h(12), null],
  ["activité trop loin dans la journée", [L(h(9), B), L(h(15), "Insectarium")], h(9), h(10, 15), null],
  ["très en retard : un séjour minimal", [L(h(10), B), L(h(12), "Insectarium")], h(11, 50), h(12, 5), "Insectarium"],
  ["activité déjà manquée", [L(h(10), B), L(h(11), "Insectarium")], h(11, 20), h(12, 35), null]
]) assert.deepEqual(sortie({ suite, visites: [{ site: B, m: h(10) }] }, B, s), { m, avant }, quoi); });
test("heure corrigée à la main : c'est elle qui compte", () => assert.equal(sortie({ suite: [L(h(9), B)], visites: [{ site: B, m: h(11), main: true }] }, B, h(10, 50)).m, h(12, 15)));

test("salles de repas reconnues, avec les mots des vrais Masters", () => { const f = (ressource, activite = "", site = B) => ({ date: "4-02-2027", heure: "11:45", site, ressource, activite, douteux: [] });
  const r = a => J.groupesDuMaster({ jour: "4-02-2027", fiches: [{ no: "1234567", page: 1, nom: "X", douteux: [], activites: J.alleger({ morceaux: [{ activites: [a] }] }).morceaux[0].activites }] })[0].suite[0].repas;
  for (const x of ["Bio_Dîn_Poly B1", "BIO_Din_Poly B1", "PLA_Dîner P14 Boîte à Lunch", "JAR_Boîte à Lunch", "Sph_Dîner_Salle 8", "Dîner | Salle B5 | 30 min.", "Bio_Salle_Repas B2"]) assert.equal(r(f(x)), true, x);
  for (const x of ["(Public) Biodôme Plage horaire", "accueil groupes|Biodome", "Trous noirs | P12", "Jardin botanique | Salle 4", "Ordinaire"]) assert.equal(r(f(x)), false, x); });

const jour = "2027-02-04", a = (hh, mm = 0) => new Date(2027, 1, 4, hh, mm).getTime();
const journee = () => ({ ...J.neuve(B, jour), jm: jour, groupes: [["1", "École A", h(10)], ["2", "École B", h(10, 30)], ["3", "Voyages C", h(11)]].map(([id, nom, m]) => ({ id: "n" + id, no: "100000" + id, nom, visites: [{ site: B, m }], suite: [L(m, B)] })) });
const F = (S, id) => J.fiche(S, J.tous(S).find(g => g.id === id));
test("un poisson vit de la facturation jusqu'à la sortie", () => { const S = journee(), r = F(S, "n1"); assert.deepEqual(sejours(S), []);
  r.tm = { acc: 0, run: 1, s: h(10), e: a(10) }; let [g] = sejours(S); assert.equal(g.encours, true); assert.equal(g.n, 0); assert.equal(g.sortie, a(11, 15));
  r.n = N({ en: 40, ad: 3 }); r.done = { s: h(10), e: a(10), m: h(10, 6), n: 43, d: 300 }; r.tm = null; [g] = sejours(S); assert.equal(g.n, 43); assert.equal(g.encours, false);
  assert.equal(presents([g], a(9, 59)).length, 0); assert.equal(personnes(presents([g], a(11))), 43); assert.equal(presents([g], a(11, 15)).length, 0);
  // rouvert pour corriger : il ne disparaît pas, puis prend sa nouvelle taille
  r.tm = { acc: 300, run: null, s: h(10), e: a(10) }; r.done = null; r.n.en = 60; assert.equal(sejours(S)[0].n, 63); assert.equal(sejours(S)[0].entree, a(10));
  Object.assign(r, { done: null, tm: null }); assert.deepEqual(sejours(S), []); });
test("autre caisse, annulé, autre musée : pas de poisson ici", () => { const S = journee(); F(S, "n1").done = { s: h(10), m: h(10), n: null }; F(S, "n2").abs = "an"; F(S, "n3").done = { s: h(11), e: a(11), n: 30 }; assert.equal(sejours(S).length, 1); S.musee = "Planétarium"; assert.equal(sejours(S).length, 0); });
test("passage noté par une version d'avant, sans date exacte", () => { const S = journee(); F(S, "n1").done = { s: h(10, 5), m: h(10, 9), n: 30 }; assert.equal(sejours(S)[0].entree, a(10, 5)); });
test("Master d'un autre jour : ses heures sont ignorées", () => { const S = journee(); S.groupes[0].suite.push(L(h(10, 40), "Insectarium")); F(S, "n1").done = { s: h(10), e: a(10), n: 30 }; assert.equal(sejours(S)[0].sortie, a(10, 25)); S.jm = "2027-02-05"; assert.equal(sejours(S)[0].sortie, a(11, 15)); });

test("espèces : une par catégorie, jamais deux bancs pareils, et le même poisson du début à la fin", () => { const S = journee(), g = (id, type, n, encours = false) => ({ id, type, n, encours }), e = l => peupler(S, l).map(x => x.esp);
  assert.deepEqual(e([g("a", "sc", 40), g("b", "sc", 45), g("c", "to", 30), g("d", "to", 30), g("e", "to", 30)]), ["harengs", "kohaku", "sebastes", "sanke", "esturgeon"]);
  assert.deepEqual(e([g("b", "sc", 45)]), ["kohaku"]); assert.deepEqual(e([g("z", "sc", 45, true), g("b", "sc", 45)]), ["saumon", "kohaku"]); assert.deepEqual(e([g("z", "sc", 45)]), ["harengs"]);
  assert.deepEqual(e([g("z", "sc", 150)]), ["kohaku"]); assert.deepEqual(e([g("b", "cv", 45)]), ["raie"]); for (const t of ["st", "sc", "to", "cj", "cv", "bp", null]) for (const n of [0, 1, 30, 300]) assert.ok(ESPECES[e([g("q" + t + n, t, n)])[0]]); });
test("le poisson doré n’est l’espèce d’aucun groupe", () => { assert.ok(!Object.values(ESPECES).some(e => /dor/.test(e.f + e.nom))); });
test("étoiles et anémones", () => { for (const [n, x] of [[0, "0-0"], [5, "0-1"], [50, "0-1"], [74, "0-1"], [75, "0-2"], [200, "0-4"], [250, "1-0"], [320, "1-1"], [500, "2-0"]]) { const c = code(n); assert.equal(`${c.a}-${c.e}`, x, n); } });
test("la réserve du bassin correspond aux vrais fichiers", () => { const R = new URL("../risonatore/bassin/", import.meta.url), vrais = ["decor", "modeles"].flatMap(d => readdirSync(new URL(d, R)).map(f => `${d}/${f}`)); assert.deepEqual(Object.keys(PIECES).sort(), vrais.sort()); for (const [f, n] of Object.entries(PIECES)) assert.equal(statSync(new URL(f, R)).size, n, f); });

test("la journée heure par heure : axe des heures d'ouverture, entrées, sorties, pointe", () => { const g = (id, e, s, n) => ({ id, entree: e, sortie: s, n }), H = { ouvre: 9, ferme: 17 }, t = a(10, 20);
  let x = heures([], t, H); assert.deepEqual([x.debut, x.fin, x.tranches.length, x.pas], [a(9), a(17), 8, [[a(9), 0]]]);
  x = heures([g("p", a(9, 5), a(10, 20), 40), g("q", a(10), a(11, 15), 60), g("hier", a(9) - 864e5, a(10) - 864e5, 99)], t, H); const T = h => x.tranches.find(y => y.h === h), ids = l => l.map(y => y.id);
  assert.deepEqual(x.pas, [[a(9), 0], [a(9, 5), 40], [a(10), 100], [a(10, 20), 60], [a(11, 15), 0]]); assert.deepEqual([ids(T(9).entrees), ids(T(10).entrees), ids(T(10).sorties), ids(T(11).sorties)], [["p"], ["q"], ["p"], ["q"]]); assert.deepEqual([9, 10, 11, 12].map(h => T(h).pointe), [40, 100, 60, 0]);
  x = heures([g("tot", a(8, 40), a(9, 50), 10), g("tard", a(16, 30), a(17, 45), 10)], t, H); assert.deepEqual([x.debut, x.fin], [a(8), a(18)]);
  x = heures([g("nuit", a(23, 30), a(24, 45), 10)], t, H); assert.equal(x.fin, a(24)); assert.equal(heures([], t, { ouvre: 9, ferme: 18 }).fin, a(18)); });
test("heures du musée : celles gardées, sinon celles de départ", () => { const o = { [B]: { ouvre: 10, ferme: 18 } }; assert.equal(horaire(o, B), o[B]); for (const x of [null, {}, { [B]: 3 }, { [B]: { ouvre: 18, ferme: 9 } }, { [B]: { ouvre: "9", ferme: 17 } }, { [B]: { ouvre: 9, ferme: 25 } }]) assert.deepEqual(horaire(x, B), { ouvre: 9, ferme: 17 }); });
test("la courbe ne réécrit pas le passé : un nombre compte à partir de la fin de sa facturation", () => { const S = journee(), r = F(S, "n1"); r.done = { s: h(10), e: a(10), m: h(10, 6), n: 43, d: 300 }; let x = heures(sejours(S), a(10, 30), { ouvre: 9, ferme: 17 }); assert.deepEqual(x.pas, [[a(9), 0], [a(10, 5), 43], [a(11, 15), 0]]);
  r.done = { s: h(10), e: a(10), m: h(10, 50), n: 60, d: 360 }; assert.equal(sejours(S)[0].connu, a(10, 6)); r.done = null; r.tm = { acc: 0, run: 1, s: h(10), e: a(10) }; assert.equal(sejours(S)[0].connu, a(10)); }); // rouvert et corrigé plus tard : il était bien là
test("un banc sorti laisse sa place au suivant", () => { const S = journee(), g = (id, e, s) => ({ id, type: "sc", n: 40, encours: false, entree: a(e), sortie: a(s) }); assert.deepEqual(peupler(S, [g("a", 9, 10), g("b", 9, 11), g("c", 10, 12)]).map(x => x.esp), ["harengs", "kohaku", "harengs"]); });
