/* node essais/journee-fictive/construire.mjs [dossier de sortie]
   Prépare une page à part, jamais dans l'app : le faux Master B est lu par le vrai lecteur, puis une journée est inventée autour.
   Le bassin, la courbe et les règles sont les fichiers mêmes de l'app, copiés tels quels. */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { lirePage, assembler, motsPdf } from "../../risonatore/lecture/lire-master.mjs"; import { recoller } from "../../risonatore/lecture/pdf.mjs"; import { groupesDuMaster, fiche, neuve, visite, isoMaster } from "../../risonatore/noyau/journee.mjs";
const ICI = new URL("./", import.meta.url), APP = new URL("../../risonatore/", ICI), OU = process.argv[2] || "/tmp/journee-fictive", MUSEE = "Biodôme";
const lib = await import("../../risonatore/lecture/moteur/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("lecture/moteur/pdf.worker.min.mjs", APP).href;
const doc = await lib.getDocument({ data: new Uint8Array(readFileSync(new URL("../fictif/faux-master-B.pdf", ICI))), isEvalSupported: false, verbosity: 0 }).promise, P = [], rep = JSON.parse(readFileSync(new URL("../fictif/reponses-B.json", ICI)));
for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i), { items } = await p.getTextContent(); P.push(lirePage(motsPdf(recoller(items, p.getViewport({ scale: 1 }).height)))); }
const groupes = groupesDuMaster(assembler(P)).filter(g => visite(g, MUSEE)).map(g => ({ id: "n" + g.no, ...g })), jour = isoMaster(rep.jour), S = neuve(MUSEE, jour); await doc.loadingTask?.destroy();
// Le hasard est toujours le même : la journée se rejoue à l'identique. Le Master dit l'heure et le nombre prévus ; l'arrivée et le nombre réels sont inventés.
let graine = 41; const alea = () => (graine = (graine * 48271) % 2147483647) / 2147483647, entre = (a, b) => Math.round(a + (b - a) * alea());
const passages = groupes.sort((a, b) => visite(a, MUSEE).m - visite(b, MUSEE).m).flatMap((g, i) => {
  if (i % 11 === 7) return []; // jamais venu : aucun poisson
  const prevu = Math.max(...rep.groupes.find(x => x.no === g.no).activites.map(a => a.nb)), e = Math.max(9 * 60 + 2, visite(g, MUSEE).m + (i % 6 === 4 ? entre(18, 32) : entre(-12, 8)));
  return [{ id: g.id, type: fiche(S, g).pistes?.[0] || "st", e, fin: e + entre(3, 8), prevu, n: Math.max(6, Math.round(prevu * (.85 + .3 * alea()))) }];
}).sort((a, b) => a.e - b.e);
rmSync(OU, { recursive: true, force: true }); mkdirSync(OU, { recursive: true });
for (const d of ["bassin", "noyau"]) cpSync(new URL(d, APP), `${OU}/${d}`, { recursive: true });
cpSync(new URL("style.css", APP), `${OU}/style.css`); for (const f of ["index.html", "demo.mjs"]) cpSync(new URL(f, ICI), `${OU}/${f}`);
for (const f of readFileSync(`${OU}/style.css`, "utf8").matchAll(/url\(["']?([^"')]+)/g)) if (!f[1].startsWith("data:")) cpSync(new URL(f[1], APP), `${OU}/${f[1]}`);
// Une page de claude.ai ne sert pas les modèles .glb : ici seulement, ils voyagent en texte dans un .json
for (const f of readdirSync(`${OU}/bassin/modeles`).filter(f => f.endsWith(".glb"))) { const g = `${OU}/bassin/modeles/${f}`; writeFileSync(`${g}.json`, JSON.stringify({ base64: readFileSync(g).toString("base64") })); rmSync(g); }
const R = `${OU}/bassin/reserve.mjs`, avant = readFileSync(R, "utf8"), appel = "await fetch(url).catch(() => null)"; if (!avant.includes(appel)) throw new Error("reserve.mjs a changé : revoir la lecture des modèles");
writeFileSync(R, avant.replace(appel, 'await (nom.endsWith(".glb") ? fetch(url + ".json").then(async r => new Response(Uint8Array.from(atob((await r.json()).base64), c => c.charCodeAt(0)))) : fetch(url)).catch(() => null)'));
writeFileSync(`${OU}/journee.json`, JSON.stringify({ jour, musee: MUSEE, groupes, passages }, null, 1));
console.log(`${passages.length} passages, ${groupes.length} groupes au Master ; ${readdirSync(OU, { recursive: true }).length} fichiers dans ${fileURLToPath(new URL("file://" + OU))}`);
