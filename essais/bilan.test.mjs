import test from "node:test"; import assert from "node:assert/strict"; import { writeFileSync } from "node:fs";
import * as B from "../risonatore/noyau/bilan.mjs"; import { neuve } from "../risonatore/noyau/journee.mjs";
const n0 = { ad: 0, ai: 0, et: 0, en: 0, bb: 0 }, r = p => ({ n: { ...n0 }, type: null, prof: 0, aut: 0, vis: {}, done: null, abs: "", tm: null, ...p });
const journee = () => ({ ...neuve("Biodôme", "2026-12-27"), x: [{ id: "x1", nom: "Imprévu", no: "", musee: "Biodôme" }], groupes: [{ id: "n1111111", no: "1111111", nom: "École Un", visites: [{ site: "Biodôme", m: 600 }, { site: "Planétarium", m: 700 }] }, { id: "n2222222", no: "2222222", nom: "Club", visites: [{ site: "Biodôme", m: 610 }] }, { id: "n3", no: "3333333", nom: "Jamais venu", visites: [{ site: "Biodôme", m: 620 }] }],
  g: { "Biodôme|n1111111": r({ done: { s: 640, m: 645, n: 50, d: 300 } }), "Biodôme|n2222222": r({ done: { s: 611, m: 612, n: 20, d: 100 } }), "Biodôme|x1": r({ done: { s: 650, m: 651, n: 5, d: 0 } }) } });

test("le bilan porte la date de la journée et le musée, et ne change rien à la journée", () => { const S = journee(), avant = JSON.stringify(S), x = B.relever(S); assert.equal(JSON.stringify(S), avant);
  assert.deepEqual([x.jour, x.musee, x.l.map(g => g.e)], ["2026-12-27", "Biodôme", ["tard", "heure", "attendu", "heure"]]); const c = B.chiffres(x); assert.deepEqual([c.personnes, c.moyenne, c.chronos[0].nom], [75, 200, "École Un"]);
  for (const g of x.l) assert.equal(B.SECTIONS.filter(([, f]) => f(g)).length, 1); });
test("mise de côté : un bilan par musée où il s'est passé quelque chose, sans écraser les autres", () => { const S = journee(); let L = B.archiver([], S, "a"); assert.deepEqual(L.map(x => x.musee), ["Biodôme"]);
  S.g["Planétarium|n1111111"] = r({ done: { s: 700, m: 701, n: 50, d: 60 } }); L = B.archiver(L, S, "b"); assert.equal(L.length, 3); assert.equal(new Set(L.map(x => x.id)).size, 3); assert.equal(B.archiver(L, neuve("Biodôme", "2026-12-28"), "c").length, 3);
  const m = new Map(), mem = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; B.garder(mem, L); assert.deepEqual(B.charger(mem), { L, abimee: false }); m.set(B.CLE, JSON.stringify([L[0], { x: 1 }])); assert.deepEqual(B.charger(mem), { L: [L[0]], abimee: true }); });
test("PDF : structure exacte, plusieurs pages, caractères difficiles", () => {
  const lignes = Array.from({ length: 70 }, (_, i) => ["9 h 00", "9 h 05", i === 3 ? "Œuvre d’été (çà) \\ Łódź 学校 " + "trèslongmotsansespace".repeat(4) : `Groupe ${i} de l’École de la Rivière-aux-Hirondelles, voyage annuel`, "1234567", "50", "5 min 03 s"]);
  const o = B.pdf({ titre: "Bilan du jour", sous: "Biodôme, dimanche 27 décembre 2026", resume: [["70", "Venus"]], entetes: ["Prévu", "Facturé", "Groupe", "Réservation", "Personnes", "Durée"], sections: [{ titre: "Venus à l’heure", lignes }], notes: ["Note"], pied: (i, n) => `Page ${i} de ${n}` }), s = new TextDecoder().decode(o);
  assert.equal(o.length, s.length); const debut = +/startxref\n(\d+)/.exec(s)[1]; assert.ok(s.startsWith("xref", debut)); [...s.slice(debut).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, +m[1]))); assert.ok(+/Count (\d+)/.exec(s)[1] > 1);
  if (process.env.PDF) writeFileSync(process.env.PDF, o); });
