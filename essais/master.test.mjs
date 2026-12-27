// Lecture des deux faux Masters en PDF, page par page, avec les fichiers de l'app
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { lirePage, assembler, motsPdf } from "../risonatore/lecture/lire-master.mjs"; import { recoller } from "../risonatore/lecture/pdf.mjs"; import { comparer } from "./comparer.mjs"; import { alleger, groupesDuMaster } from "../risonatore/noyau/journee.mjs";
const lib = await import("../risonatore/lecture/moteur/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("../risonatore/lecture/moteur/pdf.worker.min.mjs", import.meta.url).href;
const F = f => new URL("fictif/" + f, import.meta.url);
for (const x of ["A", "B"]) test("faux Master " + x, async () => {
  const doc = await lib.getDocument({ data: new Uint8Array(readFileSync(F(`faux-master-${x}.pdf`))), isEvalSupported: false, verbosity: 0 }).promise, P = [], rep = JSON.parse(readFileSync(F(`reponses-${x}.json`)));
  for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i), { items } = await p.getTextContent(); P.push(lirePage(motsPdf(recoller(items, p.getViewport({ scale: 1 }).height)))); }
  const r = assembler(P), k = comparer(r, rep); assert.deepEqual(k.silence, []); assert.deepEqual(r.alertes, []); for (const [c, [a, b]] of Object.entries(k.o)) assert.equal(a, b, c);
  // la version allégée, celle que l'app garde, mène à la même liste
  assert.deepEqual(groupesDuMaster(assembler(JSON.parse(JSON.stringify(P.map(alleger))))), groupesDuMaster(r)); await doc.loadingTask?.destroy();
});
