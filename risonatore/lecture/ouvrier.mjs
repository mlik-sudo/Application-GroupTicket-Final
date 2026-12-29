/* Travaille en arrière-plan pour que l'app reste fluide. Reçoit les pixels d'une page, rend ses fiches.
   Les mots lus (contacts compris) ne sortent jamais d'ici. Aucun envoi réseau. */
import * as ort from "./moteur/ort.wasm.bundle.min.mjs";
import { creerVision, tourner } from "./vision.mjs";
import { lirePhoto } from "./lire-photo.mjs";
import { lirePage } from "./lire-master.mjs";
import { photoDePreuve } from "./lire-preuve.mjs";

let vision;
onmessage = async ({ data: m }) => {
  try {
    if (m.type === "charger") {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmBinary = m.wasm;
      const ouvrir = b => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ["wasm"] });
      vision = creerVision(ort, await ouvrir(m.trouver), await ouvrir(m.lire), m.alphabet);
      postMessage({ type: "pret" });
    } else if (m.quoi === "preuve") {
      postMessage({ type: "lu", page: await photoDePreuve(vision, tourner, { width: m.largeur, height: m.hauteur, data: new Uint8ClampedArray(m.pixels) }) });
    } else {
      const r = await lirePhoto(vision, tourner, { width: m.largeur, height: m.hauteur, data: new Uint8ClampedArray(m.pixels) });
      postMessage({ type: "lu", page: r.mots ? lirePage(r.mots) : null, nettete: r.nettete || 0 });
    }
  } catch (e) { postMessage({ type: "erreur", message: String(e && e.message || e) }); }
};
