/* JOURNÉE FICTIVE. Seuls l'horloge et les passages sont inventés ; les entrées, les sorties, la courbe, les espèces et le dessin viennent des fichiers de l'app.
   Rien n'est lu ni enregistré sur le téléphone. */
import { creerBassin } from "./bassin/bassin.mjs";
import { etatBassin, panneau, hj, MINUTE } from "./bassin/vue.mjs";
import { sejours } from "./noyau/bassin.mjs";
import { neuve } from "./noyau/journee.mjs";
import { esc, pl } from "./noyau/mots.mjs";

const $ = i => document.getElementById(i), D = await (await fetch("journee.json")).json(), minuit = new Date(`${D.jour}T00:00`).getTime(), HEURES = { ouvre: 9, ferme: 17 }, VITESSES = [1, 3, .2], DEBUT = 535;
const FIN = 17 * 60 + 5, quand = m => minuit + m * MINUTE;
const S = { ...neuve(D.musee, D.jour), jm: D.jour, groupes: D.groupes };
// Ce que la caisse aurait écrit à cette minute-là, dans la même forme que l'app
const vides = () => ({ n: { ad: 0, ai: 0, et: 0, en: 0, bb: 0 }, hote: 0, ch: 0, acc: 0, aut: 0, prof: 0, cl: 0, vis: {} });
function caisse(m) { S.g = {}; for (const p of D.passages) if (p.e <= m) S.g[`${D.musee}|${p.id}`] = { ...vides(), type: p.type, ...(m < p.fin ? { tm: { acc: 0, run: 1, s: p.e, e: quand(p.e) } } : { done: { s: p.e, e: quand(p.e), m: p.fin, n: p.n, d: (p.fin - p.e) * 60 } }) }; return S; }
const complet = sejours(caisse(1440)), minute = x => Math.round((x - minuit) / MINUTE);
// Les événements de la journée, dans l'ordre : c'est ce que les flèches parcourent
const EVT = complet.flatMap(g => { const p = D.passages.find(p => p.id === g.id); return [{ m: p.e, k: "e", nom: g.nom, n: 0, x: `<b>${esc(g.nom)}</b> entre` }, { m: p.fin, k: "f", nom: g.nom, n: g.n, x: `<b>${esc(g.nom)}</b> est facturé, ${pl(g.n, "personne")}` }, { m: minute(g.sortie), k: "s", nom: g.nom, n: g.n, x: `<b>${esc(g.nom)}</b> sort, ${g.n} de moins` }]; }).sort((a, b) => a.m - b.m);

// Plusieurs choses à la même minute : on compte ; deux noms tiennent encore, abrégés
const court = t => { t = esc(t.length > 23 ? t.slice(0, 22).trim() + "…" : t); return `<b>${t}</b>`; };
const ensemble = l => [["e", "entre", "entrent", ""], ["f", "est facturé", "sont facturés", " de plus"], ["s", "sort", "sortent", " de moins"]].flatMap(([k, un, des, mot]) => { const y = l.filter(z => z.k === k), n = y.reduce((s, z) => s + z.n, 0); return y.length ? [`${l.length === 2 && y.length === 2 ? y.map(z => court(z.nom)).join(" et ") : `<b>${pl(y.length, "groupe")}</b>`} ${y.length > 1 ? des : un}${mot && `, ${n}${mot}`}`] : []; }).join(" ; ");
let m = DEBUT, joue = false, vit = 0, plein = false, choisi = null, tranche = null, doigt = false, eau = null, vu = "";
S.poissons = {}; for (let x = DEBUT; x <= FIN; x++) etatBassin(caisse(x), quand(x)); // les poissons sont attribués dans l'ordre de la journée : reculer ne les change pas
function dessiner() {
  const x = Math.floor(m), t = quand(x), E = etatBassin(caisse(x), t);
  if (!E.la.some(g => g.id === choisi)) choisi = null;
  $("app").classList.toggle("plein", plein); $("panneau").inert = $("temps").inert = plein; $("sortir-plein").hidden = !plein;
  if (!doigt) { const h = panneau(E, t + MINUTE - 1, { heures: HEURES, choisi, tranche, calme: "Le bassin est calme : personne n’est encore passé à la caisse, ou tout le monde est sorti." }), P = $("panneau"); if (h !== vu) { const y = P.querySelector(".defile")?.scrollTop || 0; P.innerHTML = vu = h; P.querySelector(".defile").scrollTop = y; } }
  const e = EVT.findLast(e => e.m <= x), meme = e ? EVT.filter(y => y.m === e.m) : [], q = e ? `<span>${hj(quand(e.m))} : ${meme.length > 1 ? ensemble(meme) : e.x}</span>` : "<span>Journée inventée, tirée du faux Master. Touche le triangle pour la jouer.</span>"; if ($("quoi").innerHTML !== q) $("quoi").innerHTML = q;
  $("heure").value = x; $("heure").setAttribute("aria-valuetext", hj(t)); $("jouer").innerHTML = joue ? '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>'; $("jouer").ariaLabel = joue ? "Pause" : "Jouer"; $("vite").textContent = ["Normal", "Rapide", "Lent"][vit];
  if (eau) { eau.rythme(joue ? [3, 7, 2][vit] : 3); eau.montrer(E.la, E.code, t); eau.choisir(choisi); eau.plein(plein); }
}
const aller = x => { m = Math.max(DEBUT, Math.min(FIN, x)); if (m >= FIN) joue = false; dessiner(); };
let avant = performance.now(); setInterval(() => { const n = performance.now(), dt = Math.min(1, (n - avant) / 1000); avant = n; if (joue && !document.hidden) { const x = Math.floor(m); m = Math.min(FIN, m + dt * VITESSES[vit]); if (m >= FIN) joue = false; if (Math.floor(m) !== x || !joue) dessiner(); } }, 100);

$("heure").max = FIN; $("heure").oninput = e => { joue = false; aller(+e.target.value); };
$("jouer").onclick = () => { if (m >= FIN) m = DEBUT; joue = !joue; dessiner(); }; $("vite").onclick = () => { vit = (vit + 1) % 3; dessiner(); };
$("apres").onclick = () => { joue = false; aller(EVT.find(e => e.m > Math.floor(m))?.m ?? FIN); }; $("avant").onclick = () => { joue = false; aller(EVT.findLast(e => e.m < Math.floor(m))?.m ?? DEBUT); };
const poser = v => { plein = v; choisi = null; dessiner(); };
$("bassin").addEventListener("click", e => { const x = e.target.closest("[data-a]"); if (!x) return; const { a, v } = x.dataset; doigt = false; if (a === "plein") poser(v === "oui"); if (a === "tranche") { tranche = tranche === +v ? null : +v; dessiner(); } if (a === "poisson") { choisi = choisi === v ? null : v; dessiner(); } });
$("panneau").addEventListener("pointerdown", () => { doigt = true; }); for (const f of ["pointerup", "pointercancel"]) addEventListener(f, () => setTimeout(() => { if (doigt) { doigt = false; dessiner(); } }, 60)); // ne pas remplacer ce que le doigt touche
addEventListener("keydown", e => { if (e.key === "Escape" && plein) poser(false); });

dessiner();
async function remplir() {
  const dire = x => { $("attente").innerHTML = x ? `<span>${x}</span>` : ""; }; dire("L’eau se remplit"); const vieille = $("eau"), toile = vieille.cloneNode(); toile.classList.remove("pret"); vieille.replaceWith(toile);
  try { eau = await creerBassin({ boite: $("bassin"), toile, etiquette: $("etiquette"), avance: x => dire(`L’eau se remplit : ${Math.round(x * 100)} %`), perdu: () => { eau?.fermer(); eau = null; remplir(); },
    toucher: id => { if (plein) poser(false); else if (id) { choisi = choisi === id ? null : id; dessiner(); $("panneau").querySelector('.po[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); } else poser(true); } });
    dire(""); toile.classList.add("pret"); dessiner(); eau.marche(true); } catch (e) { console.error(e); dire("L’aquarium ne peut pas s’afficher ici. Les chiffres restent justes."); }
}
document.addEventListener("visibilitychange", () => eau?.marche(!document.hidden));
globalThis.journeeFictive = { aller, laisser: s => eau?.laisser(s), etat: () => { const E = etatBassin(caisse(Math.floor(m)), quand(Math.floor(m))); return { heure: hj(quand(Math.floor(m))), personnes: E.n, groupes: E.la.map(g => ({ nom: g.nom, n: g.n, espece: g.esp, entree: hj(g.entree), sortie: hj(g.sortie) })), code: E.code }; } }; // pour les essais
remplir();
