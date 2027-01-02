/* PAGE « VÉRIFIER » : photo ou PDF d'une preuve de paiement -> ce qui n'est pas juste.
   La pile vit en mémoire seulement : elle disparaît quand l'app se ferme. Aucun prix à l'écran. */
import { petiteEnfance, AGES, MUSEES, TYPES, deviner } from "../noyau/regles.mjs";
import { NB, pl, esc, hm, b } from "../noyau/mots.mjs";
import * as V from "../noyau/verifier.mjs";

const AGE = AGES.map(a => a[0]), MOT = { faute: "Faute", verif: "À vérifier", oubli: "Oubli", info: "Bon à savoir" }, ICI = { relire: "à relire", faute: "faute", verif: "à vérifier", oubli: "oubli", juste: "juste" };
const court = iso => iso ? new Date(iso + "T12:00").toLocaleDateString("fr-CA", { day: "numeric", month: "long" }) : "date non lue";

/* app : ce que la page emprunte à l'app { S, dessiner, dessinerFeuille, ouvrir, fermer, haut, titre, avis, dire, lecteur, avantLecture, jour, icones, page } */
export function creerVerif(app) {
  let pile = [], file = [], no = 0, ouvert = null, L = V.charger(localStorage); const $ = i => document.getElementById(i);
  for (const [id, plus] of [["v-cam", { accept: "image/*", capture: "environment" }], ["v-photos", { accept: "image/*", multiple: "" }], ["v-pdf", { accept: "application/pdf,.pdf", multiple: "" }]]) {
    const i = document.createElement("input"); i.type = "file"; i.id = id; i.hidden = true; for (const k in plus) i.setAttribute(k, plus[k]); document.body.append(i);
    i.addEventListener("change", () => { const l = [...i.files]; if (l.length) lire(l); });
  }
  const doc = () => pile.find(d => d.id === ouvert), rafraichir = () => { if (app.page() === "verif") app.dessiner(); };

  /* Ce que l'app sait déjà de cette réservation : catégorie, musées prévus avant, calcul fait à la caisse */
  function connu(d) {
    const S = app.S(), g = d.no && [...S.groupes, ...S.x].find(g => g.no === d.no); if (!g) return null;
    const jour = !d.date || d.date === S.jour, calc = {}, avant = {}; let type = null, dou = "";
    for (const m of MUSEES) { const r = S.g[`${m}|${g.id}`]; if (!r) continue; if (r.type && !type) { type = r.type; dou = "comme dans la calculatrice"; } if (jour) { calc[m] = r; const a = MUSEES.filter(x => r.vis?.[x] === "avant"); if (a.length) avant[m] = a; } }
    if (jour) for (const v of g.visites || []) if (v.site && v.m !== null) { const a = g.visites.filter(x => x.site && x.site !== v.site && x.m !== null && x.m < v.m).map(x => x.site); if (a.length) avant[v.site] = [...new Set([...(avant[v.site] || []), ...a])]; }
    if (!type) { const x = deviner(g.nom); if (x.sur) { type = x.type; dou = "d’après le nom du groupe"; } }
    return { type, dou, calc, avant, nom: g.nom, petite: petiteEnfance(g.nom), repas: jour && (g.suite || []).some(x => x.repas) };
  }
  const voir = d => V.verifier(d, connu(d));

  /* ---- Lire ---- */
  /* Même réservation : une autre page, la preuve d'un autre musée, ou la même feuille reprise. Une copie exacte est ignorée.
     Au moins la moitié des mêmes billets (musée, sorte, heure) : l'app ne devine pas, elle pose la question (d.attente).
     recentes : les pages du même PDF ne sont jamais des reprises l'une de l'autre. */
  function ajouter(p, cible, recentes) {
    const cle = l => `${l.musee}|${l.k}|${l.xtra}|${l.m}`, f = { id: ++no, ...V.feuille(p), cles: p.lignes.map(cle), sig: JSON.stringify(p.lignes.map(l => [cle(l), l.q, l.total])) };
    p.lignes.forEach(l => { l.id = ++no; l.f = f.id; }); recentes.add(f.id);
    const ici = cible && pile.includes(cible) && !(p.no && cible.no && p.no !== cible.no) ? cible : null, d = ici || p.no && pile.find(x => x.no === p.no);
    if (cible && !ici && p.no) app.dire(`Cette page porte un autre numéro (${p.no}) : elle est rangée à part, dans la pile.`);
    if (!d) { const n = { id: ++no, no: p.no, date: p.date, piste: p.piste, lignes: p.lignes, feuilles: [f], attente: [], type: null }; pile.push(n); return n; }
    if ([...d.feuilles, ...d.attente.map(x => x.f)].some(x => x.sig === f.sig)) { app.dire("Cette page est déjà lue : rien n’a changé."); return d; }
    d.fini = false; const pareil = x => f.cles.filter(c => x.cles.includes(c)).length, exact = x => d.lignes.filter(l => l.f === x.id && p.lignes.some(n => cle(n) === cle(l) && n.q === l.q)).reduce((t, l) => t + (l.q || 0), 0); // en personnes : 12 adultes comptent plus qu'un guide
    const sosie = d.feuilles.filter(x => !recentes.has(x.id) && pareil(x) * 2 >= Math.min(x.cles.length, f.cles.length)).sort((x, y) => exact(y) - exact(x) || pareil(y) - pareil(x))[0]; // la plus proche
    if (sosie) d.attente.push({ f, lignes: p.lignes, sosie: sosie.id, date: p.date }); else joindre(d, f, p.lignes, p);
    return d;
  }
  function joindre(d, f, lignes, p) { d.feuilles.push(f); d.lignes.push(...lignes); d.complet = false; d.no ||= p?.no || ""; d.date ||= p?.date ?? null; }
  /* « meme » : la nouvelle lecture remplace l'ancienne, y compris les billets ajoutés à la main qu'elle contient maintenant */
  function repondre(d, quoi) {
    const { f, lignes, sosie } = d.attente.shift(); if (quoi === "ancienne") return;
    if (quoi === "meme") { d.feuilles = d.feuilles.filter(x => x.id !== sosie); d.lignes = d.lignes.filter(l => l.f ? l.f !== sosie : !lignes.some(n => n.musee === l.musee && n.k === l.k)); d.attente.forEach(x => { if (x.sosie === sosie) x.sosie = f.id; }); }
    joindre(d, f, lignes);
  }
  async function lire(fichiers) {
    const cible = doc(); app.avantLecture(); app.dire(""); const seul = fichiers.length === 1 && !file.length;
    const F = fichiers.map(f => ({ no: ++no, f, nom: f.name })); file = [...file.filter(x => !x.rate), ...F]; if (!cible) ouvert = null; app.dessiner();
    for (const x of F) {
      try { const P = await app.lecteur.lirePreuves(x.f); let d; const recentes = new Set(); for (const p of P) d = ajouter(p, cible, recentes); if (file.includes(x) && seul && P.length === 1 && !ouvert) ouvert = d.id; file = file.filter(y => y !== x); }
      catch (e) { x.f = null; if (e.code === "abandon") x.rate = "Lecture arrêtée. Reprends la photo."; else x.rate = e.message; }
      rafraichir();
    }
    if (!file.some(x => !x.rate)) app.lecteur.ranger();
  }

  /* ---- Écrans ---- */
  const etatFile = () => file.map(x => `<div class="pg"><div>${x.rate ? `<b class="koi">Pas lue</b><span class="t2">${esc(x.rate)}</span>` : `<b><i class="att"></i>Lecture en cours</b><span class="t2">Quelques secondes, sur ton téléphone</span>`}</div>${x.rate ? b("v-oublier", "Retirer", "txt", x.no) : ""}</div>`).join("");
  function ecran() {
    const d = doc(); if (d) return ecranDoc(d); ouvert = null;
    const n = pile.length; app.haut("Vérifier", n ? pl(n, "preuve") + (n > 1 ? " lues" : " lue") : "Preuves de paiement");
    const tri = pile.map(d => { const r = voir(d); return { d, r, v: V.verdict(r) }; }), rang = ["relire", "faute", "verif", "oubli", "juste"]; tri.sort((p, q) => rang.indexOf(p.v) - rang.indexOf(q.v));
    const mal = tri.filter(x => !["juste", "oubli"].includes(x.v)).length;
    $("vue").innerHTML = app.avis() + etatFile()
      + (n ? `<h2 class="ask">${mal ? `${mal} à regarder, ${n - mal} sans faute trouvée` : "Aucune faute trouvée"}</h2><section class="carte">` + tri.map(({ d, r, v }) => b("v-ouvrir", `<span><b>${d.no ? "nº " + esc(d.no) : "Sans numéro"}${d.fini ? " ✓" : ""}</b><span>${esc(r.points.filter(p => p.n !== "info").map(p => p.titre)[0] || [...new Set(r.visites.map(x => x.musee))].join(", "))}</span></span><i class="ver ${v}">${ICI[v]}</i>`, "vdoc", d.id)).join("") + "</section>" : "")
      + `<div class="deb">${n ? "" : `<h2>Trouver ce qui cloche</h2><p>Prends en photo la preuve de paiement. L’app refait le calcul à l’envers : gratuités, XTRA, catégorie, tarif.</p>`}
${b("fichier", `${app.icones.CAM}<span><b>${n ? "Photographier la suivante" : "Prendre la preuve en photo"}</b><span>Toute la feuille, bien à plat</span></span>`, "gros", "v-cam")}
${b("fichier", `${app.icones.PDFI}<span><b>Importer un PDF</b><span>Une ou plusieurs preuves</span></span>`, "gros", "v-pdf")}
${b("fichier", "Choisir des photos déjà prises", "txt", "v-photos")}</div>
<div class="duo">${b("v-main", "Entrer à la main", "txt")}${n ? b("f", "Vider la pile", "txt", "v-vider") : ""}</div>${L.length ? b("f", "Les fautes qui reviennent", "sec plein", "v-stats") : ""}
<p class="petit">Tout se lit sur ton téléphone. La photo n’est pas gardée, ni le nom ou les coordonnées du client.</p>`;
    $("bas").innerHTML = "";
  }
  function question(d) {
    const { lignes, sosie } = d.attente[0], dit = L => `${pl(L.length, "ligne")} : ${L.map(l => `${V.SORTES.find(s => s[0] === l.k)?.[1] || "Billet"} ${l.q ?? "?"}`).join(", ")}`;
    return `<div class="note"><b>Ces deux feuilles se ressemblent</b><p>Déjà lue, ${dit(d.lignes.filter(l => l.f === sosie))}.</p><p>Nouvelle, ${dit(lignes)}.</p><div class="bt un">${b("v-sosie", "Même feuille : garder la nouvelle", "", "meme")}${b("v-sosie", "Même feuille : garder l’ancienne", "", "ancienne")}${b("v-sosie", "Deux feuilles différentes : garder les deux", "", "deux")}</div></div>`;
  }
  // les possibles d'abord, quand les billets donnent un indice
  const types = r => `<section class="carte">${Object.entries(TYPES).sort(([x], [y]) => (r.cat.cles.includes(y)) - (r.cat.cles.includes(x))).map(([k, t]) => b("v-type", `<b>${t.nom}</b><span>1 gratuité par ${t.ratio} personnes, dès ${t.seuil} payants</span>`, "opt c-" + k, k, k === r.cat.type ? 'aria-current="true"' : "")).join("")}</section>`;
  function ecranDoc(d) {
    const r = voir(d), v = V.verdict(r), c = connu(d), G = n => r.points.filter(p => p.n === n), carte = p => { const doute = r.lecture.length && p.n === "faute"; return `<div class="pt ${doute ? "verif" : p.n}"><span>${doute ? "Peut-être une faute" : MOT[p.n]}</span><b>${esc(p.titre)}</b><p>${esc(p.texte)}</p></div>`; };
    app.haut(d.no ? `nº ${esc(d.no)}` : "Preuve sans numéro", `${c?.nom ? esc(c.nom) + " · " : ""}Visite : ${court(d.date)}`, "", b("v-pile", app.retour, "rond", "", 'aria-label="Preuves"'));
    if (d.attente.length) { $("vue").innerHTML = app.avis() + etatFile() + `<h2 class="ask" role="status">Avant de continuer</h2>` + question(d); $("bas").innerHTML = ""; $("vue").scrollTop = 0; scrollTo(0, 0); return; }
    const M = [...new Set(d.lignes.map(l => l.musee))];
    // d'abord qui est ce groupe, ensuite seulement si les nombres vont avec : l'ordre demandé par Saheb
    const qui = !d.lignes.length ? "" : r.cat.type ? `<div class="ctx un">${b("f", `<span>Catégorie du groupe, <u>changer</u></span><b>${r.cat.type ? TYPES[r.cat.type].nom : "À choisir"}</b><span>${esc(r.cat.dou)}</span>`, "", "v-type")}</div>`
      : `<h2 class="ask">D’abord, quelle catégorie de groupe${NB}?</h2><p class="why">${esc(r.cat.dou).replace(/^./, x => x.toUpperCase())}</p>${types(r)}`;
    $("vue").innerHTML = app.avis() + etatFile() + qui + `<h2 class="ask" role="status">${d.lignes.length ? (v === "verif" && r.points.every(p => p.code === "cat" || p.n === "info") ? "Pour l’instant, aucune faute trouvée" : V.titreVerdict(r, v)) : "Ajoute les billets de la preuve"}</h2>`
      + (r.lecture.length ? `<div class="note"><b>Avant de conclure :</b><ul>${r.lecture.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${r.complet ? "" : `<div class="bt un">${b("v-complet", "J’ai comparé : tout y est")}</div>`}</div>` : "")
      + (r.lecture.length && r.points.length ? '<p class="petit">Selon ce qui est lu pour l’instant :</p>' : "")
      + ["faute", "verif", "oubli"].flatMap(G).filter(p => p.code !== "cat").map(carte).join("")
      + `<h2 class="cat"><span>Lu sur le papier</span><span>${d.feuilles.length > 1 ? pl(d.feuilles.length, "page") : ""}</span></h2>`
      + (M.length ? `<section class="carte">${M.map(m => { const X = d.lignes.filter(l => l.musee === m), h = [...new Set(X.map(l => l.m).filter(x => x !== null))].sort((p, q) => p - q); return `<p class="vm"><b>${m || (X.every(l => l.k === "serv") ? "Services" : "Musée à préciser")}</b>${h.length ? " · " + h.map(hm).join(", ") : ""}</p>` + X.map(l => { const f = V.doutesLigne(l); return b("f", `<span class="q">${l.q ?? "?"}</span><span><b>${V.SORTES.find(s => s[0] === l.k)?.[1] || "Billet pas reconnu"}</b>${[l.xtra ? "XTRA" : "", AGE.includes(l.k) ? { TP: "TP", TG: "TG", camp: "Camp", "": "ni TP, ni TG" }[l.tarif] : ""].filter(Boolean).join(" · ")}${f.length ? ` <span class="koi">${f.join(", ")}${f[0] === "à compléter" ? "" : " à vérifier"}</span>` : ""}</span><i aria-hidden="true">›</i>`, "l vl", `v-ligne|${l.id}`); }).join(""); }).join("")}</section>` : "")
      + `<div class="duo">${b("v-ajout", "Ajouter un billet", "txt")}${b("fichier", "Ajouter une page", "txt", "v-cam")}</div>`
      + (G("info").length ? `<h2 class="cat"><span>${MOT.info}</span><span></span></h2>${G("info").map(carte).join("")}` : "")
      + b("v-retirer", "Retirer cette preuve de la pile", "txt plein");
    $("bas").innerHTML = `<div class="pied">${b("v-suivante", r.lecture.length ? "Laisser de côté, preuve suivante" : "C’est vérifié, preuve suivante", "go", "", d.lignes.length && !file.some(x => !x.rate) ? "" : "disabled")}</div>`;
  }

  /* ---- Feuilles ---- */
  const ligne = id => doc()?.lignes.find(l => l.id === +id);
  const feuilles = {
    "v-type": () => { const d = doc(), r = voir(d); return app.titre("Catégorie du groupe") + `<p class="why">Elle change le nombre de gratuités et le tarif attendus.</p>` + types(r); },
    "v-ligne": id => { const l = ligne(id); if (!l) return app.titre("Billet retiré"); const age = AGE.includes(l.k);
      return app.titre("Corriger ce billet") + `<div class="vf"><label>Quantité<input type="text" inputmode="numeric" maxlength="3" autocomplete="off" data-vq="${l.id}" value="${l.q ?? ""}" placeholder="?"></label>
<label>Musée<select data-vs="musee|${l.id}"><option value="">Choisir</option>${MUSEES.map(m => `<option ${m === l.musee ? "selected" : ""}>${m}</option>`).join("")}</select></label>
<label class="l2">Sorte de billet<select data-vs="k|${l.id}"><option value="">Choisir</option>${V.SORTES.map(([k, n]) => `<option value="${k}" ${k === l.k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
${age ? `<label class="l2">Tarif<select data-vs="tarif|${l.id}">${V.TARIFS.map(([k, n]) => `<option value="${k}" ${k === l.tarif ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
<label class="l2">Heure de la visite<input type="time" data-vm="${l.id}" value="${l.m === null ? "" : `${String(Math.floor(l.m / 60)).padStart(2, "0")}:${String(l.m % 60).padStart(2, "0")}`}"></label></div>
<div class="row"><div><h2>Billet XTRA</h2><p>le mot XTRA est écrit devant</p></div><button class="sw" data-a="v-xtra" data-v="${l.id}" role="switch" aria-checked="${!!l.xtra}" aria-label="Billet XTRA"></button></div>${l.k === "bb" ? `<div class="row"><div><h2>Frais de service payés</h2><p>dîner en salle ou spectacle</p></div><button class="sw" data-a="v-frais" data-v="${l.id}" role="switch" aria-checked="${!!(l.frais || l.prix > 0)}" aria-label="Frais de service payés"></button></div>` : ""}
<div class="act">${b("v-enlever", "Retirer", "sec", l.id)}${b("v-juste", "C’est comme sur le papier", "go", l.id)}</div>`; },
    "v-stats": () => { const mois = app.jour().slice(0, 7), c = V.compteur(L, mois), nom = new Date(mois + "-15T12:00").toLocaleDateString("fr-CA", { month: "long", year: "numeric" });
      return app.titre("Les fautes qui reviennent") + `<p class="lieu">${nom} : ${pl(c.total, "preuve")}, ${c.justes} sans faute ni doute</p>` + (c.l.map(([k, n]) => `<div class="bl"><b>${n.faute + n.verif + n.oubli}</b><div><h3>${V.CODES[k] || k}</h3><p>${[n.faute ? pl(n.faute, "faute") : "", n.verif ? `${n.verif} à vérifier` : "", n.oubli ? pl(n.oubli, "oubli") : ""].filter(Boolean).join(", ")}</p></div></div>`).join("") || '<p class="petit">Rien ce mois-ci.</p>')
        + `<p class="why" style="padding-top:12px">On compte les sortes de fautes, jamais les personnes. Une faute qui revient montre une procédure à clarifier.</p>${b("v-oubli", "Effacer ce compte", "txt plein")}`; },
    "v-vider": () => app.titre("Vider la pile ?") + `<p class="petit">Les ${pl(pile.length, "preuve")} de la pile seront retirées de l’écran. Le compte des fautes ne change pas.</p><div class="act">${b("fermer", "Garder", "sec")}${b("v-vider", "Vider", "go")}</div>`
  };

  /* ---- Gestes ---- */
  const neuve = d => { const p = d.lignes.at(-1), tarif = d.lignes.findLast(l => AGE.includes(l.k))?.tarif ?? ""; const l = { id: ++no, musee: p?.musee ?? app.S().musee, k: null, xtra: p?.xtra || false, tarif, date: p?.date ?? null, m: p?.m ?? null, q: null, prix: null, total: null, flou: false, vu: true }; d.lignes.push(l); return l; };
  const propre = d => { d.lignes = d.lignes.filter(l => l.k || l.q !== null); }, touche = l => { l.vu = true; app.dessinerFeuille(); };
  const actions = {
    "v-ouvrir": id => { ouvert = +id; app.dire(""); app.dessiner(); }, "v-pile": () => { const d = doc(); propre(d); if (!d.lignes.length) pile = pile.filter(x => x !== d); ouvert = null; app.dire(""); app.dessiner(); },
    "v-oublier": n => { file = file.filter(x => x.no !== +n); app.dessiner(); },
    "v-retirer": () => { pile = pile.filter(x => x.id !== ouvert); ouvert = null; app.dire(""); app.dessiner(); }, "v-vider": () => { pile = []; file = file.filter(x => !x.rate); app.fermer(); app.dessiner(); },
    "v-suivante": () => { const d = doc(); propre(d); const r = voir(d); app.dire(""); if (!r.lecture.length) { L = V.noter(L, d, r, app.jour()); if (!V.garder(localStorage, L)) app.dire("Le téléphone refuse d’enregistrer le compte des fautes."); } /* une lecture douteuse ne compte pas */ d.fini = true; ouvert = pile.find(x => !x.fini)?.id ?? null; app.dessiner(); },
    "v-main": () => { const d = { id: ++no, no: "", date: null, piste: null, lignes: [], feuilles: [], attente: [], type: null }; app.dire(""); pile.push(d); ouvert = d.id; actions["v-ajout"](); },
    "v-ajout": () => { const l = neuve(doc()); app.dessiner(); app.ouvrir("v-ligne", l.id); },
    "v-sosie": k => { repondre(doc(), k); app.dire(""); app.dessiner(); },
    "v-complet": () => { doc().complet = true; app.dessiner(); },
    "v-type": k => { doc().type = k; app.fermer(); app.dessiner(); },
    "v-xtra": id => { const l = ligne(id); l.xtra = !l.xtra; touche(l); }, "v-frais": id => { const l = ligne(id); l.frais = !(l.frais || l.prix > 0); if (!l.frais) l.prix = 0; touche(l); },
    "v-enlever": id => { const d = doc(); d.lignes = d.lignes.filter(l => l.id !== +id); app.fermer(); app.dessiner(); },
    "v-juste": id => { ligne(id).vu = true; app.fermer(); app.dessiner(); },
    "v-oubli": () => { L = []; V.garder(localStorage, L); app.fermer(); app.dessiner(); }
  };
  document.addEventListener("input", e => { const { vq, vm } = e.target.dataset; if (vq) { const l = ligne(vq); e.target.value = e.target.value.replace(/\D/g, ""); l.q = e.target.value === "" ? null : +e.target.value; l.vu = true; } if (vm) { const m = /^(\d\d):(\d\d)/.exec(e.target.value), l = ligne(vm); l.m = m ? +m[1] * 60 + +m[2] : null; l.vu = true; } });
  document.addEventListener("change", e => { const s = e.target.dataset.vs; if (!s) return; const [k, id] = s.split("|"), l = ligne(id); l[k] = e.target.value || (k === "tarif" ? "" : null); touche(l); });
  $("feuille").addEventListener("close", () => { setTimeout(() => { if (doc() && !$("feuille").open) { propre(doc()); rafraichir(); } }); }); // fermée d'un geste : l'écran suit la correction
  return { ecran, feuilles, actions, cle: () => ouvert };
}
