// node --test   (données inventées seulement)
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { calculer, deviner, AGES, PAR_AGE } from "../risonatore/noyau/regles.mjs"; import { comprendre } from "../risonatore/noyau/dictee.mjs"; import * as J from "../risonatore/noyau/journee.mjs";
const N = o => ({ ad: 0, ai: 0, et: 0, en: 0, bb: 0, ...o }), c = (type, n, plus = {}) => calculer({ type, n: N(n), ...plus });

test("21e personne", () => { for (const [n, g] of [[14, 0], [15, 0], [20, 0], [21, 1], [41, 1], [42, 2], [62, 2], [63, 3], [273, 13]]) { const r = c("st", { ad: n }); assert.equal(r.gratuits, g, n); assert.equal(r.payants, n - g); assert.equal(r.tarif, n >= 15); } });
test("cas réel : 10 adultes, 14 aînés, 1 enfant payants + 1 gratuité", () => { const r = c("to", { ad: 11, ai: 14, en: 1 }); assert.equal(r.gratuits, 1); assert.equal(r.payants, 25); assert.deepEqual(r.payes, { ad: 10, ai: 14, et: 0, en: 1 }); });
test("scolaire : 1 professeur gratuit par classe, les autres sont des adultes", () => { const r = c("sc", { en: 50 }, { prof: 3, cl: 1 }); assert.equal(r.profG, 1); assert.equal(r.profA, 2); assert.equal(r.gratuits, 2); assert.equal(r.payants, 50); assert.equal(r.retires.ad, 2);
  assert.equal(c("sc", { en: 50 }, { prof: 3 }).classesConnues, false); assert.equal(c("sc", { en: 50 }, { prof: 1, cl: 3 }).profG, 1); });
test("les professeurs ne comptent que pour un scolaire", () => assert.equal(c("to", { en: 21 }, { prof: 5, cl: 5 }).base, 21));
test("0 à 4 ans : comptés seulement avec frais, gratuités en dernier", () => { assert.equal(c("st", { ad: 20, bb: 5 }).base, 20); const r = c("st", { ad: 20, bb: 5 }, { frais: true }); assert.equal(r.base, 25); assert.equal(r.gratuits, 1); assert.equal(c("st", { bb: 42 }, { frais: true }).retires.bb, 2); });
test("cascade", () => assert.deepEqual(c("st", { ad: 1, ai: 1, en: 61 }).retires, { ad: 1, ai: 1, et: 0, en: 1 }));
test("besoins particuliers : seuil 10", () => { assert.equal(c("bp", { ad: 10 }).tarif, true); assert.equal(c("bp", { ad: 9 }).tarif, false); });
test("camp de jour Ville : 11, et l'écart avec 10 est dit", () => { const r = c("cv", { en: 60 }); assert.equal(r.gratuits, 5); assert.match(r.doutes[0], /ce serait 6/); assert.match(c("cv", { en: 23 }).doutes[0], /même/); assert.ok(c("cv", { en: 15 }).doutes.some(d => /14 payants/.test(d))); });
test("rien ne se perd", () => { for (let i = 0; i < 3000; i++) { const x = () => Math.random() * 40 | 0, type = ["st", "sc", "to", "cj", "cv", "bp"][i % 6], n = N({ ad: x(), ai: x(), et: x(), en: x(), bb: x() }), p = { prof: x(), cl: x(), frais: i % 2 > 0 }, r = calculer({ type, n, ...p });
  const tot = AGES.reduce((s, [k]) => s + (r.payes[k] || 0) + (r.retires[k] || 0), 0); assert.equal(tot, r.base); assert.equal(r.payants + r.gratuits, r.base); assert.equal(AGES.reduce((s, [k]) => s + (r.retires[k] || 0), 0), r.gratuits); } });

test("catégorie d'après le nom", () => { for (const [n, t] of [["École des Trois-Saules", "sc"], ["école Saint-X", "sc"], ["Collège des Rives", "sc"], ["Centre de services scolaire du Lac", "sc"], ["Voyages Boréal", "to"], ["Tours du Fleuve", "to"], ["CPE La Coccinelle", null], ["Camp Les Lucioles", null], ["Club des marcheurs", null], ["Voyages scolaires Untel", null], ["Résidence Les Tours", null], ["Université du troisième âge", null], ["Service de garde École du Lac", null]]) assert.equal(deviner(n).type, t, n); assert.deepEqual(deviner("Camp Les Lucioles").pistes, ["cj", "cv"]); });

const dit = (t, type = "st") => comprendre(t, type);
test("dictée : phrases simples", () => { for (const [t, q, type] of [
  ["10 adultes, 15 enfants, 2 seniors", { ad: 10, en: 15, ai: 2 }], ["dix adultes quinze enfants et deux aînés", { ad: 10, en: 15, ai: 2 }], ["10 adultes 14 aînés et 1 enfant", { ad: 10, ai: 14, en: 1 }],
  ["50 élèves, 3 professeurs, 1 classe", { en: 50, prof: 3, cl: 1 }, "sc"], ["cinquante-deux élèves, trois profs et deux classes", { en: 52, prof: 3, cl: 2 }, "sc"], ["vingt et un adultes et un enfant", { ad: 21, en: 1 }],
  ["soixante-quinze enfants", { en: 75 }], ["quatre-vingt-dix-sept enfants, soixante et onze adultes", { en: 97, ad: 71 }], ["quatre-vingts adultes", { ad: 80 }], ["cent vingt élèves", { en: 120 }, "sc"], ["deux cent trois élèves", { en: 203 }, "sc"], ["dix-huit aînés", { ai: 18 }], ["soixante-dix-huit aînés", { ai: 78 }],
  ["15 enfants de 5 à 17 ans, 3 enfants de moins de 5 ans et 2 personnes de 65 ans et plus", { en: 15, bb: 3, ai: 2 }], ["4 enfants de 0 à 4 ans, 12 adultes", { bb: 4, ad: 12 }], ["trois petits de moins de cinq ans", { bb: 3 }], ["2 tout-petits", { bb: 2 }],
  ["adultes 10, enfants 15", { ad: 10, en: 15 }], ["Adultes : 10. Aînés : 2.", { ad: 10, ai: 2 }], ["pas d’aînés, 10 adultes", { ai: 0, ad: 10 }], ["aucun enfant et 20 adultes", { en: 0, ad: 20 }], ["il y a 12 étudiants avec 1 chauffeur", { et: 12, ch: 1 }], ["30 adultes, 1 guide", { ad: 30, hote: 1 }, "to"], ["8 adultes et 8 accompagnateurs", { ad: 8, hote: 8 }, "bp"], ["bonjour, on a 12 adultes, 30 enfants pis 2 aînés", { ad: 12, en: 30, ai: 2 }], ["il y a 24 élèves, 2 enseignantes et une classe", { en: 24, prof: 2, cl: 1 }, "sc"], ["25 élèves, une seule classe", { en: 25, cl: 1 }, "sc"], ["50 élèves, 2 petites classes", { en: 50, cl: 2 }, "sc"], ["on est un petit groupe, 20 adultes", { ad: 20 }], ["un groupe de 23 aînés", { ai: 23 }], ["10 adultes, 15 enfants, 25 en tout", { ad: 10, en: 15 }], ["2 bébés de moins de 2 ans", { bb: 2 }], ["3 enfants de 4 ans et moins", { bb: 3 }], ["12 personnes de 18 ans et plus", { ad: 12 }], ["10 personnes âgées", { ai: 10 }], ["10 personnes de 65 ans et plus", { ai: 10 }]]) {
  const r = dit(t, type); assert.deepEqual(r.q, q, t); assert.deepEqual(r.alertes, [], t); assert.deepEqual(r.choix, [], t); } });
test("dictée : ne devine pas", () => {
  let r = dit("50 personnes"); assert.deepEqual(r.q, {}); assert.equal(r.alertes.length, 1);
  r = dit("une douzaine d’enfants"); assert.deepEqual(r.q, {}); assert.ok(r.alertes.length);
  for (const t of ["20 enfants dont 3 petits", "2 classes, 25 élèves chacune, 2 profs", "3 élèves de plus", "ajoute 3 adultes", "encore deux enfants", "2 enfants en moins", "enlève 3 adultes", "2 adultes absents", "42 enfants incluant 3 petits", "42 enfants y compris 3 petits", "3 classes, 20 élèves et 1 prof chaque", "pas 25 enfants", "20 élèves par classe, 3 classes", "environ 20 enfants", "2 groupes de 20 élèves", "20 ou 25 enfants", "2 classes de 25 élèves et 1 classe de 22 élèves, 3 profs", "2 classes de 25 et 3 classes de 20 élèves", "18 adultes, 5 ont plus de 65 ans", "18 adultes, 3 sont des aînés", "18 adultes dont 3 ont moins de 5 ans", "25 élèves, une classe et 3 parents pas venus", "vingt élèves pas un adulte", "groupe d’enfants, 3 adultes, 25", "classe 201, élèves 25, profs 2"]) { r = dit(t, "sc"); assert.deepEqual(r.q, {}, t); assert.deepEqual(r.choix, [], t); assert.ok(r.alertes.length, t); }
  r = dit("15 adultes et 3 enfants de 5 ans et moins"); assert.deepEqual(r.q, { ad: 15, bb: 3 }); assert.equal(r.alertes.length, 1); r = dit("15 enfants de moins de 12 ans"); assert.deepEqual(r.q, { en: 15 }); assert.equal(r.alertes.length, 1);
  r = dit("10 adultes, 15 enfants, 28 en tout"); assert.match(r.alertes[0], /28 en tout/); r = dit("201 classes, 25 élèves", "sc"); assert.equal(r.q.cl, undefined);
  r = dit("classe de 25 élèves, 2 profs", "sc"); assert.deepEqual(r.q, { en: 25, prof: 2 }); assert.match(r.alertes[0], /classe/);
  r = dit("10 adultes, 5 enfants bizarre"); assert.match(r.alertes[0], /bizarre/); assert.equal(dit("3 classes avec 20 élèves", "sc").choix.length, 1); assert.equal(dit("3 classes 20 élèves", "sc").choix.length, 1); assert.deepEqual(dit("2 classes et 50 élèves", "sc").q, { cl: 2, en: 50 });
  r = dit("3 classes de 20 élèves", "sc"); assert.deepEqual(r.q, { cl: 3 }); assert.deepEqual(r.choix[0].options, [60, 20]);
  r = dit("25 élèves et 22 élèves, 2 classes", "sc"); assert.deepEqual(r.q, { cl: 2 }); assert.deepEqual(r.choix[0].options, [47, 22]);
  r = dit("20 enfants, 3 professeurs"); assert.deepEqual(r.q, { en: 20, ad: 3 }); assert.match(r.alertes[0], /avec les adultes/);
  r = dit("10 adultes et 4 moniteurs"); assert.deepEqual(r.q, { ad: 10 }); assert.equal(r.alertes.length, 1);
  r = dit("2 classes, 20 enfants"); assert.deepEqual(r.q, { en: 20 }); assert.match(r.alertes[0], /classes/);
  r = dit("adultes et 5 enfants"); assert.ok(r.alertes.length); r = dit("5000 enfants"); assert.deepEqual(r.q, {}); assert.deepEqual(dit("").q, {}); });

const R = { jour: "14-01-2027", fiches: [
  { no: "1000001", nom: "École A", page: 1, douteux: [], activites: [{ date: "14-01-2027", heure: "13:00", site: "Biodôme", douteux: [] }, { date: "14-01-2027", heure: "9:30", site: "Planétarium", douteux: [] }, { date: "14-01-2027", heure: "12:45", site: "Biodôme", douteux: [] }] },
  { no: "1000002", nom: "Club B", page: 1, douteux: ["no"], activites: [{ date: "14-01-2027", heure: "10:00", site: null, douteux: ["site"] }] },
  { no: "1000003", nom: "Autre jour", page: 2, douteux: [], activites: [{ date: "15-01-2027", heure: "10:00", site: "Biodôme", douteux: [] }] },
  { no: "1000004", nom: "Ailleurs", page: 2, douteux: [], activites: [{ date: "14-01-2027", heure: "10:00", site: "Insectarium", douteux: [] }] }] };
test("du Master à la liste d'un musée", () => {
  const g = J.groupesDuMaster(R), S = J.neuve("Biodôme"); assert.deepEqual(g.map(x => x.no), ["1000001", "1000002", "1000004"]);
  J.installer(S, g); const L = J.tous(S); assert.deepEqual(L.map(x => x.no), ["1000001", "1000002"]); assert.equal(L[0].m, 12 * 60 + 45); assert.equal(J.fiche(S, L[0]).vis["Planétarium"], "avant"); assert.equal(J.fiche(S, L[0]).type, "sc"); assert.deepEqual(J.douteux(L[1], "Biodôme"), ["no", "musée"]);
  assert.deepEqual(J.groupesDuMaster(R, { "1000002|1": { retire: true }, "1000001|1": { nom: "École AA", vu: true, m: { "Biodôme": 600 } } }).map(x => [x.nom, x.visites[0].m]), [["École AA", 600], ["Ailleurs", 600]]); });
test("réimporter ne perd aucun passage, et chaque musée a les siens", () => {
  const S = J.neuve("Biodôme"); J.installer(S, J.groupesDuMaster(R)); const g = J.tous(S)[0]; J.fiche(S, g).done = { s: 770, m: 775, n: 40, d: 60 };
  assert.equal(J.installer(S, J.groupesDuMaster({ ...R, fiches: R.fiches.slice(1) })), 1); assert.equal(J.fiche(S, J.tous(S).find(x => x.no === "1000001")).done.n, 40);
  J.installer(S, J.groupesDuMaster(R)); assert.equal(J.tous(S).filter(x => x.no === "1000001").length, 1); S.musee = "Planétarium"; assert.equal(J.fiche(S, J.tous(S)[0]).done, null); });
test("Master incomplet : ajoute sans retirer ; catégorie choisie à la main gardée", () => { const S = J.neuve("Biodôme"); J.installer(S, J.groupesDuMaster(R)); Object.assign(J.fiche(S, J.tous(S)[1]), { type: "cj", main: true }); J.installer(S, J.groupesDuMaster({ ...R, fiches: R.fiches.slice(1) }), true); assert.equal(J.tous(S).length, 2); J.installer(S, J.groupesDuMaster(R)); assert.equal(J.fiche(S, J.tous(S)[1]).type, "cj"); });
test("musée illisible, choisi à la relecture", () => { const g = J.groupesDuMaster(R, { "1000002|1": { site: "Biosphère", vu: true } })[1]; assert.deepEqual(g.visites, [{ site: "Biosphère", m: 600, flou: false }]); assert.equal(g.choisi, "Biosphère"); assert.deepEqual(J.douteux(g, "Biosphère"), []); assert.deepEqual(J.douteux({ ...g, no: "12" }, "Biosphère"), ["no"]); });
test("un nom corrigé survit à un réimport", () => { const S = J.neuve("Biodôme"); J.installer(S, J.groupesDuMaster(R, { "1000001|1": { nom: "École Corrigée" } })); J.installer(S, J.groupesDuMaster(R)); assert.equal(J.tous(S)[0].nom, "École Corrigée"); });
test("états", () => { const g = { m: 600 }, r = o => ({ done: null, tm: null, abs: "", ...o }); assert.equal(J.etat(g, r(), 615), "attendu"); assert.equal(J.etat(g, r(), 616), "retard"); assert.equal(J.etat(g, r(), null), "attendu"); assert.equal(J.etat(g, r({ done: { s: 616, m: 620, n: 3 } }), 0), "tard"); assert.equal(J.etat(g, r({ done: { s: 500, m: 505, n: 3 } }), 0), "heure"); assert.equal(J.etat({ m: null }, r({ done: { s: 616, m: 620, n: 3 } }), 0), "heure"); assert.equal(J.etat(g, r({ done: { n: null } }), 0), "autre"); });
test("chronomètre", () => { const t = { acc: 10, run: 1000 }; assert.equal(J.secondes(t, 6000), 15); J.arreter(t, 6000); assert.deepEqual(t, { acc: 15, run: null }); });
test("sauvegarde : aller-retour, et données abîmées", () => {
  const m = new Map(), mem = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, S = J.neuve("Biodôme"); J.installer(S, J.groupesDuMaster(R)); J.tous(S).forEach(g => J.fiche(S, g)); J.garder(mem, S); assert.deepEqual(J.charger(mem).S, S);
  for (const x of ["{", "null", '{"v":1}', JSON.stringify({ ...S, g: { a: {} } })]) { m.set(J.CLE, x); const r = J.charger(mem); assert.equal(r.abimee, true); assert.equal(r.S.musee, null); } });
test("aucune coordonnée gardée", () => { const p = { numero: 1, total: 1, totaux: null, morceaux: [{ no: "1", nom: "A", notes: ["appeler 514 555 0100"], mention: "x", douteux: [], activites: [{ date: "d", heure: "h", site: "s", nb: 4, activite: "z", ressource: "y", duree: 3, douteux: [] }] }] }; assert.doesNotMatch(JSON.stringify(J.alleger(p)), /514|"nb"|mention|ressource/); });

test("dictée : un âge seul peut déjà être compté, on demande", () => {
  for (const t of ["18 adultes, 3 de plus de 65 ans", "18 adultes, 3 qui ont 65 ans", "18 adultes, 3 de 65 ans et plus"]) { const r = dit(t); assert.equal(r.q.ad, undefined, t); assert.deepEqual(r.choix[0].options, [18, 15], t); assert.equal(r.q.ai, 3, t); }
  assert.deepEqual(dit("15 enfants, il y en a 4 de moins de 5 ans").choix[0].options, [15, 11]);
  assert.deepEqual(dit("18 adultes, 3 aînés de 65 ans et plus").q, { ad: 18, ai: 3 });
});
test("dictée : tranches d'âge, « plus de 20 », accompagnateurs", () => {
  assert.deepEqual(dit("30 enfants de 6 à 12 ans, 4 adultes").q, { ad: 4, en: 30 }); assert.deepEqual(dit("30 enfants de six à douze ans").q, { en: 30 });
  assert.deepEqual(dit("24 élèves de 10 à 12 ans, 2 profs, 1 classe", "sc").q, { en: 24, prof: 2, cl: 1 }); assert.deepEqual(dit("12 enfants de 2 à 4 ans").q, { bb: 12 });
  assert.deepEqual(dit("20 adultes de 18 à 64 ans").q, { ad: 20 }); assert.deepEqual(dit("plus de 20 élèves").q, {});
  assert.deepEqual(dit("4 parents accompagnateurs, 24 élèves", "sc").q, { ad: 4, en: 24 }); assert.ok(dit("élèves 25 prévus, profs 2", "sc").alertes.length);
});
test("heure et numéro corrigés survivent à un réimport", () => {
  const S = J.neuve("Biodôme"); J.installer(S, J.groupesDuMaster(R, { "1000001|1": { no: "1000009", m: { "Biodôme": 785 } } })); const g = J.tous(S).find(x => x.no === "1000009"); J.fiche(S, g).done = { s: 770, m: 775, n: 40, d: 60 };
  const n = J.tous(S).length; J.installer(S, J.groupesDuMaster(R)); const h = J.tous(S).find(x => x.no === "1000009"); assert.equal(J.tous(S).length, n); assert.equal(h.m, 785); assert.equal(J.fiche(S, h).done.n, 40);
});
test("dictée : « étudiants » dans une école, on demande l'âge", () => { const r = dit("25 étudiants, 3 professeurs, 2 classes", "sc"); assert.deepEqual(r.q, { prof: 3, cl: 2 }); assert.deepEqual(r.choix[0].cles, ["en", "et"]); assert.deepEqual(dit("25 étudiants").q, { et: 25 }); });
test("mots de la caisse", () => {
  assert.deepEqual(dit("2 aînés, 3 adultes, 4 étudiants, 12 enfants de 5 ans et plus, 6 enfants de moins de 5 ans"), { q: { ai: 2, ad: 3, et: 4, en: 12, bb: 6 }, choix: [], alertes: [], entendus: [], inconnus: [] });
  assert.deepEqual(dit("12 enfants de plus de 5 ans, 3 enfants de moins de 5 ans").q, { en: 12, bb: 3 }); assert.deepEqual(dit("3 enfants de 5 ans et moins").q, { bb: 3 });
  assert.deepEqual(dit("10 adultes, 1 accompagnateur d'une personne handicapée"), { q: { ad: 10, acc: 1 }, choix: [], alertes: [], entendus: [], inconnus: [] }); assert.deepEqual(dit("2 accompagnateurs de personnes à mobilité réduite", "bp").q, { hote: 2 });
  assert.deepEqual(PAR_AGE.map(a => a[0]), ["ai", "ad", "et", "en", "bb"]); assert.deepEqual(AGES.map(a => a[0]), ["ad", "ai", "et", "en", "bb"]); // l'écran change, pas l'ordre des gratuités
});
test("étudiants d'une école : total annoncé et classes", () => { assert.ok(dit("25 étudiants, 3 professeurs, 30 en tout", "sc").alertes.some(a => /30 en tout/.test(a))); assert.deepEqual(dit("2 classes de 25 étudiants", "sc").q, {}); });
test("autochtones : gratuits, comptés à part", () => {
  const r = c("st", { ad: 20 }, { aut: 5 }); assert.equal(r.gratuits, 0); assert.equal(r.base, 20); assert.ok(r.doutes.some(d => /Autochtones/.test(d))); assert.equal(c("st", { ad: 14 }, { aut: 5 }).tarif, false);
  assert.deepEqual(dit("2 aînés, 10 adultes, 3 autochtones, 15 en tout"), { q: { ai: 2, ad: 10, aut: 3 }, choix: [], alertes: [], entendus: [], inconnus: [] }); assert.deepEqual(dit("20 adultes, 3 enfants autochtones").q, { ad: 20, aut: 3 }); assert.deepEqual([dit("20 adultes dont 3 autochtones").q, dit("20 adultes dont 3 autochtones").dans], [{ ad: 20, aut: 3 }, { aut: "ad" }]);
});
test("dictée : mots mal entendus, corrigés et montrés", () => {
  for (const t of ["16 ans nés", "16 est né", "16 et nés", "16 années", "16 Énée", "16 ennés", "16 nez", "seize ans nés"]) { const r = dit(t); assert.deepEqual(r.q, { ai: 16 }, t); assert.equal(r.entendus.length, 1, t); assert.ok(r.entendus[0].includes(t), t); assert.match(r.entendus[0], /aînés/); }
  for (const t of ["16 aînés", "16, aînés", "seize, Aîné"]) { const r = dit(t); assert.deepEqual([r.q, r.alertes, r.entendus], [{ ai: 16 }, [], []], t); }
  for (const [t, q, type] of [["10 adulent, 12 étudient", { ad: 10, et: 12 }], ["50 et lèves, 3 professer, 2 class", { en: 50, prof: 3, cl: 2 }, "sc"], ["3 babys et 2 auto chtones", { bb: 3, aut: 2 }], ["vingt-cinq enfin", { en: 25 }]]) { const r = dit(t, type); assert.deepEqual(r.q, q, t); assert.equal(r.entendus.length, Object.keys(q).length, t); }
  for (const [t, q] of [["5 nés en 2020", {}], ["10, enfin 12 adultes", { ad: 12 }], ["10 enfin douze adultes", { ad: 12 }], ["adultes 10, enfants 15", { ad: 10, en: 15 }], ["25 accompagnés de 3 adultes", {}]]) { const r = dit(t); assert.deepEqual([r.q, r.entendus], [q, []], t); }
  assert.deepEqual(dit("25 élèves de 6 année", "sc").q, { en: 25 }); });
test("dictée : tranches d'âge écrites de travers (essai de Saheb)", () => {
  for (const x of ["1017 ans", "517 ans", "10-17", "10 17 ans", "5 17", "1017", "5h17 ans"]) { const r = dit(`16 aînés, 23 adultes, 7 étudiants, 12 enfants de ${x}, 4 enfants de moins de 5 ans`); assert.deepEqual([r.q, r.alertes, r.choix], [{ ai: 16, ad: 23, et: 7, en: 12, bb: 4 }, [], []], x); assert.match(r.entendus.join(), /compris « 5 à 17 ans »/, x); }
  for (const x of ["5 à 17 ans", "5-17 ans", "10-17 ans", "5 à 17", "6 à 12 ans"]) { const r = dit(`12 enfants de ${x}`); assert.deepEqual([r.q, r.alertes, r.entendus], [{ en: 12 }, [], []], x); }
  for (const x of ["54 ans", "54", "50 ans", "cinq"]) { const r = dit(`4 enfants de moins de ${x}`); assert.deepEqual([r.q, r.alertes, r.entendus.length], [{ bb: 4 }, [], 1], x); }
  assert.deepEqual(dit("enfants 5 et 17 adultes").q, { ad: 17 }); assert.deepEqual(dit("adultes 5, enfants 17").q, { ad: 5, en: 17 }); });
test("dictée : « innés », « -5 ans », et un mot inconnu se range à la main", () => {
  for (const t of ["16 innés", "16 inné", "16 aidés"]) assert.deepEqual(dit(t).q, { ai: 16 }, t);
  for (const t of ["4 enfants de -5 ans", "4 enfants de moins 5 ans", "4 enfants de mois de 5 ans", "4 enfants de moins de 500", "quatre enfants en moins de 5 ans"]) { const r = dit(t); assert.deepEqual([r.q, r.alertes, r.entendus.length], [{ bb: 4 }, [], 1], t); }
  const r = dit("10 adultes, 16 machins"); assert.deepEqual(r.q, { ad: 10 }); assert.equal(r.inconnus.length, 1); assert.equal(r.inconnus[0].n, 16); assert.ok(r.alertes.includes(r.inconnus[0].alerte)); assert.deepEqual(dit("16 personnes").inconnus, []); assert.deepEqual(dit("10 enfants - 5 adultes").q, { en: 10, ad: 5 }); });
test("dictée : ajouter ou enlever propose le total, sans l'appliquer", () => {
  const deja = { ai: 16, ad: 10, et: 0, en: 0, bb: 0 }, plus = t => comprendre(t, "st", deja);
  for (const t of ["ajoute 5 aînés", "encore cinq ans nés", "5 aînés de plus", "non, rajoute 5 aînés", "10 adultes, ajoute 5 aînés"]) { const r = plus(t); assert.equal(r.q.ai, undefined, t); assert.deepEqual(r.choix.map(c => [c.cle, c.options]), [["ai", [21, 5]]], t); }
  assert.deepEqual(plus("ajoute 4 enfants").q, { en: 4 }); assert.deepEqual(plus("enlève 2 adultes").choix[0].options, [8, 10]); assert.deepEqual(plus("enlève 20 adultes").q, {}); assert.match(plus("enlève 20 adultes").alertes[0], /seulement 10/);
  for (const t of ["ajoute 2, enlève 3", "3 adultes, 5 aînés de plus", "2 enfants en moins", "ajoute 3 classes de 20 élèves"]) assert.deepEqual([plus(t).q, plus(t).choix], [{}, []], t); assert.deepEqual(plus("5 aînés").q, { ai: 5 }); });
test("dictée : la ponctuation de l'iPhone ne change rien (phrase exacte de Saheb)", () => {
  const q = { ai: 9, ad: 31, et: 6, en: 14, bb: 3 };
  for (const type of ["st", "sc", "to", "cj", "cv", "bp"]) for (const t of ["Neuf. Aînés 31 adultes, six étudiants 14 enfants, trois enfants, de moins de cinq ans.", "Neuf aînés. 31, adultes. Six. Étudiants 14 enfants. Trois enfants de moins de. Cinq ans.", "9, aînés, 31 adultes 6 étudiants, 14 enfants, de 5. À 17 ans, 3 enfants de moins de 5, ans", "Neuf. Années 31 adultes, six étudiants, 14 enfants trois. Enfants de moins de 5 ans"]) { const r = dit(t, type); assert.deepEqual([r.q, r.choix, r.alertes, r.inconnus], [q, [], [], []], type + " : " + t); }
  assert.deepEqual(dit("Adultes 10. Enfants 15. Aînés 2.").q, { ad: 10, en: 15, ai: 2 }); assert.deepEqual(dit("14 enfants, 3 de moins de 5 ans").choix[0].options, [14, 11]); assert.deepEqual(dit("28 en tout, adultes 10, enfants 18").q, { ad: 10, en: 18 }); });
test("dictée : moins de 5 ans, nombre après, avec ou sans service", () => {
  for (const [t, q, frais] of [["moins de cinq ans, 17", { bb: 17 }], ["31 adultes moins de 5 ans 4", { ad: 31, bb: 4 }], ["31 adultes, 16 aînés. Moins de cinq ans, 4.", { ad: 31, ai: 16, bb: 4 }], ["moins de 5 ans avec service 10", { bb: 10 }, true], ["10 adultes, moins de 5 ans sans service, 4", { ad: 10, bb: 4 }, false], ["3 enfants de moins de 5 ans avec service", { bb: 3 }, true], ["moins de 5 ans vingt-cinq sans service", { bb: 25 }, false], ["4 moins de 5 ans avec dîner en salle, 12 adultes", { bb: 4, ad: 12 }, true]])
    for (const type of ["st", "sc"]) { const r = dit(t, type); assert.deepEqual([r.q, r.frais, r.alertes, r.choix], [q, frais, [], []], type + " : " + t); }
  const r = dit("moins de 5 ans avec service 10, moins de 5 ans sans service 4"); assert.deepEqual([r.q, r.choix, r.frais], [{}, [], undefined]); assert.match(r.alertes[0], /l’un ou l’autre/);
  assert.deepEqual(dit("10 adultes, 3 enfants de moins de 5 ans 12").q, { ad: 10, bb: 3 }); assert.deepEqual(dit("moins de 5 ans, 4 adultes").q, { ad: 4 }); });
test("dictée : l'ordre fixe propose, sans décider", () => {
  const p = (t, type) => dit(t, type).inconnus.map(x => [x.n, x.probables]);
  assert.deepEqual(p("9 zut, 31 adultes, 6 étudiants"), [[9, ["ai"]]]); assert.deepEqual(p("9 aînés, 31 adultes, 14 enfants, 3 zut"), [[3, ["bb"]]]); assert.deepEqual(p("31 adultes, 6 zut, 3 enfants de moins de 5 ans"), [[6, ["et", "en"]]]);
  assert.deepEqual(p("9, 31 adultes"), [[9, ["ai"]]]); assert.deepEqual(p("9 zut"), [[9, []]]); assert.deepEqual(p("14 enfants, 3 zut, 31 adultes"), [[3, []]]); assert.deepEqual(dit("9 zut, 31 adultes").q, { ad: 31 });
  assert.deepEqual(dit("9 adultes, 31 aînés").q, { ad: 9, ai: 31 }); assert.deepEqual(dit("9 aînés, 14 enfants").inconnus, []); });
test("petite enfance : standard en premier, éducateurs avec les adultes", () => {
  for (const n of ["CPE La Coccinelle", "Centre de la petite enfance Les Petits Tours", "Garderie Voyage", "CPE de l’école verte"]) assert.deepEqual(deviner(n), { type: null, sur: false, pistes: ["st"] }, n);
  assert.deepEqual(deviner("Service de garde École du Lac").pistes, ["sc", "st"]); const r = dit("4 éducatrices, 20 enfants de moins de 5 ans", "st"); assert.deepEqual(r.q, { ad: 4, bb: 20 }); assert.match(r.alertes[0], /avec les adultes/); });
test("retard : jamais pour un passage noté un autre jour que celui du Master", () => { const r = { tm: null, abs: "", done: { s: 1115, m: 1116, n: 20, d: 60 } }; assert.equal(J.etat({ m: 600 }, r, null), "tard"); r.done.hors = true; assert.equal(J.etat({ m: 600 }, r, null), "heure"); });
test("dictée : un mot jamais vu propose la catégorie la plus proche, sans la compter", () => { for (const [t, ty, k] of [["14 édudiants", "st", "et"], ["7 anfans", "st", "en"], ["7 glasse", "sc", "cl"], ["22 adultens", "st", "ad"]]) { const r = comprendre(t, ty); assert.deepEqual([r.q, r.inconnus[0].probables, r.inconnus[0].oreille], [{}, [k], true], t); } for (const t of ["7 motos", "7 tables", "7 personnel", "7 glasse"]) assert.equal(comprendre(t, "st").inconnus[0]?.oreille || false, false, t); });
test("vraie dictée de Saheb au clavier de l'iPhone, mot pour mot", () => { for (const ty of ["sc", "st", "to", "cj", "cv", "bp"]) { const r = comprendre("17. Années 17 étudiants, 17 enfants, 17 professeur.", ty); assert.deepEqual(r.q, { ai: 17, et: 17, en: 17, [ty === "sc" ? "prof" : "ad"]: 17 }, ty); assert.deepEqual([r.choix, r.inconnus], [[], []]); assert.match(r.entendus[0], /« 17\. Années » : compris « 17 aînés »/); } });
test("point ou virgule après un nombre : ignoré partout dans la phrase, dans toutes les catégories", () => { // demandé par Saheb
  const M = { ai: ["aînés", "années"], ad: ["adultes"], et: ["étudiants"], en: ["enfants", "jeunes"], bb: ["enfants de moins de 5 ans"], prof: ["professeurs"], cl: ["classes"], aut: ["autochtones"] };
  for (const ty of ["sc", "st", "to", "cj", "cv", "bp"]) for (const [k, l] of Object.entries(M)) { if (ty === "sc" ? k === "et" : k === "prof" || k === "cl") continue; const autres = [["ai", "aînés", 31], ["ad", "adultes", 32], ["en", "enfants", 34]].filter(x => x[0] !== k).slice(0, 2);
    for (const mot of l) for (const n of ["17", "dix-sept"]) for (const s of [". ", ", ", ".", ",", " . ", "… ", "... ", "; "]) for (const entre of [", ", " ", ". "]) for (const place of [0, 1, 2]) for (const tout of [true, false]) {
      const P = autres.map(([, m, v]) => v + (tout ? s : " ") + m); P.splice(place, 0, n + s + mot); const t = P.join(entre) + "."; assert.deepEqual(comprendre(t, ty).q, { [k]: 17, ...Object.fromEntries(autres.map(([a, , v]) => [a, v])) }, `${ty} : ${t}`); } } });
test("70 à 99 écrits en morceaux : compris, ou demandé quand deux nombres sont possibles", () => {
  const lu = t => { const r = comprendre(t, "st"); return [r.q.ad ?? r.choix[0]?.options, r.entendus.length]; };
  for (let n = 70; n < 100; n++) { const [a, b] = n < 80 ? ["60", n - 60] : ["80", n - 80]; if (b) assert.deepEqual(lu(`${a} ${b} adultes`), [[n, b], 0], n); if (n < 80 || n > 89) assert.deepEqual(lu(`${a}${b} adultes`), [n, 1], n); if (n > 80) { assert.deepEqual(lu(`4 20 ${b} adultes`), [n, 1], n); assert.deepEqual(lu(`420${b} adultes`), [n, 1], n); } }
  for (const [t, o] of [["6 010 adultes", 70], ["42 012 adultes", 92], ["4 20 10 8 adultes", 98], ["60. 10 adultes", [70, 10]], ["60 dix adultes", [70, 10]], ["4 20 adultes", [80, 20]], ["420 adultes", [80, 420]], ["quatre cent vingt adultes", 420], ["9 31 adultes", 31], ["soixante-dix adultes", 70]]) assert.deepEqual(lu(t)[0], o, t);
  assert.deepEqual(comprendre("17 aînés, 60 10 adultes, 4 20 enfants", "st").choix.map(c => [c.cle, c.options]), [["ad", [70, 10]], ["en", [80, 20]]]); assert.deepEqual(comprendre("moins de 5 ans 4, 20 adultes", "st").q, { bb: 4, ad: 20 }); });
test("jamais plus de 3 chiffres : 1 à 999 écrits en morceaux, 1000 et plus refusés", () => { // règle de Saheb
  const dire = n => { const o = [], x = n % 100, d = x - x % 10; if (n > 99) o.push(n - x); if (x > 69) { o.push(x > 79 ? 80 : 60); if (x !== 80) o.push(x - o.at(-1)); } else { if (x > 19) { o.push(d); if (x > d) o.push(x - d); } else if (x) o.push(x); } return o; };
  for (let n = 1; n < 1000; n++) for (const colle of [" ", "", ". "]) { const t = dire(n).join(colle); if (!colle && t.length < 4 && +t !== n) continue; const r = comprendre(t + " adultes", "st"); assert.equal(r.q.ad ?? r.choix[0]?.options[0], n, t); }
  for (const t of ["1000", "1 000", "1234", "1500", "10000"]) { const r = comprendre(t + " adultes, 5 enfants", "st"); assert.deepEqual(r.q, { en: 5 }, t); assert.match(r.alertes[0], /3 chiffres/); }
  assert.deepEqual(comprendre("100 20 adultes", "st").choix[0].options, [120, 20]); assert.match(comprendre("320 adultes", "st").alertes[0], /rare/); assert.deepEqual(comprendre("150 adultes", "st").alertes, []);
});
test("professeurs à part, ou déjà dans les adultes", () => { // demandé par Saheb : 18 adultes, dont 3 professeurs, 4 classes
  const r = dans => ({ type: "sc", n: { ad: 18, ai: 0, et: 0, en: 30, bb: 0 }, prof: 3, cl: 4, hote: 0, ch: 0, acc: 0, aut: 0, dans });
  assert.deepEqual([calculer(r({ prof: "ad" })).base, calculer(r({ prof: "ad" })).profG, J.total(r({ prof: "ad" }))], [45, 3, 48]);
  for (const d of [{}, undefined, false]) assert.deepEqual([calculer(r(d)).base, calculer(r(d)).profG, J.total(r(d))], [48, 3, 51]);
  assert.deepEqual([calculer({ ...r({ prof: "ad" }), cl: 2 }).base, J.total({ ...r({ prof: "ad" }), cl: 2 })], [46, 48]); // le 3e professeur, sans classe, reste un adulte payant
  assert.match(calculer({ ...r({ prof: "ad" }), prof: 20, cl: 20 }).doutes.join(), /vérifie les nombres/);
  assert.equal(calculer({ ...r({ prof: "ad" }), type: "st" }).base, 48);
  for (const t of ["18 adultes dont 3 professeurs, 30 élèves, 4 classes", "18 adultes, incluant trois profs. 30 élèves, 4 classes"]) { const c = comprendre(t, "sc"); assert.deepEqual([c.q, c.dans], [{ ad: 18, prof: 3, en: 30, cl: 4 }, { prof: "ad" }], t); }
  for (const [t, ty] of [["18 adultes dont 3 professeurs", "st"], ["30 élèves dont 3 professeurs", "sc"], ["ajoute 5 adultes dont 3 professeurs", "sc"]]) assert.deepEqual([comprendre(t, ty).q, comprendre(t, ty).dans], [{}, undefined], t);
});
test("besoins particuliers : accompagnateurs à part, ou inclus dans les adultes", () => { // exemple de Saheb : 25 et 10 accompagnateurs
  const r = dans => ({ type: "bp", n: { ad: 25, ai: 0, et: 0, en: 0, bb: 0 }, prof: 0, cl: 0, hote: 10, ch: 0, acc: 0, aut: 0, dans }), x = d => { const c = calculer(r(d)); return [c.base, c.gratuits, c.payants, J.total(r(d))]; };
  assert.deepEqual(x({}), [25, 1, 24, 25]); assert.deepEqual(x({ hote: "ad" }), [15, 0, 15, 15]);
  const c = comprendre("25 adultes dont 10 accompagnateurs", "bp"); assert.deepEqual([c.q, c.dans], [{ ad: 25, hote: 10 }, { hote: "ad" }]); assert.deepEqual(comprendre("25 adultes dont 10 accompagnateurs", "sc").q, {});
});
test("toute entrée gratuite : à part, ou incluse dans un âge", () => { // exemple de Saheb : 25 adultes et 5 autochtones
  const r = (dans, plus = {}) => ({ type: "st", n: { ad: 25, ai: 0, et: 0, en: 0, bb: 0 }, prof: 0, cl: 0, hote: 0, ch: 0, acc: 0, aut: 5, dans, ...plus }), x = o => { const c = calculer(o); return [c.base, c.gratuits, c.payants, J.total(o)]; };
  assert.deepEqual(x(r({})), [25, 1, 24, 30]); assert.deepEqual(x(r({ aut: "ad" })), [20, 0, 20, 25]);
  const mixte = { ad: 25, ai: 0, et: 0, en: 30, bb: 0 }; assert.deepEqual(calculer(r({ aut: "en" }, { n: mixte })).payes.ad + calculer(r({ aut: "en" }, { n: mixte })).gratuits, 25); assert.equal(J.total(r({ aut: "en" }, { n: mixte })), 55);
  assert.deepEqual(x(r({ aut: "en" })), [20, 0, 20, 25]); // l'âge choisi n'a plus personne : on revient aux adultes
  assert.deepEqual(x(r({ aut: "ad", ch: "ad" }, { ch: 1 })), [19, 0, 19, 24]); assert.match(calculer(r({ aut: "ad" }, { aut: 30 })).doutes.join(), /vérifie les nombres/);
  for (const [t, ty, q, d] of [["25 adultes dont 5 autochtones", "st", { ad: 25, aut: 5 }, { aut: "ad" }], ["10 adultes, 30 élèves dont cinq autochtones", "sc", { ad: 10, en: 30, aut: 5 }, { aut: "en" }], ["25 aînés dont 10 accompagnateurs", "bp", { ai: 25, hote: 10 }, { hote: "ai" }], ["20 adultes dont 2 guides", "to", { ad: 20, hote: 2 }, { hote: "ad" }]]) { const c = comprendre(t, ty); assert.deepEqual([c.q, c.dans], [q, d], t); }
  assert.deepEqual(comprendre("20 enfants dont 1 chauffeur", "st").q, {});
});
test("groupe ordinaire : 21 adultes et l'accompagnateur d'une personne à mobilité réduite", () => { // exemple de Saheb
  const x = dans => { const r = { type: "st", n: { ad: 21, ai: 0, et: 0, en: 0, bb: 0 }, prof: 0, cl: 0, hote: 0, ch: 0, acc: 1, aut: 0, dans }, c = calculer(r); return [c.gratuits, c.payants]; };
  assert.deepEqual([x({}), x({ acc: "ad" })], [[1, 20], [0, 20]]);
  for (const t of ["21 adultes dont 1 accompagnateur d'une personne à mobilité réduite", "21 adultes dont un accompagnateur de personne handicapée"]) { const c = comprendre(t, "st"); assert.deepEqual([c.q, c.dans], [{ ad: 21, acc: 1 }, { acc: "ad" }], t); }
  assert.deepEqual(comprendre("21 adultes, 1 accompagnateur d'une personne à mobilité réduite", "st").q, { ad: 21, acc: 1 });
  assert.deepEqual(comprendre("21 adultes dont 1 accompagnateur", "st").q, {}); // lequel ? on ne devine pas
});
