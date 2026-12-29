/* ENTRÉE DE LA LECTURE. Photo ou PDF -> pages de fiches. Le document ne quitte jamais l'appareil et n'est pas gardé. */
import { lirePage, motsPdf } from "./lire-master.mjs";
import { lirePreuve } from "./lire-preuve.mjs";
import { ouvrirPdf, motsDePage, pageEnImage } from "./pdf.mjs";

const ICI = new URL("./", import.meta.url);
export const RESERVE = "risonatore-lecteur-1"; // changer le numéro si une pièce change
const PIECES = { wasm: ["moteur/ort-wasm-simd-threaded.wasm", 14848852], trouver: ["modeles/trouver.onnx", 5041629], lire: ["modeles/lire.onnx", 6110110], alphabet: ["modeles/alphabet.json", 751] };
const TOTAL = Object.values(PIECES).reduce((s, p) => s + p[1], 0), COTE_MAX = 3600; // assez pour lire, sans saturer la mémoire du téléphone
const erreur = (message, code) => Object.assign(new Error(message), { code });
let lot = 0, couper = null, ouvrier = null, file = Promise.resolve(), enCours = null;

const reserve = () => caches.open(RESERVE).catch(() => null);
async function piece([chemin, taille], avance = () => {}) {
  const url = new URL(chemin, ICI).href, r = await reserve(), garde = await r?.match(url);
  if (garde) { const b = await garde.arrayBuffer(); if (b.byteLength === taille) { avance(taille); return b; } await r.delete(url); }
  const rep = await fetch(url).catch(() => null);
  if (!rep?.ok) throw erreur("Le lecteur de photos n’est pas encore sur ce téléphone. Ouvre l’app une fois avec internet.", "reseau");
  const blocs = [], flux = rep.body.getReader(); let n = 0;
  try { for (;;) { const { done, value } = await flux.read(); if (done) break; blocs.push(value); n += value.length; avance(n); } } catch { throw erreur("Le téléchargement du lecteur s’est interrompu.", "reseau"); }
  const tout = await new Blob(blocs).arrayBuffer();
  if (tout.byteLength !== taille) throw erreur("Le lecteur est arrivé incomplet. Réessaie avec une meilleure connexion.", "reseau");
  await r?.put(url, new Response(tout.slice(0))).catch(() => {}); // réserve pleine : on lira quand même
  return tout;
}

/** Le lecteur est-il déjà sur l'appareil ? */
export async function pret() { const r = await reserve(); if (!r) return false; return (await Promise.all(Object.values(PIECES).map(p => r.match(new URL(p[0], ICI).href)))).every(Boolean); }
/** Télécharge le lecteur (26 Mo, une seule fois). avance(0 à 1) */
export function preparer(avance = () => {}) {
  return enCours ??= (async () => { const fait = {}; for (const [k, p] of Object.entries(PIECES)) await piece(p, n => { fait[k] = Math.min(n, p[1]); avance(Object.values(fait).reduce((s, x) => s + x, 0) / TOTAL); }); })().finally(() => { enCours = null; });
}

function demander(w, message, transfert, attendu) {
  return new Promise((ok, non) => {
    couper = () => { w.terminate(); non(erreur("Lecture abandonnée.", "abandon")); };
    const rate = m => { w.terminate(); if (w === ouvrier) ouvrier = null; non(erreur(m, "lecture")); };
    w.onerror = e => rate(`Le lecteur n’a pas démarré sur cet appareil. ${e.message || ""}`.trim());
    w.onmessage = ({ data: m }) => m.type === attendu ? ok(m) : rate(`La lecture s’est arrêtée : ${m.message}`);
    w.postMessage(message, transfert);
  });
}
async function demarrer() {
  if (ouvrier) return ouvrier;
  if (enCours) await enCours;
  const p = {}; for (const k in PIECES) p[k] = await piece(PIECES[k]);
  const w = new Worker(new URL("ouvrier.mjs", ICI), { type: "module" }), alphabet = JSON.parse(new TextDecoder().decode(p.alphabet));
  await demander(w, { type: "charger", ...p, alphabet }, [p.wasm, p.trouver, p.lire], "pret");
  return ouvrier = w;
}

// Le navigateur ouvre la photo (HEIC compris sur iPhone) et la remet dans le bon sens
async function pixels(fichier) {
  const url = URL.createObjectURL(fichier), img = new Image();
  try {
    img.src = url;
    await img.decode().catch(() => { throw erreur("Ce fichier ne s’ouvre pas comme une image.", "fichier"); });
    const k = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    c.width = c.height = 0; // rend la mémoire tout de suite
    return d;
  } finally { URL.revokeObjectURL(url); }
}
async function lirePixels(d, quoi = "master") {
  const r = await demander(await demarrer(), { type: "lire", quoi, pixels: d.data.buffer, largeur: d.width, hauteur: d.height }, [d.data.buffer], "lu");
  if (!r.page && quoi === "preuve") throw erreur("Je ne trouve pas le tableau des billets. Reprends la photo bien à plat, avec « Produit, Quantité, Prix, Total » dans l’image.", "illisible");
  if (!r.page) throw erreur("Page non reconnue : reprends-la bien à plat, toute la feuille visible.", "illisible");
  return { page: r.page, floue: r.nettete < 0.9 };
}
const chacunSonTour = f => { const n = lot, t = file.then(() => { if (n !== lot) throw erreur("Lecture abandonnée.", "abandon"); return f(); }); file = t.catch(() => {}); return t; };

/** Une photo -> { page, floue }. Une lecture à la fois, dans l'ordre des demandes. */
export const lireUnePhoto = fichier => chacunSonTour(async () => lirePixels(await pixels(fichier)));

/** Un PDF -> [{ page, floue }]. avance(page, total) */
export const lireUnPdf = (fichier, avance = () => {}) => chacunSonTour(async () => {
  const pdf = await ouvrirPdf(new Uint8Array(await fichier.arrayBuffer())).catch(() => { throw erreur("Ce PDF ne s’ouvre pas.", "fichier"); }), out = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      avance(i, pdf.numPages);
      const mots = await motsDePage(pdf, i);
      // une page sans texte est une image numérisée
      out.push(mots.length > 3 ? { page: lirePage(motsPdf(mots)), floue: false } : await lirePixels(await pageEnImage(pdf, i)).catch(e => { if (e.code !== "illisible") throw e; return { page: null, floue: true, no: i }; }));
    }
  } finally { pdf.loadingTask.destroy(); }
  return out;
});

/** Une preuve de paiement, en photo ou en PDF -> [{ no, date, lignes, montants, piste }], une par page */
export const lirePreuves = fichier => chacunSonTour(async () => {
  if (!/pdf$/i.test(fichier.type || fichier.name)) return [(await lirePixels(await pixels(fichier), "preuve")).page];
  const pdf = await ouvrirPdf(new Uint8Array(await fichier.arrayBuffer())).catch(() => { throw erreur("Ce PDF ne s’ouvre pas.", "fichier"); }), out = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const mots = await motsDePage(pdf, i), d = mots.length > 3 ? lirePreuve(mots) : (await lirePixels(await pageEnImage(pdf, i), "preuve").catch(e => { if (e.code !== "illisible") throw e; return {}; })).page;
      if (d?.lignes.length) { for (const l of d.lignes) delete l.ou; out.push(d); }
    }
  } finally { pdf.loadingTask.destroy(); }
  if (!out.length) throw erreur("Je ne trouve pas de tableau de billets dans ce PDF. Est-ce bien une preuve de paiement ?", "illisible");
  return out;
});

/** abandonner : arrête tout de suite, y compris les pages en attente. ranger : rend la mémoire du téléphone une fois les pages lues. */
export function abandonner() { lot++; ouvrier = null; couper?.(); couper = null; }
export function ranger() { file.then(() => { ouvrier?.terminate(); ouvrier = null; }); }
