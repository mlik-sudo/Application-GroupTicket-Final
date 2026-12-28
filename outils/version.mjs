/* node outils/version.mjs : à lancer après chaque changement. Écrit dans sw.js la liste des fichiers et une empreinte,
   pour que les téléphones sachent qu'une nouvelle version existe. « --verifier » : ne change rien, échoue si c'est périmé. */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const R = new URL("../risonatore/", import.meta.url), lire = f => readFileSync(new URL(f, R));
const LOURDS = /\.(wasm|onnx)$|alphabet\.json$|^sw\.js$|LICENSE|licences\/|^bassin\/(decor|modeles)\//; // le lecteur de photos et le décor du bassin ont leur propre réserve (lecture/lecteur.mjs, bassin/reserve.mjs)
const F = readdirSync(R, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => (d.parentPath + "/" + d.name).slice(R.pathname.length).replace(/^\//, "")).filter(f => !LOURDS.test(f)).sort();
const avant = lire("sw.js").toString(), liste = F.map(f => f === "index.html" ? "./" : f), h = createHash("sha256");
for (const f of F) h.update(f).update(lire(f));
h.update(avant.replace(/^const COPIE.*$/m, ""));
const apres = avant.replace(/^const COPIE.*$/m, `const COPIE = "risonatore-app-${h.digest("hex").slice(0, 10)}", FICHIERS = ${JSON.stringify(liste)};`);
if (process.argv.includes("--verifier")) { if (avant !== apres) { console.error("sw.js est périmé : lance node outils/version.mjs"); process.exit(1); } }
else writeFileSync(new URL("sw.js", R), apres);
