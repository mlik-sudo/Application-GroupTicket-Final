/* PAGE « MIROIR » : la Toile du jour, l'Atelier intérieur, la Galerie. Emprunte à l'app ses morceaux d'écran.
   Tout reste sur le téléphone, à part de la caisse : rien d'ici n'entre dans un bilan ni dans un PDF. */
import * as N from "../noyau/miroir.mjs";
import { pl, esc, hm, NB, b } from "../noyau/mots.mjs";
import { isoJour } from "../noyau/journee.mjs";
import { Peinture, densite } from "./peinture.mjs";
import { OUTILS, ouvrirAtelier, legendeHtml } from "./atelier.mjs";
import * as reserve from "./reserve.mjs";
import { OBJETS } from "../icones.mjs";

const PIG = Object.fromEntries(N.CLES.map(k => [k, densite(N.EMOTIONS[k].teinte)])), ECH = () => globalThis.MIROIR_ECH || 2;
const midi = iso => new Date(iso + "T12:00"), jourDit = iso => midi(iso).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" }), court = iso => midi(iso).toLocaleDateString("fr-CA", { day: "numeric", month: "short" });
const CALME = matchMedia("(prefers-reduced-motion:reduce)");

/* app : { page, dessiner, haut, titre, ouvrir, fermer, dessinerFeuille, avis, dire, heures } */
export function creerMiroir(app) {
  const $ = i => document.getElementById(i), lien = document.createElement("link"); lien.rel = "stylesheet"; lien.href = "miroir/miroir.css"; document.head.append(lien);
  const lu = N.charger(localStorage), M = lu.M; if (lu.abimee) app.dire("Des traces du Miroir étaient illisibles : elles ont été laissées de côté.");
  let vue = "toile", outil = null, P = null, contenu = "", tour = 0, fort = false, oeuvres = null, urls = new Map(), voit = null, rangee = "oeuvres", recul = 0, ordre = null, tout = false;
  const garder = () => { if (!N.garder(localStorage, M)) app.dire("Le téléphone refuse d’enregistrer cette trace."); }, rafraichir = () => { if (app.page() === "miroir") app.dessiner(); };
  const g = (e, i = 1) => `<i class="mi-g mi-${e}${i === 2 ? " fort" : ""}"></i>`;

  /* ---- La peinture : une seule feuille, rendue au téléphone quand on quitte la page ---- */
  function peinture() { if (P?.perdue) { P = null; contenu = ""; } if (!P) { try { P = new Peinture(); if (globalThis.MIROIR_ESSAI) globalThis.MIROIR_ESSAI = P; } catch { return null; } } return P; }
  function quitter() { tour++; if (P) { P.toile.remove(); P.fermer(); P = null; contenu = ""; } }
  /* Peint des traces l'une après l'autre. place(t) -> { x, y, e }. cle : ce que la feuille montre déjà n'est pas repeint. */
  function peindre(hote, larg, haut, L, place, base) {
    const p = peinture(); if (!p) { hote.innerHTML = '<p class="mi-vide">Ce téléphone ne peut pas peindre ici. Tes traces sont gardées quand même.</p>'; return; }
    const cles = L.map(t => `${t.id}.${t.m}.${t.i}`), debut = `${base}|${larg}x${haut}|`; hote.prepend(p.toile); p.toile.setAttribute("role", "img"); p.toile.setAttribute("aria-label", L.length ? `Aquarelle de ${pl(L.length, "moment noté")}` : "Papier blanc"); p.toile.style.transform = "";
    if (contenu === debut + cles.join()) return p.voir(); const moi = ++tour; let reste = L, lent = false;
    if (contenu.startsWith(debut) && cles.slice(0, -1).join() === contenu.slice(debut.length) && L.length) { reste = L.slice(-1); lent = true; } else p.feuille(larg, haut, { ech: Math.min(ECH(), 1400 / Math.max(larg, haut)) });
    contenu = ""; const file = reste.map(t => { const { x, y, e } = place(t); return N.tache(t, x, y, PIG[t.e], e); }), fini = () => { contenu = debut + cles.join(); hote.dispatchEvent(new Event("peint")); };
    if (!file.length) { p.voir(); return fini(); }
    let k = 0, j = 0, n = 0; const part = lent && !CALME.matches ? 5 : Math.max(100, Math.ceil(file.length * 310 / 150));
    const pas = () => { if (moi !== tour || p !== P || !p.F) return; if (!p.toile.isConnected) return; for (let r = part; r > 0;) { const E = file[k][j]; if (!n) p.gouttes(E.gouttes); const d = Math.min(r, E.pas - n); p.avancer(d, false); n += d; r -= d; if (n >= E.pas) { n = 0; if (++j >= file[k].length) { j = 0; p.secher(); if (++k >= file.length) { p.voir(); return fini(); } } } } if (!CALME.matches) p.voir(); requestAnimationFrame(pas); }; pas();
  }

  /* ---- Noter : deux touches depuis la caisse, une seule depuis la toile ---- */
  const bouton = () => `<button data-a="f" data-v="mi-noter" class="rond" aria-label="Noter ce que je ressens, maintenant">${OBJETS.miroir}</button>`;
  const godets = () => `<div class="mi-godets">${N.CLES.map(k => `<button data-a="mi-note" data-v="${k}"><span class="mi-gd">${g(k, 2)}</span>${N.EMOTIONS[k].nom}</button>`).join("")}</div>`;
  // appui long = intense : la couleur monte dans le godet pendant qu'on tient
  let tenu = 0; document.addEventListener("pointerdown", e => { const x = e.target.closest?.('[data-a="mi-note"]'); fort = false; clearTimeout(tenu); if (x) { x.classList.add("tenu"); tenu = setTimeout(() => { fort = true; x.classList.add("plein"); navigator.vibrate?.(8); }, 420); } });
  for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, () => { clearTimeout(tenu); document.querySelectorAll(".mi-godets .tenu").forEach(x => x.classList.remove("tenu", "plein")); });
  document.addEventListener("contextmenu", e => { if (e.target.closest?.(".mi-godets")) e.preventDefault(); });
  let fin = 0; function dit(t) { let d = $("mi-dit"); if (!d) { d = document.createElement("div"); d.id = "mi-dit"; d.setAttribute("role", "status"); document.body.append(d); } clearTimeout(fin); d.className = "la"; d.innerHTML = `${g(t.e, t.i)}<span><b>${N.EMOTIONS[t.e].nom}</b>${hm(t.m)}, ${N.FORCES[t.i]}</span>${t.i === 1 ? b("mi-plus", "Plus fort", "", t.id) : ""}${b("mi-annule", "Annuler", "", t.id)}`; fin = setTimeout(cacher, 6000); }
  const cacher = () => { const d = $("mi-dit"); if (d) d.className = ""; };

  /* ---- Toile du jour ---- */
  const auj = () => N.duJour(M, isoJour()), LT = () => Math.min(480, innerWidth) - 24, HT = () => Math.round(Math.max(LT() * .5, Math.min(LT() * .8, innerHeight - 484)));
  const surToile = (L, l, h, B, e = 1) => { const u = (l - 44 * e) / ((B[1] - B[0]) * 60); return t => ({ x: 22 * e + (t.m - B[0] * 60) * u, y: 26 * e + t.y * (h - 52 * e), e }); };
  function axe(B, l, L = []) { const u = (l - 44) / (B[1] - B[0]), pas = B[1] - B[0] > 10 ? 3 : 2, H = []; for (let h = B[0]; h <= B[1]; h += pas) H.push(`<span style="left:${22 + (h - B[0]) * u}px">${h}${NB}h</span>`); return `<div class="mi-axe">${L.map(t => `<i style="left:${22 + (t.m / 60 - B[0]) * u}px"></i>`).join("")}${H.join("")}</div>`; }
  function toile() { const L = auj(), B = N.bornes(L, app.heures()), l = LT(), h = HT();
    $("vue").innerHTML = tete() + `<div class="mi-feuille" id="mi-feuille" style="width:${l}px;height:${h}px">${L.length ? "" : '<p class="mi-vide">Le papier est encore blanc.</p>'}${L.length ? `<button class="mi-touche" data-a="mi-toucher" aria-label="Ouvrir la tache touchée"></button>` : ""}</div>${axe(B, l, L)}
      <section class="carte mi-bloc"><h2>Maintenant</h2><p class="t2">Touche une couleur. Tiens-la si c’est intense.</p>${godets()}</section>
      ${L.length ? `<section class="carte mi-bloc"><h2>${L.length > 1 ? "Les moments notés" : "Le moment noté"}</h2>${[...L].reverse().slice(0, tout ? 99 : 4).map(ligne).join("")}${L.length > 4 && !tout ? b("mi-tout", `Voir les ${L.length} moments`, "txt plein") : ""}</section>` : `<p class="petit">Chaque couleur se pose à son heure. Le reste du papier reste blanc : rien n’est inventé entre deux moments.</p>`}`;
    const pl0 = surToile(L, l, h, B), parId = [...L].sort((a, c) => a.id - c.id); peindre($("mi-feuille"), l, h, parId, pl0, `jour${isoJour()}${B}`); toile.place = pl0; }
  const ligne = t => b("f", `${g(t.e, t.i)}<span><b>${esc(N.nomme(t))}</b><small>${t.mot ? N.EMOTIONS[t.e].nom + ", " : ""}${N.FORCES[t.i]}</small></span><time>${hm(t.m)}</time>`, "mi-ligne", "mi-trace|" + t.id);

  /* ---- Atelier intérieur ---- */
  const recentes = () => { const L = auj(); return L.length ? [...L].reverse() : [...M.t].sort((a, c) => c.id - a.id).slice(0, 6); };
  function atelier() { $("vue").innerHTML = tete() + `<p class="mi-intro">Repars d’un moment noté, ou d’une feuille libre. Aucun besoin de savoir dessiner.</p><div class="mi-outilsl">${Object.entries(OUTILS).map(([k, o]) => b("f", `<img src="miroir/images/${k}.webp" alt="" width="112" height="112" loading="lazy"><span><b>${o.nom}</b>${o.quoi}<small>Environ ${o.duree.replace(" ", NB)}</small></span>`, "mi-outil", "mi-choisir|" + k)).join("")}</div><p class="petit">Une pratique pour soi, pas une thérapie. L’app n’interprète jamais un dessin.</p>`; }
  const choisirHtml = k => { const L = recentes(), o = OUTILS[k], ici = L[0]?.jour === isoJour(); if (k === "pont" && !ordre) return app.titre(o.nom) + `<h3 class="mi-q">Par où commencer ?</h3>${b("mi-ordre", "<b>L’eau d’abord</b><span>La tête tourne, tout est serré. Laisse courir la couleur, puis souligne à la plume ce qui apparaît.</span>", "opt", "eau")}${b("mi-ordre", "<b>La trame d’abord</b><span>Ça déborde. Construis des lignes droites, puis verse la couleur dans les cases : les traits la retiennent.</span>", "opt", "trame")}`;
    return app.titre(o.nom) + `<h3 class="mi-q">D’où pars-tu ?</h3>${b("mi-partir", '<i class="mi-g mi-blanc"></i><span><b>Une feuille libre</b><small>Sans moment précis</small></span>', "mi-ligne", `${k}|`)}${L.length ? `<p class="cap">${ici ? "Un moment d’aujourd’hui" : "Un moment récent"}</p>` : ""}${L.map(t => b("mi-partir", `${g(t.e, t.i)}<span><b>${esc(N.nomme(t))}</b><small>${ici ? "" : court(t.jour) + ", "}${N.FORCES[t.i]}</small></span><time>${hm(t.m)}</time>`, "mi-ligne", `${k}|${t.id}`)).join("")}`; };
  async function commencer(k, id) { const p = peinture(); app.fermer(); if (!p) return app.dire("Ce téléphone ne peut pas peindre ici."), app.dessiner(); contenu = ""; tour++; cacher();
    const o = await ouvrirAtelier({ P: p, outil: k, trace: id ? N.trouver(M, id) : null, ordre, ech: ECH() }); ordre = null;
    if (o) { try { await reserve.garder(o); oeuvres = null; vue = "galerie"; rangee = "oeuvres"; app.dire(""); } catch { app.dire("Le téléphone refuse de garder ce dessin : il manque peut-être de place."); } } rafraichir(); }

  /* ---- Galerie ---- */
  const url = (id, blob) => { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); return urls.get(id); };
  const datee = o => { const d = new Date(o.id); return `${jourDit(isoJour(d))}, ${hm(d.getHours() * 60 + d.getMinutes())}`; }, intitule = o => o.textes.titre || OUTILS[o.outil].nom;
  function galerie() { const h = tete() + `<div class="mi-seg large" role="group" aria-label="Galerie">${[["oeuvres", "Œuvres"], ["semaine", "Semaine"], ["mois", "Mois"]].map(([k, l]) => b("mi-rangee", l, "", k, `aria-pressed="${k === rangee}"`)).join("")}</div>`;
    if (rangee !== "oeuvres") return relecture(h);
    $("vue").innerHTML = h + '<div id="mi-oeuvres"></div>'; const montrer = () => { const z = $("mi-oeuvres"); if (!z) return; z.className = oeuvres.length ? "mi-mur" : ""; z.innerHTML = oeuvres.length ? oeuvres.map(o => `<button data-a="mi-oeuvre" data-v="${o.id}"><img src="${url(o.id, o.image)}" alt="${esc(OUTILS[o.outil].nom)}" style="aspect-ratio:${o.l}/${Math.min(o.h, o.l * 1.45)}"><b>${esc(intitule(o))}</b><small>${court(isoJour(new Date(o.id)))}</small></button>`).join("") : '<div class="mi-rien"><h2>Rien au mur pour l’instant</h2><p>Ce que tu choisis de garder dans l’Atelier arrive ici, sur ce téléphone seulement.</p></div>'; };
    if (oeuvres) montrer(); else reserve.toutes().then(L => { oeuvres = L; if (vue === "galerie" && rangee === "oeuvres") montrer(); }, () => { const z = $("mi-oeuvres"); if (z) z.innerHTML = '<p class="petit">Le téléphone ne donne pas accès aux dessins gardés.</p>'; }); }
  function relecture(h) { const Q = N.periode(rangee, recul), L = N.dedans(M, Q), l = LT(), sem = rangee === "semaine", R = M.r[Q.cle] || {}, B = N.bornes(L, app.heures()), nomP = sem ? `${court(Q.jours[0])} au ${court(Q.jours[6])}` : midi(Q.jours[0]).toLocaleDateString("fr-CA", { month: "long", year: "numeric" });
    const col = (midi(Q.jours[0]).getDay() + 6) % 7, rangs = sem ? 7 : Math.ceil((col + Q.jours.length) / 7), hr = sem ? 58 : Math.round(l / 7 * 1.02), H = rangs * hr, place = sem ? t => { const u = (l - 74) / ((B[1] - B[0]) * 60); return { x: 46 + (t.m - B[0] * 60) * u, y: Q.jours.indexOf(t.jour) * hr + hr * (.3 + t.y * .4), e: .58 }; } : t => { const i = Q.jours.indexOf(t.jour) + col, c = l / 7; return { x: (i % 7) * c + c * (.17 + .66 * borne((t.m / 60 - B[0]) / (B[1] - B[0]))), y: Math.floor(i / 7) * hr + hr * (.42 + .44 * t.y), e: L.filter(o => o.jour === t.jour).length > 5 ? .19 : .25 }; };
    const nu = N.nuancier(L), absentes = N.CLES.filter(k => !nu.some(x => x.e === k)), champ = (k, q) => `<label class="mi-champ">${q}<textarea data-mi="${k}" data-p="${Q.cle}" rows="2" maxlength="500">${esc(R[k] || "")}</textarea></label>`;
    $("vue").innerHTML = h + `<div class="mi-per">${b("mi-recul", "‹", "", recul + 1, 'aria-label="Période précédente"')}<h2>${nomP}</h2>${b("mi-recul", "›", "", recul - 1, `aria-label="Période suivante" ${recul ? "" : "disabled"}`)}</div>
      ${sem ? "" : `<div class="mi-jours" aria-hidden="true">${[..."LMMJVSD"].map(j => `<span>${j}</span>`).join("")}</div>`}<div class="mi-feuille" id="mi-feuille" style="width:${l}px;height:${H}px"><div class="mi-cases ${sem ? "sem" : ""}" style="--h:${hr}px">${Array.from({ length: rangs * (sem ? 1 : 7) }, (_, i) => { const j = Q.jours[sem ? i : i - col]; return `<span>${j ? sem ? midi(j).toLocaleDateString("fr-CA", { weekday: "short" }).replace(".", "") : midi(j).getDate() : ""}</span>`; }).join("")}</div></div>
      ${L.length ? `<section class="carte mi-bloc"><h2>D’abord, regarde sans lire</h2><p class="t2">Seulement le rythme des couleurs et les blancs. Puis, si tu veux :</p><ul class="mi-questions"><li>Quelles couleurs reviennent ? Lesquelles manquent ?</li><li>Un même moment de la journée appelle-t-il la même couleur ?</li><li>Y a-t-il un jour où tout change ? Que s’est-il passé autour ?</li></ul></section>
      <section class="carte mi-bloc"><h2>Le nuancier</h2><div class="mi-nuancier">${nu.map(x => `<i class="mi-n-${x.e}" style="flex:${x.part}"></i>`).join("")}</div><p class="mi-legende">${nu.map(x => `<span>${g(x.e)}<b>${N.EMOTIONS[x.e].nom}</b></span>`).join("")}</p>${absentes.length ? `<p class="t2">Jamais posées : ${absentes.map(k => N.EMOTIONS[k].nom.toLowerCase()).join(", ")}.</p>` : ""}</section>
      <section class="carte mi-bloc">${champ("note", "Ce que je remarque")}${sem ? "" : champ("pas", "Un seul ajustement pour la suite")}</section>` : `<p class="petit">${recul ? "Aucune trace dans cette période." : "Les couleurs notées apparaîtront ici, à leur jour et à leur heure."}</p>`}`;
    peindre($("mi-feuille"), l, H, L, place, Q.cle + B); }
  const borne = x => Math.max(0, Math.min(1, x));
  function montrerOeuvre() { const o = oeuvres?.find(o => o.id === voit); let d = $("mi-voir"); if (!o) { d?.remove(); return; } if (!d) { d = document.createElement("section"); d.id = "mi-voir"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); document.body.append(d); $("app").inert = true; }
    const t = o.textes, l = (q, x) => x ? `<p><span>${q}</span>${esc(x)}</p>` : "";
    d.innerHTML = `<header>${b("mi-fermer-oeuvre", "Fermer")}<span></span>${b("mi-partager", "Partager l’image", "", o.id)}</header><img src="${url(o.id, o.image)}" alt="${esc(OUTILS[o.outil].nom)}"><div class="mi-cartel"><h2>${esc(intitule(o))}</h2><p class="t2">${o.textes.titre ? OUTILS[o.outil].nom + ". " : ""}${datee(o)}</p>${o.trace ? `<p class="mi-legende"><span>${g(o.trace.e)}<b>${esc(N.nomme(o.trace))}</b>, noté à ${hm(o.trace.m)}</span></p>` : ""}${o.legende?.length ? `<p class="mi-legende">${legendeHtml(o.legende)}</p>` : ""}${o.loupe ? `<div class="mi-voix"><img src="${url(o.id + "l", o.loupe)}" alt="L’endroit choisi"><div>${l("Je suis", t.suis)}${l("Je suis là parce que", t.parce)}${l("J’ai besoin de", t.besoin)}</div></div>` : ""}${l("", t.note)}${l("Une chose simple", t.geste)}${b("mi-jeter", "Laisser partir ce dessin", "txt", o.id)}</div>`; }
  async function partager(blob, nom) { const f = new File([blob], nom, { type: "image/jpeg" }); if (navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } } const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

  /* ---- La page ---- */
  const tete = () => app.avis() + `<div class="mi-onglets" role="group" aria-label="Le Miroir">${[["toile", "Toile du jour"], ["atelier", "Atelier intérieur"], ["galerie", "Galerie"]].map(([k, l]) => b("mi-vue", l, "", k, `aria-pressed="${k === vue}"`)).join("")}</div>`;
  function ecran() { app.haut("Miroir", jourDit(isoJour())); ({ toile, atelier, galerie })[vue](); if (vue === "atelier") P?.toile.remove(); }
  document.addEventListener("input", e => { const { mi, p, mot } = e.target.dataset || {}; if (mi) { (M.r[p] ??= {})[mi] = e.target.value; garder(); } if (mot) { const t = N.trouver(M, mot); if (t) { t.mot = e.target.value.trim(); garder(); } } });
  const feuilles = {
    "mi-noter": () => app.titre("Comment c’est, maintenant ?") + `<p class="petit mi-serre">Touche une couleur. Tiens-la si c’est intense.</p>${godets()}<p class="petit">Seulement pour toi, sur ce téléphone.</p>`,
    "mi-trace": id => { const t = N.trouver(M, id); if (!t) return app.titre("Cette trace est effacée"); const E = N.EMOTIONS[t.e]; return app.titre(`${E.nom}, ${hm(t.m)}`) + `<h3 class="mi-q">Y a-t-il un mot plus juste ?</h3><div class="mi-mots">${E.mots.map(m => b("mi-mot", m, "", `${t.id}|${m}`, `aria-pressed="${t.mot === m}"`)).join("")}</div><label class="mi-champ">Ou le tien<input type="text" data-mot="${t.id}" maxlength="40" autocomplete="off" value="${esc(E.mots.includes(t.mot) ? "" : t.mot)}"></label>
      <div class="row"><div><h2>Intensité</h2></div><div class="mi-seg">${[1, 2].map(i => b("mi-force", i === 1 ? "Léger" : "Intense", "", `${t.id}|${i}`, `aria-pressed="${t.i === i}"`)).join("")}</div></div><div class="row"><div><h2>Heure</h2></div><div class="step">${b("mi-heure", "−", "", `${t.id}|-5`, 'aria-label="Cinq minutes plus tôt"')}<span class="mi-h">${hm(t.m)}</span>${b("mi-heure", "+", "", `${t.id}|5`, 'aria-label="Cinq minutes plus tard"')}</div></div>
      <div class="act">${b("mi-effacer", "Effacer", "txt", t.id)}${b("mi-explorer", "L’explorer dans l’Atelier", "go", t.id)}</div>`; },
    "mi-choisir": k => choisirHtml(k), "mi-outils": id => app.titre("Avec quel outil ?") + Object.entries(OUTILS).map(([k, o]) => b("mi-avec", `<b>${o.nom}</b><span>${o.quoi}</span>`, "opt", `${k}|${id}`)).join("")
  };
  const actions = {
    "mi-vue": v => { vue = v; tout = false; rafraichir(); $("vue").scrollTop = 0; }, "mi-tout": () => { tout = true; rafraichir(); },
    "mi-note": e => { const t = N.noter(M, e, fort ? 2 : 1); fort = false; garder(); app.fermer(); dit(t); rafraichir(); }, "mi-plus": id => { const t = N.trouver(M, id); if (t) { t.i = 2; garder(); dit(t); rafraichir(); } }, "mi-annule": id => { N.enlever(M, id); garder(); cacher(); rafraichir(); },
    "mi-mot": v => { const [id, m] = v.split("|"), t = N.trouver(M, id); t.mot = t.mot === m ? "" : m; garder(); rafraichir(); app.dessinerFeuille(); }, "mi-force": v => { const [id, i] = v.split("|"); N.trouver(M, id).i = +i; garder(); rafraichir(); app.dessinerFeuille(); }, "mi-heure": v => { const [id, d] = v.split("|"); N.decaler(M, id, +d); garder(); rafraichir(); app.dessinerFeuille(); },
    "mi-effacer": id => { N.enlever(M, id); garder(); app.fermer(); cacher(); rafraichir(); }, "mi-explorer": id => app.ouvrir("mi-outils", id), "mi-avec": v => { const [k, id] = v.split("|"); if (k === "pont") { ordre = null; outil = id; return app.ouvrir("mi-choisir", k); } commencer(k, id); },
    "mi-ordre": o => { ordre = o; if (outil) { const id = outil; outil = null; return commencer("pont", id); } app.dessinerFeuille(); }, "mi-partir": v => { const [k, id] = v.split("|"); commencer(k, id); },
    "mi-rangee": k => { rangee = k; recul = 0; rafraichir(); }, "mi-recul": n => { recul = Math.max(0, +n); rafraichir(); }, "mi-oeuvre": id => { voit = +id; montrerOeuvre(); }, "mi-fermer-oeuvre": () => { voit = null; $("mi-voir")?.remove(); $("app").inert = false; },
    "mi-partager": id => { const o = oeuvres.find(o => o.id === +id); partager(o.image, `${OUTILS[o.outil].nom} ${isoJour(new Date(o.id))}.jpg`); }, "mi-jeter": async id => { const x = $("mi-voir").querySelector('[data-a="mi-jeter"]'); if (!x.dataset.sur) { x.dataset.sur = 1; x.textContent = "Toucher encore : il ne reviendra pas"; return; } await reserve.enlever(+id); oeuvres = oeuvres.filter(o => o.id !== +id); for (const k of [+id, id + "l"]) { if (urls.has(k)) URL.revokeObjectURL(urls.get(k)); urls.delete(k); } actions["mi-fermer-oeuvre"](); rafraichir(); }
  };
  // toucher une tache : la plus proche du doigt
  document.addEventListener("click", e => { const x = e.target.closest?.('[data-a="mi-toucher"]'); if (!x || !toile.place) return; const r = x.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, L = auj().map(t => { const p = toile.place(t); return [Math.hypot(p.x - px, p.y - py), t]; }).sort((a, c) => a[0] - c[0]); if (L.length && (L[0][0] < 46 || !e.clientX)) app.ouvrir("mi-trace", L[0][1].id); });
  return { ecran, quitter, bouton, feuilles, actions };
}
