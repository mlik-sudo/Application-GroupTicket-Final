import test from "node:test"; import assert from "node:assert/strict";
import * as H from "../risonatore/noyau/historique.mjs";
const jour = (j, L) => ({ jour: j, g: Object.fromEntries(L.map(([id, , , s, plus = {}]) => [id, { done: s === null ? null : { s, m: s + 5, n: 20, d: 300, ...plus }, abs: s === null ? "np" : "" }])) });
const groupes = L => L.map(([cle, nom, m]) => ({ cle, nom, m }));
const passe = (h, j, L, auj = j) => { const S = jour(j, L); H.noter(h, S, groupes(L), auj); return S; };

test("passages, retards et exigeants, tous musées confondus", () => {
  const h = H.neuf(); passe(h, "2027-01-11", [["Biodôme|n1", "École Un", 600, 640, { x: true }], ["Biodôme|n2", "Club B", 600, 605]]); passe(h, "2027-01-12", [["Planétarium|n9", "école un", 600, 620], ["Biodôme|n3", "Club B", 600, null]]); passe(h, "2027-01-13", [["Biodôme|n1", "École Un", 600, 602, { x: true }]]);
  const [e, c] = H.resumer(h); assert.deepEqual([e.venus, e.compares, e.tards, e.moyenne, e.exigeants, e.absents], [3, 3, 2, 30, 2, 0]); assert.deepEqual([c.venus, c.tards, c.absents], [1, 0, 1]); assert.deepEqual(Object.keys(h.l[0]), ["k", "j", "mu", "nom", "m", "s", "n", "x", "vrai"]); });
test("annuler retire, enregistrer deux fois ne double pas, une journée effacée reste", () => {
  const h = H.neuf(), L = [["Biodôme|n1", "École Un", 600, 610]], S = passe(h, "2027-01-11", L); H.noter(h, S, groupes(L), "2027-01-12"); assert.equal(h.l.length, 1); assert.equal(h.l[0].vrai, true);
  S.g["Biodôme|n1"].done = null; H.noter(h, S, groupes(L), "2027-01-11"); assert.equal(h.l.length, 0); passe(h, "2027-01-11", L); H.noter(h, { jour: "2027-01-11", g: {} }, [], "2027-01-11"); assert.equal(h.l.length, 1);
  H.noter(h, { jour: "2027-01-11", g: { "Biodôme|n1": { done: null, abs: "" } } }, groupes(L), "2027-01-11"); assert.equal(h.l.length, 1); });
test("Master d'un autre jour, imprévu, autre caisse, sans nom", () => {
  const h = H.neuf(); passe(h, "2027-02-04", [["Biodôme|n1", "École Un", 600, 1130], ["Biodôme|n2", "Club", 600, 610, { n: null }], ["Biodôme|x1", "", null, 610], ["Biodôme|x2", "Imprévu", null, 610]], "2026-12-27");
  const R = H.resumer(h); assert.deepEqual(R.map(x => [x.nom, x.venus, x.compares, x.tards]), [["École Un", 1, 0, 0], ["Imprévu", 1, 0, 0]]); });
test("deux noms proches : proposés, réunis seulement après un oui, séparables", () => {
  const h = H.neuf(); passe(h, "2027-01-11", [["Biodôme|n1", "Collège des Rives", 600, 610], ["Biodôme|n2", "Collège des Rlves", 600, 610], ["Biodôme|n3", "CPE Les Mésanges", 600, 610], ["Biodôme|n4", "Voyages Boréal", 600, 610], ["Biodôme|n5", "Voyages Nordet", 600, 610]]);
  let p = H.proches(h); assert.equal(H.resumer(h).length, 5); assert.deepEqual(p.map(([a, b]) => [a.nom, b.nom]), [["Collège des Rives", "Collège des Rlves"]]);
  H.reunir(h, p[0][0].cle, p[0][1].cle); assert.equal(H.resumer(h).length, 4); assert.equal(H.resumer(h)[0].venus, 2); H.separer(h, p[0][0].cle); assert.equal(H.resumer(h).length, 5); H.differents(h, p[0][0].cle, p[0][1].cle); assert.equal(H.proches(h).length, 0); });
test("effacer un groupe : il ne revient pas tout seul ; sauvegarde et données abîmées", () => {
  const h = H.neuf(), L = [["Biodôme|n1", "École Un", 600, 610], ["Biodôme|n2", "Club", 600, 610]], S = passe(h, "2027-01-11", L); H.effacer(h, "ecole un"); H.oublier(h, S); H.noter(h, S, groupes(L), "2027-01-11"); assert.deepEqual(h.l.map(x => x.nom), ["Club"]);
  const m = new Map(), mem = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; H.garder(mem, h); assert.deepEqual(H.charger(mem).H, h); m.set(H.CLE, '{"v":1,"l":[{}]}'); assert.deepEqual(H.charger(mem), { H: H.neuf(), abimee: true }); m.clear(); assert.equal(H.charger(mem).abimee, false); });
test("deux ans d'historique restent rapides", () => { const h = H.neuf(); for (let i = 0; i < 6000; i++) h.l.push({ k: "k" + i, j: "2027-01-11", mu: "Biodôme", nom: `Groupe numéro ${(i * 7919) % 1500} ${"abcdefghij"[i % 10]}`, m: 600, s: 610, n: 20, x: false, vrai: true }); const t = Date.now(); H.proches(h); assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`); });
test("Master d'un autre jour importé aujourd'hui : gardé, mais pas compté dans les retards", () => { const h = H.neuf(); passe(h, "2027-01-11", [["Biodôme|n1", "École Un", 600, 1115, { hors: true }]]); const [e] = H.resumer(h); assert.deepEqual([e.venus, e.compares, e.tards], [1, 0, 0]); });
