/* RISONATORE : l'écran. Les règles sont dans noyau/, la lecture du Master dans lecture/. Rien ne quitte l'appareil. */
import { MUSEES, RETARD, AGES, PAR_AGE, TYPES, calculer, petiteEnfance } from "./noyau/regles.mjs";
import { comprendre } from "./noyau/dictee.mjs";
import * as J from "./noyau/journee.mjs";
import { chercher } from "./noyau/recherche.mjs";
import * as H from "./noyau/historique.mjs";
import * as B from "./noyau/bilan.mjs";
import { NB, pl, esc, hm, b } from "./noyau/mots.mjs";
import { horaire } from "./noyau/bassin.mjs";
import { etatBassin, panneau, poser, marges, MINUTE, EXPLIQUE } from "./bassin/vue.mjs";
import { OBJETS, SIGNES } from "./icones.mjs";
import * as reserveBassin from "./bassin/reserve.mjs";
import { assembler } from "./lecture/lire-master.mjs";
import * as lecteur from "./lecture/lecteur.mjs";
import { creerVerif } from "./verif/ecran.mjs";
import { creerMiroir } from "./miroir/ecran.mjs";

const $ = i => document.getElementById(i);
const retardDit = n => (n < 60 ? `${n} min` : hm(n)) + " de retard";
const duree = n => n < 60 ? `${n} s` : `${Math.floor(n / 60)} min${n % 60 ? ` ${String(n % 60).padStart(2, "0")} s` : ""}`;
const jourDit = iso => new Date(iso + "T12:00").toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
const maintenant = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nu = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const { S: depart, abimee } = J.charger(localStorage);
let S = depart, filtre = "at", cherche = "", pave = null, premier = true, coches = {}, ecart = false, retour = null, ouverte = null, feuille = null, dit = "", choisis = {}, zero = null, derniere = null, gardee = false;
let avis = abimee ? "La journée enregistrée était illisible : l’app repart à neuf." : "", file = [], pdfEtat = null, hors = null, nouvelleVersion = null, echec = false; // échec d'un import pendant qu'on est à la calculatrice
const lu = H.charger(localStorage); let histo = lu.H, triH = "n"; if (lu.abimee) avis += " L’historique des groupes était illisible : il repart à neuf.";
const luB = B.charger(localStorage); let bilans = luB.L, durees = false; if (luB.abimee) avis += " Des bilans gardés étaient illisibles : ils ont été laissés de côté.";
// Les groupes de tous les musées : l'historique ne dépend pas du musée affiché
const partout = () => Object.keys(S.g).map(cle => { const i = cle.indexOf("|"), mu = cle.slice(0, i), id = cle.slice(i + 1), g = S.groupes.find(x => x.id === id) || S.x.find(x => x.id === id); return g ? { cle, nom: g.nom, m: g.visites ? J.visite(g, mu)?.m ?? null : null } : { cle, nom: "", m: null }; });
const garder = (tout = false) => { if ((H.noter(histo, S, partout(), J.isoJour()) || tout) && !H.garder(localStorage, histo)) avis = "Le téléphone refuse d’enregistrer l’historique des groupes."; if (!J.garder(localStorage, S)) avis = "Le téléphone refuse d’enregistrer : la journée sera perdue si tu fermes l’app."; };

// Avant de remplacer ou de vider une journée : son bilan est gardé. Si le téléphone refuse, on ne vide rien.
function mettreDeCote(tout = S) { const L = B.archiver(bilans, tout); if (L[0] === bilans[0]) return true; if (!B.garder(localStorage, L)) { avis = "Le téléphone refuse de garder le bilan : rien n’a été effacé. Enregistre d’abord le PDF du bilan du jour."; return false; } bilans = L; return true; }
const lieuJour = x => `${x.musee}, ${jourDit(x.jour)} ${x.jour.slice(0, 4)}`;

/* ---- Jour ou nuit : comme le téléphone, ou le contraire si on touche le bouton du Bassin ---- */
const SOMBRE = matchMedia("(prefers-color-scheme:dark)"); let lumiere = null; try { lumiere = localStorage.getItem("risonatore-lumiere"); } catch { /* comme le téléphone */ }
const nuit = () => lumiere ? lumiere === "nuit" : SOMBRE.matches;
function eclairer() { document.documentElement.style.colorScheme = lumiere ? (nuit() ? "dark" : "light") : ""; moteur?.then(m => m?.nuit(nuit())); }
SOMBRE.addEventListener("change", () => { eclairer(); if (page() === "bassin") ecranBassin(); });

/* ---- Petites lectures de l'état ---- */
const aujourdhui = () => S.jour === J.isoJour(), passee = () => S.jour < J.isoJour(), autreMaster = () => S.jm && S.jm !== S.jour, heure = () => aujourdhui() && !autreMaster() ? maintenant() : null; // sans le bon jour, l'heure du Master ne se compare pas : jamais de retard
const groupe = () => J.tous(S).find(g => g.id === S.cur), F = g => J.fiche(S, g), cur = () => F(groupe());
const page = () => S.onglet || (S.groupes.length || S.x.length ? "calc" : "master"), lecture = () => S.imp && ["pages", "relire"].includes(S.ph);
const etat = g => J.etat(g, F(g), heure()), famille = g => J.FAMILLE[etat(g)];
const nom = g => g.nom || "Groupe sans nom", autres = () => MUSEES.filter(m => m !== S.musee);
const avant = r => autres().filter(m => r.vis[m] === "avant");
// Même réservation, séparée entre des musées : la gratuité va au premier musée commencé, et n'est pas redonnée dans les suivants
const freres = r => { const cle = Object.keys(S.g).find(k => S.g[k] === r), id = cle?.slice(cle.indexOf("|") + 1); return cle ? MUSEES.map(m => S.g[`${m}|${id}`]).filter(x => x?.divise && x.type && !x.abs && (x === r || J.total(x))) : [r]; };
const debut = r => r.tm?.s ?? r.done?.s ?? Infinity;
const calc = r => { if (!r.divise) return calculer(r); const L = freres(r).sort((a, b) => debut(a) - debut(b)); let deja = 0; for (const x of L) { const c = calculer({ ...x, deja }); if (x === r) return c; deja += c.gratuits; } return calculer(r); };
const vide = g => g.extra && !F(g).type && !g.nom && !g.no;
const SCO = [...PAR_AGE, ["prof", "Professeurs"]];
// une seule façon de compter, voulue par Saheb : les payants en haut, tous les autres en bas (les moins de 5 ans aussi, sauf s'ils ont des frais de service)
const PAYANTS = ["ai", "ad", "et", "en"], zone = (t, x) => `<div class="zone"><h2>${t}</h2><p>${x}</p></div>`;
// la première case du pavé : les élèves pour une école, sinon la première de la liste
const lignes = r => r.type === "sc" ? SCO : PAR_AGE, premiere = r => r.type === "sc" ? "en" : lignes(r)[0][0], boite = (r, k) => k in r.n ? r.n : r;
const entier = r => J.total(r) + (TYPES[r.type]?.hote ? r.hote : 0) + r.ch + (r.type === "bp" ? 0 : r.acc || 0); // tous ceux qui sont là, non payants compris
const assemblage = () => { const r = assembler(S.imp.pages.map(p => p.page)); return { ...r, groupes: J.groupesDuMaster(r, S.imp.corr) }; };

/* ---- Morceaux d'écran ---- */
const PDFI = '<svg viewBox="0 0 52 60" aria-hidden="true"><path d="M6 4h28l12 12v40H6z" fill="#fff" stroke="#0d4550" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 4v12h12" fill="#a9d0d1" stroke="#0d4550" stroke-width="2.5" stroke-linejoin="round"/><path d="M13 25h26M13 32h26M13 39h17" stroke="#0d4550" stroke-width="2.5"/><path d="M13 45h15v5H13z" fill="#ff7a45"/></svg>';
const CAM = '<svg viewBox="0 0 52 60" aria-hidden="true"><path d="M4 18h12l4-7h12l4 7h12v32H4z" fill="#0d4550" stroke="#a9d0d1" stroke-width="2" stroke-linejoin="round"/><circle cx="26" cy="33" r="11" fill="#fff"/><circle cx="26" cy="33" r="7" fill="#ff7a45"/></svg>';
const MICRO = '<svg viewBox="0 0 16 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="1" width="6" height="12" rx="3" fill="currentColor"/><path d="M1.500 10a6.500 6.500 0 0 0 13 0M8 17v4"/></svg>';
const pas = (k, v, titre, touche) => `<div class="step">${b("moins", "−", "", k, `aria-label="Un de moins, ${titre}"`)}<button class="n ${pave === k ? "on" : ""} ${v ? "" : "zero"}" ${touche ? `data-a="pave" data-v="${k}"` : 'tabindex="-1"'} aria-label="${titre} : ${v}${touche ? ", taper le nombre" : ""}">${v}</button>${b("plus", "+", "", k, `aria-label="Un de plus, ${titre}"`)}</div>`;
const typesHtml = r => { const pistes = r.pistes || [], cles = [...pistes, ...Object.keys(TYPES).filter(k => !pistes.includes(k))];
  return carte(cles.map(k => { const t = TYPES[k]; return `<button class="opt c-${k}" data-a="type" data-v="${k}" ${k === r.type ? 'aria-current="true"' : ""}><b>${t.nom}</b><span>1 gratuité par ${t.ratio} personnes, dès ${t.seuil} payants</span>${t.hote ? `<span>${t.hote[0]} gratuits : ${t.hote[1]}</span>` : t.plus ? `<span>${t.plus}</span>` : ""}</button>`; }).join("")); };
const haut = (h, p, droite = "", gauche = "") => { $("haut").innerHTML = `${gauche}<div><h1>${h}</h1><p>${p}</p></div>${droite}`; };
const lieu = () => b("f", `${S.musee}${SIGNES.bas}`, "lieu-b", "musee", `aria-label="${S.musee}, changer de musée"`); // le nom du musée est le bouton qui le change
const carte = (x, cl = "") => x ? `<section class="carte ${cl}">${x}</section>` : "";
const tuile = (a, v, signe, l) => b(a, `${SIGNES[signe]}<span>${l}</span>`, "tuile", v);
const avisHtml = () => avis ? `<p class="note" role="status">${esc(avis)} ${b("avis", "D’accord", "txt")}</p>` : "";

/* ---- Écrans ---- */
function dessiner() { $("vue").classList.remove("cherche");
  const v = $("vue"), y = v.scrollTop, cle = `${page()}|${S.ph}|${S.cur}|${S.musee}|${verif.cle()}`;
  if (S.cur && !groupe()) S.cur = null;
  $("bas").innerHTML = "";
  const dedans = !!S.musee && page() === "bassin"; $("app").classList.toggle("eau", dedans); $("bassin").hidden = !dedans; if (!dedans) quitterBassin(); if (page() !== "miroir") miroir.quitter();
  if (!S.musee) ecranMusee(); else if (dedans) ecranBassin(); else if (page() === "verif") verif.ecran(); else if (page() === "miroir") miroir.ecran(); else if (page() === "calc") S.cur ? ecranGroupe() : ecranListe(); else if (S.ph === "pages") ecranPages(); else if (S.ph === "relire") ecranRelire(); else ecranMaster();
  dessinerOnglets();
  v.scrollTop = dessiner.cle === cle ? y : 0; dessiner.cle = cle;
  if (feuille) dessinerFeuille();
  garder();
}

const majHtml = () => nouvelleVersion ? `<p class="note">Une nouvelle version est prête. ${b("maj", "Mettre à jour", "txt")}</p>` : "";
const etapes = n => `<ol class="etapes">${["Lire", "Vérifier", "Caisse"].map((t, i) => `<li${i + 1 === n ? ' aria-current="step"' : ""}>${i + 1}. ${t}</li>`).join("")}</ol>`;
// Deux pages séparées : la calculatrice pour la caisse, le Master pour préparer la liste
// Un ordinateur (souris ou pavé tactile) : les onglets sont en haut et ne disparaissent jamais. Sur l'iPhone, rien ne change.
const ORDI = matchMedia("(hover:hover) and (pointer:fine)"); ORDI.addEventListener("change", () => dessinerOnglets());
// La barre est construite une seule fois : la lentille de verre glisse d'une page à l'autre, et un bouton touché n'est jamais recréé
const MIROIR = true, ONGLETS = [["calc", "Calculatrice"], ["verif", "Vérifier"], ["bassin", "Bassin"], ...(MIROIR ? [["miroir", "Miroir"]] : []), ["master", "Master"]];
function dessinerOnglets() {
  const o = $("onglets"), lit = file.some(f => f.etat !== "ratee") || !!pdfEtat, p = page(), ou = ONGLETS.findIndex(x => x[0] === p); o.hidden = !ORDI.matches && (!S.musee || (p === "calc" && !!S.cur));
  $("app").classList.toggle("barre", !o.hidden);
  if (!o.firstChild) { o.style.setProperty("--n", ONGLETS.length); o.innerHTML = '<span class="lentille" aria-hidden="true"><i></i></span>' + ONGLETS.map(([v, l]) => `<button data-a="onglet" data-v="${v}">${OBJETS[v]}<span>${l}</span><i hidden></i></button>`).join(""); }
  for (const x of o.querySelectorAll("button")) { const ici = x.dataset.v === p; if (ici) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); }
  const mot = lit ? "lecture…" : echec ? "échec" : lecture() ? "à vérifier" : "", m = o.querySelector('[data-v="master"] i'); if (m.textContent !== mot) m.textContent = mot; m.hidden = !mot;
  if (o.dataset.ou !== String(ou)) { const avant = o.dataset.ou; o.dataset.ou = ou; o.style.setProperty("--ou", ou); if (avant !== undefined) { const g = o.querySelector(".lentille i"); g.className = ""; void g.offsetWidth; g.className = "file"; } }
}
const suivreLecture = () => { if (page() === "master") dessiner(); else { garder(); dessinerOnglets(); } }; // la lecture continue sans déranger la caisse
function horsLigne() {
  const t = hors === "pret" ? "✓ Prête à fonctionner sans internet." : typeof hors === "number" ? `Préparation du mode sans internet : ${Math.round(hors * 100)} %. Garde l’app ouverte.` : hors === "echec" ? `Mode sans internet pas encore prêt. ${b("preparer", "Réessayer", "txt")}` : "";
  return majHtml() + (t ? `<p class="petit" id="hors">${t}</p>` : "");
}
function ecranMusee() {
  haut("Risonatore", ORDI.matches ? "Bienvenue. Choisis ton musée pour commencer." : "Bienvenue");
  $("vue").innerHTML = avisHtml() + `<h2 class="ask">Dans quel musée es-tu aujourd’hui ?</h2>${carte(MUSEES.map(m => b("musee", `<b>${m}</b>`, "opt va", m)).join(""))}${horsLigne()}`;
}
const resume = x => [x.venus ? pl(x.venus, "passage") : "", x.tards ? `${x.tards} en retard sur ${x.compares}, ${duMin(x.moyenne)} en moyenne` : x.compares ? "aucun retard" : "", x.exigeants ? `${pl(x.exigeants, "exigeant")} sur ${x.venus}` : "", x.absents ? pl(x.absents, "absence") : ""].filter(Boolean).join(" · ");
const duMin = m => m < 60 ? `${m}${NB}min` : `${Math.floor(m / 60)}${NB}h${NB}${String(m % 60).padStart(2, "0")}`;
const exigeantHtml = id => { const g = J.tous(S).find(g => g.id === id), x = g && F(g).done?.x; return g ? b("exigeant", `<i>${x ? "✓" : ""}</i><span><b>Passage exigeant</b>Facultatif. Noté pour le groupe, jamais pour une personne.</span>`, "exi", id, `aria-pressed="${!!x}"`) : ""; };
const annulerHtml = () => retour ? retour.fin ? `<div class="fini"><h2>✓ ${esc(retour.fin.nom)}, c’est passé</h2><p>${retour.fin.quoi}</p><p>Facturation : <b>${duree(retour.fin.d)}</b></p>${exigeantHtml(retour.fin.id)}<div>${b("annuler", "Annuler", "txt")}${b("suivant", "Groupe suivant", "go")}</div></div>` : `<div class="fait" style="margin:0 16px 10px"><span>${esc(retour.txt)}</span>${b("annuler", "Annuler")}</div>` : "";
const musees = () => b("f", `Musée${SIGNES.bas}`, "pil", "musee"); let importer = false; // importer : les boutons de lecture, rangés une fois la liste lue
function ecranMaster() {
  const L = J.tous(S).sort((p, q) => (p.m ?? 1e4) - (q.m ?? 1e4)), deja = L.length;
  haut("Master", `${S.musee}, ${jourDit(deja ? S.jour : J.isoJour())}`, musees());
  const passes = L.filter(g => famille(g) === "ok").length, absents = L.filter(g => famille(g) === "no").length, sources = `${b("fichier", `${CAM}<span><b>Prendre des photos</b><span>Une photo par page du Master papier</span></span>`, "gros", "f-cam")}
${b("fichier", `${PDFI}<span><b>Importer le PDF</b><span>Si le fichier est sur ton téléphone</span></span>`, "gros", "f-pdf")}
${b("fichier", "Choisir des photos déjà prises", "txt", "f-photos")}`;
  $("vue").innerHTML = avisHtml() + rubanJour() + (deja ? carte(`<div class="ou"><p><b>${pl(deja, "groupe")} dans la liste</b><span>${pl(passes, "passé")}, ${deja - passes - absents} à venir${absents ? `, ${pl(absents, "absent")}` : ""}</span></p><div><u style="width:${(passes / deja * 100).toFixed(1)}%"></u></div></div>`) : `<div class="deb"><h2>Prépare la liste du jour</h2><p>L’app tire du Master les groupes attendus : nom, numéro de réservation et heure.</p>${sources}</div>`)
    + `<div role="status">${annulerHtml()}</div>` + (deja || bilans.length || histo.l.length ? `<div class="tuiles">${deja ? tuile("f", "bilan", "bilan", "Bilan du jour") : ""}${bilans.length ? tuile("f", "bilans", "histo", "Bilans précédents") : ""}${histo.l.length ? tuile("f", "historique", "heures", "Historique des groupes") : ""}${deja ? tuile("f", "neuf", "effacer", "Vider la liste") : ""}</div>` : "")
    + (deja ? `<section class="carte"><button class="pli" data-a="plier" aria-expanded="${importer}"><span><b>Lire un autre Master</b><span>Photos ou PDF, pour compléter ou remplacer la liste</span></span>${SIGNES.bas}</button>${importer ? `<div class="deb">${sources}</div>` : ""}</section>
<h2 class="cat"><span>La liste</span><span>${deja}</span></h2>${carte(L.map(g => `<div class="pg"><div><b>${esc(nom(g))}</b><span class="t2">${g.extra ? "Imprévu" : hm(g.m)}${g.no ? " · nº " + esc(g.no) : ""}</span></div>${F(g).done || F(g).abs || J.total(F(g)) ? `<span class="t2">${{ at: "en cours", ok: "passé", no: "absent" }[famille(g)]}</span>` : b("sortir", "Retirer", "txt", g.id, `aria-label="Retirer ${esc(nom(g))}"`)}</div>`).join(""))}${b("nouveau", "Ajouter un groupe", "sec plein")}` : "") + `
<p class="petit">Tout se lit sur ton téléphone. La photo ou le PDF n’est pas gardé, ni les coordonnées des clients.</p>${horsLigne()}`;
}
function ecranPages() {
  const P = S.imp.pages, n = P.reduce((s, p) => s + p.page.morceaux.filter(m => m.no).length, 0), lit = file.some(f => f.etat !== "ratee") || !!pdfEtat, r = P.length ? assembler(P.map(p => p.page)) : null;
  haut("Lecture du Master", r?.total ? `${pl(new Set(P.map(p => p.page.numero).filter(Boolean)).size, "page")} sur ${r.total}` : S.musee);
  const manque = r?.alertes.filter(a => /manquante|deux fois|sans numéro|numéro lisible|absente/.test(a)) || [];
  $("vue").innerHTML = etapes(1) + majHtml() + avisHtml() + carte((pdfEtat ? `<div class="pg"><div><b><i class="att"></i>PDF, page ${pdfEtat.i} sur ${pdfEtat.n || "?"}</b></div></div>` : "")
    + P.map((p, i) => { const g = p.page.morceaux.filter(m => m.no).length; return `<div class="pg"><div><b>${p.page.numero ? `Page ${p.page.numero}` : "Page sans numéro"}</b><span class="t2">${g ? pl(g, "groupe") : "Aucun nouveau groupe"}</span>${p.floue ? ' <span class="koi">un peu floue, à relire</span>' : ""}</div>${b("retirer-page", "Retirer", "txt", i)}</div>`; }).join("")
    + file.map(f => `<div class="pg"><div>${f.etat === "ratee" ? `<b class="koi">Photo ${f.no} refusée</b><span class="t2">${esc(f.pourquoi)}</span>` : `<b>${f.etat === "lit" ? '<i class="att"></i>' : ""}Photo ${f.no}</b><span class="t2">${f.etat === "lit" ? "Lecture en cours" : "En attente"}</span>`}</div>${f.etat === "ratee" ? b("oublier", "Retirer", "txt", f.no) : ""}</div>`).join(""))
    + (!lit && manque.length ? `<div class="note"><ul>${manque.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : "")
    + (S.src === "photo" ? `<p class="petit">Pose la feuille à plat, bien éclairée, toute la page dans l’image. Tu peux photographier la suivante pendant la lecture.</p>${b("fichier", "Prendre la page suivante", "sec plein", "f-cam")}${b("fichier", "Choisir des photos", "txt plein", "f-photos")}` : "");
  $("bas").innerHTML = `<div class="pied">${b("relire", lit ? "Lecture en cours…" : `Suite : vérifier ${n > 1 ? `les ${n} groupes` : "le groupe"}`, "go", "", lit || !n ? "disabled" : "")}${b("quitter-import", "Abandonner l’import", "txt")}</div>`;
}
function ecranRelire() {
  const r = assemblage(), L = r.groupes.filter(g => J.visite(g, S.musee) || g.choisi), flou = g => J.visite(g, S.musee) ? J.douteux(g, S.musee) : [], h = g => J.visite(g, S.musee)?.m ?? null, iso = J.isoMaster(r.jour), auj = J.isoJour();
  L.sort((p, q) => !!flou(q).length - !!flou(p).length || (h(p) ?? 1e4) - (h(q) ?? 1e4));
  const nf = L.filter(g => flou(g).length).length, retires = Object.entries(S.imp.corr).filter(([, c]) => c.retire), autreJour = r.fiches.length - r.groupes.length - retires.length, ail = r.groupes.length - L.length, attendu = r.totaux?.[S.musee], al = r.alertes.filter(a => !MUSEES.some(m => m !== S.musee && a.startsWith(m)));
  haut(L.length ? pl(L.length, "groupe trouvé").replace("trouvé", L.length > 1 ? "trouvés" : "trouvé") : "Aucun groupe ici", `${S.musee}${iso ? ", " + jourDit(iso) : ""}`, musees());
  $("vue").innerHTML = etapes(2) + majHtml() + avisHtml() + (iso && iso !== auj ? `<p class="note"><b>Ce Master est celui du ${jourDit(iso)}.</b> Aujourd’hui, c’est ${jourDit(auj)}.</p>` : "")
    + (al.length ? `<div class="note"><b>À vérifier avec le papier :</b><ul>${al.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : "")
    + (autreJour > 0 ? `<p class="note">${pl(autreJour, "fiche")} d’un autre jour, laissée${autreJour > 1 ? "s" : ""} de côté. Si tu as mélangé deux Masters, reprends l’import.</p>` : "")
    + (retires.length ? `<div class="fait"><span>${pl(retires.length, "groupe")} retiré${retires.length > 1 ? "s" : ""}</span>${b("remettre-retires", "Remettre")}</div>` : "")
    + `<p class="petit">${attendu != null && !al.length ? `✓ Le Master annonce ${pl(attendu, "groupe")} ici, le compte est bon. ` : attendu == null ? "Le total annoncé par le Master n’a pas été lu : compare le nombre de groupes avec le papier. " : ""}${nf ? `${nf > 1 ? nf + " groupes sont" : "Un groupe est"} à vérifier, en premier dans la liste. ` : ""}Touche un groupe pour le corriger.${ail ? ` ${pl(ail, "autre")} ${ail > 1 ? "groupes visitent" : "groupe visite"} seulement d’autres musées.` : ""}</p>`
    + carte(L.map(g => { const d = flou(g), ouvert = ouverte === g.cle || (ouverte === null && d.length), m = h(g);
      return `<div class="rl"><button data-a="ouvrir" data-v="${esc(g.cle)}" aria-expanded="${!!ouvert}"><b>${hm(m)}</b><span><b>${esc(nom(g))}</b><span class="t2">nº ${esc(g.no)}${g.choisi && !J.visite(g, S.musee) ? ` · va au musée ${g.choisi}` : ""}</span></span>${d.length ? '<span class="koi">à vérifier</span>' : ""}</button>${ouvert ? `<div class="fix">${d.length ? `<p class="l2"><b>Lecture hésitante : ${d.map(x => ({ no: "numéro" }[x] || x)).join(", ")}.</b> Compare avec le papier, page ${g.page > 999 ? "sans numéro" : g.page}.</p>` : ""}<label class="l2">Nom du groupe<input type="text" data-i="nom" data-v="${esc(g.cle)}" maxlength="80" autocomplete="off" value="${esc(g.nom)}"></label><label>Nº de réservation<input type="text" data-i="no" data-v="${esc(g.cle)}" inputmode="numeric" maxlength="7" autocomplete="off" value="${esc(g.no)}"></label><label>Heure<input type="time" data-i="m" data-v="${esc(g.cle)}" value="${m === null ? "" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`}"></label>${g.choisi || g.visites.some(v => v.site === null) ? `<label class="l2">Musée illisible. Lequel ?<select data-i="site" data-v="${esc(g.cle)}"><option value="">Choisir</option>${MUSEES.map(m => `<option ${m === g.choisi ? "selected" : ""}>${m}</option>`).join("")}</select></label>` : ""}${b("juste", "C’est juste", "", g.cle)}${b("retirer", "Retirer", "", g.cle)}</div>` : ""}</div>`; }).join(""));
  // un seul geste pour arriver à la caisse ; l'ancienne journée se garde ici, ou se retrouve avec « Annuler » dans la liste
  const remplace = jourCible() !== S.jour && faits();
  $("bas").innerHTML = `<div class="pied">${remplace ? `<p>Ta liste du ${jourDit(S.jour)}, avec ${pl(remplace, "groupe")} déjà traité${remplace > 1 ? "s" : ""}, sera remplacée.</p>` : ""}${b("installer", L.length ? `Commencer avec ${L.length > 1 ? `ces ${L.length} groupes` : "ce groupe"}` : "Continuer vers la liste", "go")}<div class="duo">${b("pages", S.src === "photo" ? "Ajouter une page" : "Revoir les pages", "txt")}${remplace ? b("meme-jour", "Garder l’ancienne liste", "txt") : ""}</div></div>`;
}

const rubanJour = () => passee() ? `<div class="fait"><span>Journée du ${jourDit(S.jour)}</span>${b("f", "Nouvelle journée", "", "neuf")}</div>` : autreMaster() ? `<p class="petit">Master du ${jourDit(S.jm)} : ce n’est pas celui d’aujourd’hui, donc aucun retard n’est compté.</p>` : "";
const entres = L => L.reduce((s, g) => s + (F(g).done?.n || 0), 0);
function ecranListe() {
  S.x = S.x.filter(x => x.musee !== S.musee || !vide({ ...x, extra: true }));
  const L = J.tous(S).sort((p, q) => (p.m ?? 1e4) - (q.m ?? 1e4)), t = heure();
  haut(lieu(), `${aujourdhui() ? "" : jourDit(S.jour) + ". "}<b>${pl(entres(L), "personne")}</b> à ta caisse`, miroir.bouton() + b("f", `${SIGNES.bilan}Bilan`, "pil", "bilan", 'aria-label="Bilan du jour"'));
  $("vue").innerHTML = avisHtml() + rubanJour()
    + `<div class="find"><div class="chq">${SIGNES.loupe}<input id="q" type="search" autocomplete="off" autocorrect="off" enterkeyhint="search" placeholder="Nom ou numéro du groupe" aria-label="Chercher un groupe par nom ou numéro" value="${esc(cherche)}"></div><div class="seg" role="group" aria-label="Filtrer" id="flt"></div><div class="tri" role="group" aria-label="Ranger la liste">Ranger par${[["h", "heure"], ["c", "catégorie"]].map(([v, l]) => b("tri", l, "", v, `aria-pressed="${v === S.tri}"`)).join("")}</div></div>
<div role="status">${annulerHtml()}</div>${L.filter(g => etat(g) === "fact").map(g => { const c = calc(F(g)); return `<button class="encours" data-a="groupe" data-v="${esc(g.id)}"><span><b>${esc(nom(g))}</b>${c.base ? `Calculé : ${pl(c.gratuits, "gratuité")}, ${pl(c.payants, "payant")}` : "Calcul commencé"}</span><i>À terminer ›</i></button>`; }).join("")}${L.length && !L.some(g => J.trace(F(g))) ? '<p class="petit">Touche le groupe qui arrive à la caisse pour calculer ses gratuités.</p>' : ""}<div id="gl"></div>
${b("nouveau", `${SIGNES.plus}Ajouter un groupe imprévu`, "sec plein")}${histo.l.length ? `<div class="tuiles">${tuile("f", "historique", "heures", "Historique des groupes")}</div>` : ""}${horsLigne()}`;
  remplirListe(L, t);
}
function remplirListe(L, t) {
  const par = k => L.filter(g => famille(g) === k), q = nu(cherche.trim()), trouve = chercher(L, cherche); $("vue").classList.toggle("cherche", !!q); // en cherchant, les propositions montent juste sous le champ
  $("flt").innerHTML = [["at", "Attendus", par("at")], ["ok", "Passés", par("ok")], ["no", "Absents", par("no")], ["", "Tous", L]].map(([v, l, x]) => b("filtre", `<b>${x.length}</b>${l}`, "", v || "tous", `aria-pressed="${v === filtre}"`)).join("");
  const montre = L.filter(g => !filtre || famille(g) === filtre);
  const ligne = g => { const r = F(g), e = etat(g), k = J.FAMILLE[e], fl = J.douteux(g, S.musee);
    const txt = e === "heure" || e === "tard" ? `À la caisse à ${hm(r.done.s)}, ${pl(r.done.n, "personne")}${e === "tard" ? `, <span class="koi">${retardDit(r.done.s - g.m)}</span>` : ""}` : { fact: `<b class="koi">En facturation</b>${r.tm?.run ? "" : ", en pause"}`, retard: `<span class="koi">${retardDit(t - g.m)}</span>`, autre: "Passé à une autre caisse", an: "Annulé", np: "Non présenté" }[e] || "";
    const det = [r.type ? (S.tri === "c" ? "" : `<span class="genre">${TYPES[r.type].nom}</span>`) : k === "at" ? '<span class="choix">catégorie à choisir</span>' : "", g.extra ? "imprévu" : "", avant(r).length ? '<span class="xtra">XTRA</span>' : "", r.divise ? "séparé" : "", r.done?.n && r.done.n !== J.total(r) ? '<span class="koi">quantités changées depuis</span>' : "", fl.length ? `<span class="koi">${fl.map(x => ({ no: "numéro" }[x] || x)).join(", ")} à vérifier</span>` : ""].filter(Boolean).join(" · ");
    return `<div class="gr ${k} c-${r.type || "x"}" ${e === "fact" ? 'aria-current="true"' : ""}><button class="g" data-a="groupe" data-v="${esc(g.id)}"><span>${g.extra ? "+" : hm(g.m)}</span><span><b>${esc(nom(g))}</b>${g.no ? "nº " + esc(g.no) : "sans numéro"}${det ? " · " + det : ""}${txt ? "<br>" + txt : ""}</span></button>${b("f", `<i>${k === "ok" ? "✓" : k === "no" ? "×" : "⋯"}</i>`, "tk", "etat|" + g.id, `aria-label="Changer l’état de ${esc(nom(g))}"`)}</div>`; };
  const paquets = q ? [["", trouve.l]] : S.tri === "c" ? [...Object.keys(TYPES), null].map(k => [k, montre.filter(g => F(g).type === k)]).filter(x => x[1].length) : [["", montre]];
  $("gl").innerHTML = (q && !trouve.exact && trouve.l.length ? '<p class="petit" role="status">Rien d’exact. Peut-être :</p>' : "") + (paquets.map(([k, x]) => (S.tri === "c" && !q ? `<h2 class="cat c-${k || "x"}"><span>${k ? TYPES[k].nom : x.some(g => famille(g) === "at") ? "Catégorie à choisir" : "Sans catégorie"}</span><span>${x.length}</span></h2>` : "") + carte(x.map(ligne).join(""))).join("") || `<p class="petit">${q ? "Aucun groupe trouvé. Tu peux l’ajouter comme imprévu." : L.length ? "Aucun groupe ici." : "Aucun groupe attendu. Touche « Ajouter un groupe imprévu » pour calculer, ou importe le Master dans l’autre page."}</p>`);
}

const doubleHtml = d => `<p class="note"><b>Ce numéro est déjà dans la liste :</b> ${esc(nom(d))}. ${b("groupe", "Ouvrir ce groupe", "txt", d.id)}</p>`;
function ecranGroupe() {
  const g = groupe(), r = cur(), t = J.total(r);
  haut(esc(nom(g)), [g.extra ? "Imprévu" : hm(g.m), g.no ? "nº " + esc(g.no) : "Sans numéro"].join(" · "), miroir.bouton(), b("liste", SIGNES.retour, "rond", "", 'aria-label="Liste"'));
  const idf = g.extra ? `<div class="idf"><label>Nom du groupe<input type="text" data-i="xnom" autocomplete="off" maxlength="80" value="${esc(g.nom)}" placeholder="École, agence…"></label><label>Nº de réservation<input type="text" data-i="xno" autocomplete="off" inputmode="numeric" maxlength="7" value="${esc(g.no)}" placeholder="7 chiffres"></label></div>` : "";
  const ruban = r.done ? `<div class="fait"><span><b>${r.done.n === null ? "Passé à une autre caisse" : "Passé à la caisse"}</b>${r.done.n === null ? "" : ` à ${hm(r.done.s)}, ${pl(r.done.n, "personne")}${r.done.n !== t ? ". Quantités changées depuis." : ""}`}</span>${b("remettre", r.done.n === null ? "Annuler" : "Rouvrir pour corriger")}</div>` : r.abs ? `<div class="fait"><b>${r.abs === "an" ? "Réservation annulée" : "Groupe non présenté"}</b>${b("remettre", "Remettre")}</div>` : "";
  const double = g.extra && g.no ? J.tous(S).find(x => x.id !== g.id && x.no === g.no) : null;
  const tete = avisHtml() + rubanJour() + ruban + idf + `<div id="double">${double ? doubleHtml(double) : ""}</div>`;
  const petits = petiteEnfance(nom(g)), avisPetits = petits ? `<p class="note"><b>Petite enfance : règle à confirmer.</b> Compte les éducateurs avec les adultes : ni guide, ni professeur gratuit.${r.type === "sc" || r.type === "to" ? " Choisis plutôt la catégorie Groupe standard." : ""}</p>` : "";
  if (!r.type) { $("vue").innerHTML = tete + avisPetits + `<h2 class="ask">${r.pistes?.includes("cv") ? "Camp de jour : de la Ville ou non ?" : "Quelle catégorie de groupe ?"}</h2>${typesHtml(r)}`; return; }
  const c = calc(r), av = avant(r), mus = autres().filter(m => r.vis[m]);
  const notes = [];
  if (c.base && !c.tarif) notes.push(`<b>${pl(c.base, "payant")}, il en faut ${c.T.seuil}.</b> Le tarif de groupe ne s’applique pas, ni la gratuité, même si la réservation en prévoyait plus.${["to", "sc"].includes(r.type) ? " C’est pareil pour le tarif préférentiel." : ""} Change la catégorie dans Galaxy.${c.profA ? ` Sans groupe, ${c.profA > 1 ? "les professeurs paient comme des adultes" : "le professeur paie comme un adulte"}.` : ""}${c.base + r.hote + r.ch + (r.acc || 0) + r.aut >= c.T.seuil ? ` Les entrées gratuites (guide, accompagnateur) ne comptent pas pour atteindre ${c.T.seuil}.` : ""}`);
  else if (c.base && !c.toutes && !c.profPaie && !c.manque) notes.push(`<b>Tarif de groupe, mais pas de gratuité.</b> ${pl(c.entier, "personne")} : la gratuité commence à la ${c.T.ratio}e. Si la réservation en prévoyait une, enlève-la.`);
  if (c.base) notes.push(...c.infos.map(esc), ...c.doutes.map(esc));
  const diner = r.n.bb > 0 && !r.frais && (g.suite || []).some(x => x.repas); // un rappel, jamais une décision : la personne à la caisse voit la réservation
  const rang = ([k, l]) => { const aide = k === "prof" ? !r.prof ? "Demande combien ils sont" : c.profA ? `sans groupe, ${c.profA > 1 ? "paient comme des adultes" : "paie comme un adulte"}` : c.profG > 1 ? "tous gratuits" : "gratuit" : { ai: "65 ans et plus", et: "18 ans et plus", en: r.type === "sc" ? "les élèves" : "", ad: petits ? "éducateurs, parents" : r.type === "sc" ? "parents, autres accompagnateurs" : "" }[k] || "";
    return `<div class="row" id="r-${k}"><div><h2>${l}</h2>${aide ? `<p>${aide}</p>` : ""}</div>${pas(k, boite(r, k)[k], l, 1)}</div>` + (k === "bb" && r.n.bb ? `<div class="row"><div><h2>Frais de service payés${NB}?</h2><p>${r.frais ? "Oui : les moins de 5 ans comptent comme payants" : "À vérifier en premier : dîner en salle ou spectacle. Sans frais, ils ne comptent pas"}</p></div><button class="sw" data-a="frais" role="switch" aria-checked="${r.frais}" aria-label="Frais de service payés pour les moins de 5 ans"></button></div>${diner ? `<p class="note">Le Master prévoit un dîner pour ce groupe. Si les moins de 5 ans paient des frais de service, allume ce bouton : ils comptent alors comme payants, pour le tarif de groupe et la gratuité.</p>` : ""}` : ""); };
  $("vue").innerHTML = tete + avisPetits + `<div class="ctx">${b("f", `<span>Catégorie, <u>changer</u></span><b>${c.T.nom}</b>`, "", "types")}${b("f", `<span>Autres musées du jour</span><b>${mus.length > 1 ? mus.length + " musées" : mus.length ? `${mus[0]}, ${r.vis[mus[0]] === "?" ? "ordre à préciser" : r.vis[mus[0]]}` : "Aucun"}</b>`, "", "musees")}</div>`
    + (av.length ? `<p class="xt"><b>XTRA</b> Prévu avant ici : ${av.join(", ")}</p>` : "")
    + `<div class="sum"><strong>${pl(t && entier(r), "personne")} en tout</strong>${t || r.ch || r.acc ? b("effacer", `${SIGNES.effacer}Effacer`, "sec", "", 'aria-label="Effacer : tout remettre à 0"') : ""}${b("f", MICRO + "Dictée", "sec", "dictee")}</div>${zeroHtml()}`
    + (r.divise ? `<div class="row" id="r-tot"><div><h2>Groupe entier, payants</h2><p>toute la réservation, dans tous les musées${r.type === "sc" ? ", sans les professeurs" : ""}</p></div>${pas("tot", r.tot || 0, "Payants du groupe entier", 1)}</div><p class="note">Le groupe se sépare : la gratuité se calcule sur la réservation entière. Plus bas, entre ceux qui sont ici.</p>` : "")
    + carte(zone("Personnes payantes", "Entre ici seulement ceux qui paient. L’app retire elle-même la gratuité de groupe.") + lignes(r).filter(([k]) => PAYANTS.includes(k)).map(rang).join(""))
    + carte(zone("Non payants", "Entre-les ici, sans les compter plus haut.") + lignes(r).filter(([k]) => !PAYANTS.includes(k)).map(rang).join("")
    + `<div class="row" id="r-aut"><div><h2>Autochtones</h2><p>de tout âge</p></div>${pas("aut", r.aut, "Autochtones", 1)}</div>` + (c.T.hote ? `<div class="row"><div><h2>${c.T.hote[0]}</h2><p>${c.T.hote[1]}</p></div>${pas("hote", r.hote, c.T.hote[0])}</div>` : "")
    + `<div class="row"><div><h2>Chauffeur d’autobus</h2><p>seulement s’il entre</p></div>${pas("ch", r.ch, "Chauffeur d’autobus")}</div>` + (r.type === "bp" ? "" : `<div class="row"><div><h2>Accompagnateur</h2><p>d’une personne handicapée, 1 pour 1</p></div>${pas("acc", r.acc, "Accompagnateur d’une personne handicapée")}</div>`)) + notes.map(n => `<p class="note">${n}</p>`).join("");
  // bas : le résultat et une seule prochaine étape
  const etape = !r.done && !r.tm ? "Commencer" : r.ok && !r.done ? "Terminer" : "Comparer", qui = AGES.filter(([k]) => c.retires[k]).map(([k, , m]) => pl(c.retires[k], m)).join(", ");
  const [gros, sous] = !c.base ? [pl(0, "gratuité"), t ? "Que des entrées gratuites" : r.tm ? "Ajoute les personnes présentes" : "Commencer démarre le chronomètre"] : c.manque ? [`Groupe entier : combien${NB}?`, "La gratuité se calcule sur toute la réservation"] : c.profPaie ? [`Tarif de groupe${NB}?`, `${pl(c.base, "payant")} si ${c.profA > 1 ? "les professeurs paient" : "le professeur paie"}, à confirmer`] : !c.tarif ? ["Pas de tarif de groupe", "Tarif régulier"] : [pl(c.gratuits, "gratuité"), `${qui ? `Retirée${c.gratuits > 1 ? "s" : ""} à : <b>${qui}</b><br>` : ""}${pl(c.payants, "payant")}${c.doutes.length ? ", règle à confirmer" : ""}`];
  const dAbord = r.n.bb && !r.frais && !r.done ? `<br>Moins de 5 ans : compté${r.n.bb > 1 ? "s" : ""} sans frais de service` : ""; // la première chose à vérifier, demandé par Saheb : visible là où on lit la réponse
  $("bas").innerHTML = `<section class="res"><div aria-live="polite"><div class="t ${c.base && (!c.tarif || c.manque || c.profPaie) ? "mot" : ""}">${gros}</div><p>${etape === "Terminer" ? "Imprime d’abord les billets. Le groupe ira ensuite dans <b>Passés</b>, avec l’heure et la durée. Tu pourras annuler." : sous + dAbord}</p></div><div class="dr">${r.tm && !r.done && !pave ? `<span class="chrono">${r.tm.run ? "Chronomètre en marche" : "Chronomètre en pause"}</span>${b("pause", r.tm.run ? "Pause" : "Reprendre", "txt")}` : ""}</div>${pave || (!t && etape === "Comparer") ? "" : `<div class="suite">${b("etape", { Comparer: r.done ? "Comparer avec Galaxy" : "Suite : comparer avec Galaxy", Terminer: "Terminer : le groupe est passé" }[etape] || etape, "go", etape)}${etape === "Comparer" && !r.done ? b("etape", "Terminer sans comparer", "txt", "Terminer") : ""}</div>`}</section>`
    + (pave ? `<div class="pav">${["1", "2", "3", "⌫", "4", "5", "6", "Fermer", "7", "8", "9", "Suivant", "0"].map(x => b("touche", x, x === "Suivant" ? "w ok" : x === "Fermer" ? "w" : "", x, `${x === "0" ? 'style="grid-column:1/4"' : ""} ${x === "⌫" ? 'aria-label="Effacer un chiffre"' : ""}`)).join("")}</div>` : "");
}

/* ---- Le bassin : les groupes passés à la caisse, vus comme des poissons ----
   Plein écran : seulement l'eau, aucun chiffre. Sinon, l'aquarium en haut et les détails en bas. */
let moteur = null, plein = false, choisi = null, son = null, sonOn = false; // moteur : promesse du dessin 3D, chargé à la première visite
function lancerBassin() {
  const dire = (x, bouton = "") => { $("attente").innerHTML = x && `<span>${x}</span>${bouton}`; }; dire("L’eau se remplit");
  // une toile neuve à chaque fois : celle d'avant a rendu sa mémoire au téléphone
  const vieille = $("eau"), toile = vieille.cloneNode(); toile.classList.remove("pret"); vieille.replaceWith(toile);
  const p = moteur = import("./bassin/bassin.mjs").then(m => m.creerBassin({ boite: $("bassin"), toile, nuit: nuit(), calme: matchMedia("(prefers-reduced-motion:reduce)").matches, etiquette: $("etiquette"), marges: () => marges($("panneau")), avance: x => { if (moteur === p) dire(`L’eau se remplit : ${Math.round(x * 100)} %`); },
    toucher: (id, dore) => { if (dore) parler("Tout change, tout fluctue,<br>mais le centre demeure."); else if (plein) A.plein("non"); else if (id) { A.poisson(id); $("panneau").querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); } else A.plein("oui"); },
    perdu: () => { if (moteur !== p) return; rangerBassin(); if (page() === "bassin") ecranBassin(); } }))
    .then(m => { if (moteur !== p) { m.fermer(); return null; } dire(""); toile.classList.add("pret"); return m; }, e => { if (moteur === p) dire(e.code === "reseau" ? esc(e.message) : "Les poissons ne peuvent pas s’afficher ici. Les chiffres restent justes.", b("refaire-bassin", "Réessayer", "txt")); return null; });
}
let taire = 0; const parler = x => { const p = $("parole"); p.innerHTML = x; p.hidden = false; p.classList.remove("vu"); void p.offsetWidth; p.classList.add("vu"); clearTimeout(taire); taire = setTimeout(() => { p.hidden = true; }, 6000); };
// Ce que le Master annonce encore, pour comparer le prévu et le réel. Sans Master, ou un autre jour que le sien : rien.
function attendus() { const L = J.tous(S).filter(g => !g.extra && g.m !== null), t = heure(); if (!L.length || t === null) return null; const e = new Map(L.map(g => [g, etat(g)]));
  return { l: L.filter(g => ["attendu", "retard"].includes(e.get(g))).sort((p, q) => p.m - q.m).map(g => ({ m: g.m, nom: nom(g), tard: e.get(g) === "retard" ? t - g.m : 0 })), passes: L.filter(g => J.FAMILLE[e.get(g)] === "ok").length, absents: L.filter(g => J.FAMILLE[e.get(g)] === "no").length, prevus: L.filter(g => g.m <= t && J.FAMILLE[e.get(g)] !== "no").length, total: L.filter(g => J.FAMILLE[e.get(g)] !== "no").length }; }
function commandes() { const c = $("commandes"), h = b("f", `${S.musee}${SIGNES.bas}`, "verre pil", "musee", `aria-label="${S.musee}, changer de musée"`) + `<div>${b("son", sonOn ? SIGNES.son : SIGNES.muet, "verre rond", "", `aria-pressed="${sonOn}" aria-label="Son de l’eau"`)}${b("lumiere", nuit() ? SIGNES.jour : SIGNES.nuit, "verre rond", "", `aria-label="${nuit() ? "Lumière du jour" : "Lumière de la nuit"}"`)}${b("plein", SIGNES.plein, "verre rond", "oui", 'aria-label="Plein écran"')}</div>`; if (c.dataset.h !== h) { c.innerHTML = h; c.dataset.h = h; } c.hidden = plein; }
$("panneau").addEventListener("scroll", e => { if (e.target.matches(".defile")) { const y = e.target.scrollTop, P = $("panneau").classList; if (y > 48) P.add("descend"); else if (y < 8) P.remove("descend"); /* en lisant plus bas, la jauge laisse sa place */ moteur?.then(m => m?.glisser(y)); } }, { capture: true, passive: true });
function quitterBassin() { $("parole").hidden = true; $("commandes").innerHTML = $("commandes").dataset.h = ""; if (plein) ecranEntier(false); if (sonOn) { son(); sonOn = false; } plein = false; choisi = tranche = null; $("app").classList.remove("plein"); $("onglets").inert = false; moteur?.then(m => { if (page() !== "bassin") m?.marche(false); }); }
function rangerBassin() { const p = moteur; moteur = null; p?.then(m => m?.fermer()); } // rend la mémoire, par exemple pendant la lecture de photos
function ecranBassin() {
  const t = Date.now(), B = etatBassin(S, t); $("app").classList.toggle("plein", plein); $("onglets").inert = $("panneau").inert = plein; $("sortir-plein").hidden = !plein;
  if (!B.la.some(g => g.id === choisi)) choisi = null;
  const h = panneau(B, Math.floor(t / MINUTE) * MINUTE + MINUTE - 1, { heures: horaire(heures, S.musee), choisi, tranche, avis: avisHtml(), attendus: attendus() }), P = $("panneau"); if (P.dataset.h !== h) { poser(P, h); P.dataset.h = h; } // ne pas recréer un bouton qu'on est en train de toucher
  commandes(); if (!moteur) lancerBassin();
  const p = moteur; p.then(m => { if (!m || moteur !== p || page() !== "bassin") return; const x = etatBassin(S, Date.now()); m.montrer(x.la, x.code, Date.now()); m.choisir(choisi); m.plein(plein); m.marche(true); });
}
// heures : ouverture et fermeture de chaque musée, réglées par Saheb ; tranche : l'heure touchée sur la courbe
let tranche = null, heures = {}; try { heures = JSON.parse(localStorage.getItem("risonatore-heures")) || {}; } catch { /* illisible : heures de départ */ }
setInterval(() => { if (S.musee && page() === "bassin" && !document.hidden) ecranBassin(); }, 5000);
// Sur ordinateur, le plein écran prend tout l'écran, sans le cadre du navigateur. Refusé ou absent : l'eau remplit la fenêtre, comme avant.
function ecranEntier(oui) { try { (oui ? ORDI.matches && !document.fullscreenElement && document.documentElement.requestFullscreen?.() : document.fullscreenElement && document.exitFullscreen()).catch?.(() => {}); } catch { /* pas permis ici */ } }
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && plein) A.plein("non"); }); // Échap sort des deux à la fois
document.addEventListener("keydown", e => { if (e.key === "Escape" && plein) A.plein("non"); });

/* ---- Feuilles (panneaux du bas) ---- */
const titre = (t, plus = "") => `<div class="hd"><h2>${t}</h2>${plus}${b("fermer", "Fermer")}</div>`;
// Le même bilan à l'écran, dans les bilans précédents et dans le PDF
function bilanHtml(x) { const c = B.chiffres(x), nomme = g => esc(g.nom || "Groupe sans nom");
  const venus = x.l.filter(g => g.s !== null).length, tards = x.l.filter(g => g.e === "tard").length, reste = x.l.filter(g => ["attendu", "retard", "fact"].includes(g.e)).length;
  return `<p class="lieu">${esc(lieuJour(x))}</p><dl class="chif">${[[c.personnes, "Visiteurs"], [venus, "Groupes venus"], [tards, "En retard"], [reste, "À venir"]].map(([n, l]) => `<div><dt>${l}</dt><dd>${n}</dd></div>`).join("")}</dl>` + [["Passages exigeants", g => g.x], ...B.SECTIONS].map(([l, f]) => { const L = x.l.filter(f); return `<div class="bl"><b>${L.length}</b><div><h3>${l}</h3>${L.length > 3 ? `<details><summary>Voir les groupes</summary><p>${L.map(nomme).join(", ")}</p></details>` : `<p>${L.map(nomme).join(", ") || "Aucun"}</p>`}</div></div>`; }).join("")
    + `<div class="tot"><span>À ta caisse</span><b>${pl(c.personnes, "personne")}</b></div>` + (c.chronos.length ? `<div class="tot"><span>Facturation, en moyenne</span><b>${duree(c.moyenne)}</b></div>${c.chronos.map((g, i) => `<div class="du"><span><b>${nomme(g)}</b>${pl(g.n, "personne")}${!i && c.chronos.length > 1 ? ", le plus long" : ""}</span><b>${duree(g.d)}</b></div>`).join("")}<p class="why">Un repère pour toi, sans objectif ni score.</p>` : "")
    + `<p class="why">${RETARDS}</p>`; }
// Une page installée sur l'iPhone ne peut ni imprimer ni télécharger seule : les deux boutons ouvrent la liste de l'iPhone, et la phrase dit quoi y toucher
const pdfHtml = (id = "") => { const liste = !!navigator.canShare?.({ files: [new File(["%PDF"], "a.pdf", { type: "application/pdf" })] });
  return `<div class="act duo"><p>${liste ? "Dans la liste de l’iPhone, touche <b>Imprimer</b> ou <b>Enregistrer dans Fichiers</b>." : "Le PDF se télécharge. Pour l’imprimer, ouvre-le."}${durees ? " Tes durées : seulement avec Télécharger." : ""}</p>${b("imprimer", "Imprimer", "go", id)}${b("telecharger", "Télécharger", "sec", id)}</div>`; };
const dureesHtml = () => `<div class="row"><div><h2>Télécharger avec mes durées</h2><p>Copie personnelle, pour toi. « Imprimer » ne les contient jamais.</p></div><button class="sw" data-a="durees" role="switch" aria-checked="${durees}" aria-label="Télécharger avec mes durées"></button></div>`;
const RETARDS = `Retard : plus de ${RETARD} min entre l’heure du Master et le début de la facturation, pas l’heure d’arrivée. À confirmer.`;
// durees : la partie personnelle (total à ta caisse, chronomètre). Absente du PDF sauf si on l'ajoute.
function fichierPdf(x, durees) { const c = B.chiffres(x), dit = lieuJour(x), ligne = g => [g.m === null ? "" : hm(g.m), g.s === null ? "" : hm(g.s), g.nom || "Groupe sans nom", g.no, g.s === null ? "" : String(g.n), ...(durees ? [g.d ? duree(g.d) : ""] : [])];
  const S = [["Passages exigeants", g => g.x], ...B.SECTIONS].map(([titre, f]) => ({ titre, lignes: x.l.filter(f).map(ligne) })).filter(s => s.lignes.length);
  const octets = B.pdf({ titre: durees ? "Bilan du jour, copie personnelle" : "Bilan du jour", sous: dit, entetes: ["Prévu", "Facturé", "Groupe", "Réservation", "Personnes", ...(durees ? ["Durée"] : [])],
    resume: [...S.map(s => [String(s.lignes.length), s.titre]), ...(durees ? [[String(c.personnes), c.personnes > 1 ? "Personnes à cette caisse" : "Personne à cette caisse"], ...(c.moyenne ? [[duree(c.moyenne), "Facturation, en moyenne"]] : [])] : [])],
    sections: S, notes: [RETARDS, ...(x.l.some(g => g.x) ? ["Passage exigeant : noté pour le groupe, jamais pour une personne. Ces groupes sont aussi comptés dans les autres listes."] : []), "Seulement les groupes notés dans Risonatore, sur ce téléphone."], pied: (i, n) => `Risonatore. ${dit}. Page ${i} de ${n}` });
  return new File([octets], `Bilan ${x.jour} ${x.musee}${durees ? " copie personnelle" : ""}.pdf`, { type: "application/pdf" }); }
const bilanDe = id => id ? bilans.find(x => x.id === id) : B.relever(S, S.musee, heure());
async function donnerPdf(x, durees) { const f = fichierPdf(x, durees);
  if (navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } } // refermer la feuille de partage n'est pas une panne
  const u = URL.createObjectURL(f), l = document.createElement("a"); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

// La page « Vérifier » vit dans verif/ : elle emprunte à l'app ses morceaux d'écran
const verif = creerVerif({ S: () => S, page, dessiner, haut, titre, icones: { CAM, PDFI }, retour: SIGNES.retour, lecteur, jour: J.isoJour, avis: avisHtml, dire: t => { avis = t; }, avantLecture: rangerBassin, dessinerFeuille: () => dessinerFeuille(), ouvrir: (n, v) => ouvrir(n, v), fermer: () => fermer() });

// Le « Miroir » vit dans miroir/ : ses traces restent à part de la journée, des bilans et des PDF
const miroir = creerMiroir({ page, dessiner, haut, titre, avis: avisHtml, dire: t => { avis = t; }, dessinerFeuille: () => dessinerFeuille(), ouvrir: (n, v) => ouvrir(n, v), fermer: () => fermer(), heures: () => horaire(heures, S.musee) });

const FEUILLES = { ...verif.feuilles, ...miroir.feuilles,
  musee: () => titre("Ton musée") + MUSEES.map(m => b("musee", `<b>${m}</b>`, "opt", m, m === S.musee ? 'aria-current="true"' : "")).join("") + '<p class="petit">Chaque musée garde sa propre liste de passages.</p>',
  horaire: () => { const { ouvre: o, ferme: f } = horaire(heures, S.musee), choix = (x, y, l, s) => b("horaire", `<b>${l}</b><span>${s}</span>`, "opt", `${x}|${y}`, x === o && y === f ? 'aria-current="true"' : ""), rang = (l, v, moins, plus) => `<div class="row"><div><h2>${l}</h2></div><div class="step">${b("horaire", "−", "", moins, `aria-label="${l} : une heure plus tôt"`)}<span class="n">${v}${NB}h</span>${b("horaire", "+", "", plus, `aria-label="${l} : une heure plus tard"`)}</div></div>`;
    return titre(`Heures d’ouverture, ${S.musee}`) + choix(9, 17, "Hiver", "9 h à 17 h") + choix(9, 18, "Été", "9 h à 18 h") + rang("Ouverture", o, `${o - 1}|${f}`, `${o + 1}|${f}`) + rang("Fermeture", f, `${o}|${f - 1}`, `${o}|${f + 1}`) + '<p class="petit">Pour la courbe du Bassin. Gardé sur ce téléphone, pour ce musée. À changer toi-même quand la saison change.</p>'; },
  bassinaide: () => titre("Comment lire le bassin") + EXPLIQUE,
  types: () => titre("Catégorie du groupe") + typesHtml(cur()),
  musees: () => { const r = cur(), av = avant(r); return titre("Autres musées aujourd’hui") + autres().map(m => `<div class="row"><div><h2>${m}</h2>${r.vis[m] === "?" ? '<p class="koi">Prévu, ordre à préciser</p>' : ""}</div><div class="seg" role="group" aria-label="${m}">${[["", "Non"], ["avant", "Avant"], ["après", "Après"]].map(([v, l]) => b("vis", l, "", `${m}|${v}`, `aria-pressed="${(r.vis[m] || "") === v}"`)).join("")}</div></div>`).join("")
    + `<div class="row"><div><h2>Le groupe se sépare</h2><p>une partie seulement entre ici. La gratuité se calcule sur la réservation entière</p></div><button class="sw" data-a="divise" role="switch" aria-checked="${r.divise}" aria-label="Le groupe se sépare"></button></div><p class="note">${av.length ? "<b>Produits XTRA à choisir dans Galaxy,</b> si le groupe a bien déjà visité un autre musée." : "<b>Pas de XTRA ici</b> tant qu’aucun musée n’a été visité avant."} Le tarif à choisir en XTRA reste à confirmer.</p>`; },
  etat: id => { const g = J.tous(S).find(g => g.id === id), r = F(g), o = [];
    if (r.done && r.done.n !== null) o.push(["rouvrir", "Rouvrir pour corriger", "Revient dans Attendus avec ses nombres, puis tu termines de nouveau"]);
    o.push(["cat", r.type ? "Changer la catégorie" : "Choisir la catégorie", r.type ? `Maintenant : ${TYPES[r.type].nom}` : "Pas encore choisie"]);
    if (r.done || r.abs || r.tm) o.push(["at", "Remettre en attente", "Efface son passage, sa durée ou son absence"]);
    if (r.done && r.done.n !== null) o.push(["exi", r.done.x ? "Retirer « Passage exigeant »" : "Passage exigeant", "Noté pour le groupe, dans l’historique"]);
    if (r.done?.d) o.push(["dur", "Effacer la durée", "Si le chronomètre a tourné trop longtemps"]);
    if (!r.done) o.push(["autre", "Passé à une autre caisse", "Un collègue l’a facturé"]);
    if (!r.done && r.abs !== "np") o.push(["np", "Non présenté", "Le groupe n’est jamais venu"]);
    if (!r.done && r.abs !== "an") o.push(["an", "Annulé", "La réservation a été annulée"]);
    if (g.extra) o.push(["enlever", "Enlever de la liste", "Ajouté par erreur"]);
    return titre(esc(nom(g))) + o.map(([k, x, y]) => b("vers", `<b>${x}</b><span>${y}</span>`, "opt", `${k}|${id}`)).join(""); },
  historique: () => { const R = H.resumer(histo), score = { n: x => x.venus, t: x => x.tards, x: x => x.exigeants }[triH]; R.sort((p, q) => score(q) - score(p) || q.l.length - p.l.length || p.nom.localeCompare(q.nom, "fr"));
    return titre("Historique des groupes") + `<p class="why">Tous les jours et tous les musées notés sur ce téléphone. Une seule visite ne montre pas une habitude.</p>`
      + H.proches(histo, R).map(([p, q]) => `<div class="note"><b>Même groupe ?</b> ${esc(p.nom)} et ${esc(q.nom)}<div class="bt">${b("reunir", "Oui, réunir", "", `${p.cle}|${q.cle}`)}${b("differents", "Non", "", `${p.cle}|${q.cle}`)}</div></div>`).join("")
      + `<div class="seg" style="margin:6px 16px 10px" role="group" aria-label="Ranger">${[["n", "Passages"], ["t", "Retards"], ["x", "Exigeants"]].map(([v, l]) => b("histri", l, "", v, `aria-pressed="${v === triH}"`)).join("")}</div>`
      + (R.map(x => b("f", `<b>${esc(x.nom || "Groupe sans nom")}</b><span>${resume(x)}</span>`, "opt", `passages|${x.cle}`)).join("") || '<p class="petit">Rien encore. Chaque groupe terminé s’ajoutera ici.</p>')
      + `<p class="why">Retard : plus de ${RETARD} min entre l’heure du Master et le début de la facturation. L’app ne connaît pas l’heure d’arrivée : un groupe à l’heure qui a attendu en file peut paraître en retard.</p>${R.length ? b("f", "Effacer tout l’historique", "txt plein", "oubli|*") : ""}`; },
  passages: cle => { const x = H.resumer(histo).find(x => x.cle === cle); if (!x) return titre("Groupe effacé");
    return titre(esc(x.nom)) + `<p class="why">${resume(x)}${x.noms.length > 1 ? `. Aussi écrit : ${x.noms.slice(1).map(esc).join(", ")}` : ""}</p>` + x.l.map(y => `<div class="du"><span><b>${jourDit(y.j)} ${y.j.slice(0, 4)}, ${esc(y.mu)}</b>${y.s === null ? "Non présenté" : `${y.m === null ? "Sans heure prévue" : `Prévu ${hm(y.m)}`}, facturé ${hm(y.s)}, ${pl(y.n, "personne")}${!y.vrai ? ". Noté un autre jour que celui du Master : pas compté dans les retards" : y.m !== null && y.s - y.m > RETARD ? `. <span class="koi">${retardDit(y.s - y.m)}</span>` : ""}`}</span>${y.x ? "<b>Exigeant</b>" : ""}</div>`).join("")
      + `<div class="act">${b("f", "‹ Tous les groupes", "sec", "historique")}</div>${Object.keys(histo.alias).length && x.noms.length > 1 ? b("separer", "Séparer les noms réunis", "txt plein", cle) : ""}${b("f", "Effacer ce groupe de l’historique", "txt plein", `oubli|${cle}`)}`; },
  oubli: c => titre(c === "*" ? "Effacer tout l’historique ?" : "Effacer ce groupe de l’historique ?") + `<p class="petit">Ses passages seront effacés de ce téléphone. On ne pourra pas revenir en arrière. La liste du jour et les bilans ne changent pas.</p><div class="act">${b("f", "Garder", "sec", "historique")}${b("oublier-histo", "Effacer", "go", c)}</div>`,
  neuf: () => titre("Commencer une nouvelle journée ?") + `<p class="petit">La liste du ${jourDit(S.jour)} se vide. Son bilan reste sur ce téléphone, dans « Bilans précédents ». Tu peux aussi l’imprimer ou le télécharger tout de suite.</p>${Object.values(S.g).some(J.trace) ? b("f", "Imprimer ou télécharger le bilan", "sec plein", "bilan") : ""}<div class="act">${b("fermer", "Pas maintenant", "sec")}${b("neuf", "Commencer", "go")}</div>`,
  quitter: () => titre("Abandonner l’import ?") + `<p class="petit">Les pages lues seront oubliées. Ce qui est déjà passé à ta caisse est gardé.</p><div class="act">${b("fermer", "Continuer", "sec")}${b("abandonner", "Abandonner", "go")}</div>`,
  comparer: () => { const r = cur(), c = calc(r), x = avant(r).length, L = [];
    for (const [k, l] of PAR_AGE) if (c.payes[k]) L.push([k, c.payes[k], l, (k === "bb" ? "frais de service" : "payants") + (x && k !== "bb" ? ", XTRA" : "")]); else if (k === "bb" && r.n.bb && !r.frais) L.push(["bb", r.n.bb, l, "gratuits, à enregistrer quand même"]);
    if (c.gratuits) L.push(["free", c.gratuits, "Gratuité groupe", `retirée${c.gratuits > 1 ? "s" : ""} à : ${AGES.filter(([k]) => c.retires[k]).map(([k, , m]) => pl(c.retires[k], m)).join(", ")}`]);
    if (c.profG) L.push(["prof", c.profG, c.profG > 1 ? "Professeurs gratuits" : "Professeur gratuit", "entrée gratuite, parce qu’il y a un groupe"]);
    if (r.aut) L.push(["aut", r.aut, "Gratuité autochtone", "la ligne de Galaxy dépend de l’âge"]);
    if (c.T.hote && r.hote) L.push(["hote", r.hote, `Gratuité ${c.T.hote[2]}`, "entrée gratuite"]);
    if (r.ch) L.push(["ch", r.ch, "Gratuité chauffeur", "entrée gratuite"]);
    if (r.type !== "bp" && r.acc) L.push(["acc", r.acc, "Gratuité accompagnateur", "d’une personne handicapée"]);
    return titre("Pareil dans Galaxy ?") + L.map(([k, q, l, u]) => `<button class="l" data-a="coche" data-v="${k}" aria-pressed="${!!coches[k]}"><span class="q">${q}</span><span><b>${l}</b>${u}</span><i>${coches[k] ? "✓" : ""}</i></button>`).join("")
      + `<div class="tot"><span>${c.T.nom}</span><b>${pl(L.reduce((s, l) => s + l[1], 0), "personne")}</b></div>` + (r.hote || r.ch || (r.type !== "bp" && r.acc) ? `<p class="why">Dans la liste et le bilan, le groupe compte ${pl(J.total(r), "personne")}, sans les guides, moniteurs, chauffeurs et accompagnateurs gratuits.</p>` : "") + (c.tarif ? "" : `<p class="note"><b>Tarif régulier.</b> Il faut ${c.T.seuil} payants pour le tarif de groupe.</p>`)
      + (x ? `<p class="note"><b>Produits XTRA ?</b> Prévu avant ici : ${avant(r).join(", ")}. Règle à confirmer.</p>` : "") + [...c.infos, ...c.doutes].map(d => `<p class="why">${esc(d)}</p>`).join("")
      + (ecart ? '<div class="note" role="status"><b>Regarde d’abord :</b><ul><li>la catégorie du groupe</li><li>la quantité de chaque ligne</li><li>la ligne de gratuité</li></ul></div>' : "") + `<div class="act">${b("ecart", "Pas pareil", "sec")}${b("pareil", cur().done ? "C’est pareil" : "C’est pareil, continuer", "go")}</div>`; },
  bilan: () => { const x = B.relever(S, S.musee, heure()), reste = x.l.filter(g => ["attendu", "retard"].includes(g.e));
    return titre("Bilan du jour") + bilanHtml(x) + (reste.length ? b("cloturer", reste.length > 1 ? `Marquer ces ${reste.length} groupes non présentés` : "Marquer ce groupe non présenté", "sec plein") : "")
      + dureesHtml() + (bilans.length ? b("f", "Bilans précédents", "sec plein", "bilans") : "") + b("f", `${SIGNES.effacer}Vider la liste, nouvelle journée`, "sec plein", "neuf") + pdfHtml(); },
  bilans: () => titre("Bilans précédents") + (bilans.map(x => b("f", `<b>${esc(lieuJour(x))}</b><span>${pl(x.l.filter(g => g.s !== null).length, "groupe")}, ${pl(B.chiffres(x).personnes, "personne")}</span>`, "opt", `ancien|${x.id}`)).join("") || '<p class="petit">Aucun bilan gardé.</p>') + '<p class="why">Gardés sur ce téléphone seulement. Pour une archive durable, enregistre le PDF dans Fichiers.</p>',
  ancien: id => { const x = bilans.find(x => x.id === id); return titre("Bilan") + bilanHtml(x) + dureesHtml() + b("f", "‹ Bilans précédents", "sec plein", "bilans") + b("f", "Effacer ce bilan", "txt plein", `oublibilan|${id}`) + pdfHtml(id); },
  oublibilan: id => titre("Effacer ce bilan ?") + `<p class="petit">${esc(lieuJour(bilans.find(x => x.id === id)))}. Il sera effacé de ce téléphone, sans retour possible. Un PDF déjà enregistré ne change pas.</p><div class="act">${b("f", "Garder", "sec", `ancien|${id}`)}${b("oublibilan", "Effacer", "go", id)}</div>`,
  // l'iPhone ouvre son clavier sur le bas de l'écran : les boutons utiles sont donc en haut
  dictee: () => `<div class="hd dhd"><h2 class="vh">Dictée</h2>${b("fermer", "‹ Retour")}${b("remplir", "Remplir les cases", "go", "", 'id="remplir"')}</div><div style="padding:0 16px"><textarea id="dit" data-i="dit" enterkeyhint="done" aria-label="Ce que tu dictes" placeholder="${cur().type === "sc" ? "50 élèves, 3 professeurs" : "2 aînés, 10 adultes, 15 enfants"}">${esc(dit)}</textarea></div><div class="aide"><p id="aide" aria-live="polite">${aideDit()}</p><span id="zero">${zeroCourt()}</span></div><div id="compris" aria-live="polite">${comprisHtml()}</div>`
};
const nomCase = k => k === "hote" ? TYPES[cur().type].hote[0] : k === "ch" ? "Chauffeur" : k === "aut" ? "Autochtones" : k === "cl" ? "Classes" : k === "acc" ? "Accompagnateur, personne handicapée" : lignes(cur()).find(l => l[0] === k)?.[1];
// Une nouvelle dictée remplace la dernière : ce qu'elle seule avait mis repart, sauf « ajoute… » ou « Garder ». Un nombre corrigé au doigt reste.
const CLES = ["ai", "ad", "et", "en", "bb", "prof", "cl", "aut", "ch", "acc", "hote", "frais"], valeurs = r => Object.fromEntries(CLES.map(k => [k, boite(r, k)[k]])), AJOUT = /ajout|encore|enl[eè]v|retir|(de|en) plus/i;
const deDictee = () => { const r = cur(), d = derniere; return d?.id === S.cur && d.type === r.type && !r.done ? CLES.filter(k => d.mis[k] !== d.avant[k] && boite(r, k)[k] === d.mis[k]) : []; };
function lireDit() { const f = cur(), r = comprendre(dit, f.type, Object.fromEntries([...lignes(f).map(l => l[0]), "aut", "hote", "ch", "acc"].map(k => [k, boite(f, k)[k]]))), q = { ...r.q }, reste = []; for (const c of r.choix) { const v = choisis[c.texte]; if (v === undefined) reste.push(c); else if (c.cles) { delete q[c.cles[1 - c.cles.indexOf(v)]]; q[v] = c.n; } else q[c.cle] = v; } for (const x of r.inconnus) if (choisis[x.texte]) q[choisis[x.texte]] = (q[choisis[x.texte]] || 0) + x.n;
  const entendus = q.cl === undefined ? r.entendus : [...r.entendus, "Classes : pas besoin de les compter. S’il y a un groupe, tous les professeurs sont gratuits."]; delete q.cl;
  const vises = [...Object.keys(q), ...reste.flatMap(c => c.cles || [c.cle]), ...(r.frais === undefined ? [] : ["frais"])], partis = Object.keys(q).length && !AJOUT.test(dit) ? deDictee().filter(k => !vises.includes(k)) : [];
  return { ...r, entendus, q, reste, partis }; }
function comprisHtml() {
  const { q, choix, alertes: al, entendus, inconnus, frais, partis } = lireDit(), alertes = [...entendus, ...al.filter(a => !inconnus.some(x => x.alerte === a))], f = cur(), qui = [...lignes(f).map(l => [l[0], l[1]]), ["aut", "Autochtones"]];
  return (alertes.length ? `<div class="note"><ul>${alertes.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : "")
    + inconnus.map(x => `<div class="note"><b>${esc(x.texte)} : pas compris.</b> ${x.probables.length === 1 ? `${x.oreille ? "Ça ressemble à" : "D’après l’ordre, sans doute"} : <b>${nomCase(x.probables[0])}</b>. ` : ""}C’est qui ? Sans réponse, ce n’est pas compté.<div class="bt">${[...qui.filter(([k]) => x.probables.includes(k)), ...qui.filter(([k]) => !x.probables.includes(k))].map(([k, l]) => b("choix", l, "", `${x.texte}|${k}`, `aria-pressed="${choisis[x.texte] === k}"`)).join("")}</div></div>`).join("")
    + choix.map(c => `<div class="note${choisis[c.texte] === undefined ? " question" : ""}"><b>${c.texte}.</b> ${c.question || "Combien en tout ?"}<div class="bt">${c.options.map((o, i) => b("choix", c.noms?.[i] ?? o, "", `${c.texte}|${o}`, `aria-pressed="${choisis[c.texte] === o}"`)).join("")}</div></div>`).join("")
    + `<div class="dit">${Object.entries(q).map(([k, n]) => { const la = boite(f, k)[k]; return `<span><b>${n}</b>${nomCase(k)}${la && la !== n ? ` <small>au lieu de ${la}</small>` : ""}</span>`; }).join("")}${frais === undefined ? "" : `<span>Moins de 5 ans <b>${frais ? "avec" : "sans"}</b> service : ${frais ? "payants" : "gratuits"}</span>`}</div>`
    + (partis.length ? `<div class="note"><b>${gardee ? "Gardé de la dictée d’avant" : "Cette dictée remplace la dernière. Sera enlevé"} :</b> ${partis.map(k => k === "frais" ? "le service des moins de 5 ans" : `${boite(f, k)[k]} ${nomCase(k)}`).join(", ")}.<div class="bt">${b("gardee", gardee ? "Enlever" : "Garder")}</div></div>` : "");
}
// Une seule touche pour tout recommencer, et une pour revenir
const zeroHtml = () => { const r = cur(); return zero?.id === S.cur ? `<div class="fait zero"><span>${zero.mot || "Tout est à 0."}</span>${b("dezero", "Annuler")}</div>` : deDictee().length ? `<div class="deux">${b("refaire", "Refaire la dictée", "sec")}</div>` : ""; };
const zeroCourt = () => { const r = cur(); return zero?.id === S.cur ? b("dezero", "Remettre les nombres", "txt") : J.total(r) || r.ch || r.acc ? b("effacer", "Tout remettre à 0", "txt") : ""; }; // en haut : le clavier cache le bas
function etatRemplir() { const r = lireDit(), n = r.reste.length, x = $("remplir"); x.disabled = !Object.keys(r.q).length && !n; x.textContent = n ? n > 1 ? `Répondre à ${n} questions` : "Répondre à la question" : "Remplir les cases"; }
const aideDit = () => dit.trim() ? b("refaire", "Refaire la dictée", "txt") : "Touche le micro du clavier et parle, ou écris.";
function dessinerFeuille() {
  if (!feuille) return;
  const d = $("feuille"), [n, v] = feuille, y = d.scrollTop; d.classList.toggle("en-haut", n === "dictee");
  if (d.open && n === "dictee" && $("dit")) { $("compris").innerHTML = comprisHtml(); $("zero").innerHTML = zeroCourt(); $("aide").innerHTML = aideDit(); return etatRemplir(); } // ne jamais redessiner le champ : iOS couperait la dictée
  d.innerHTML = FEUILLES[n](v); if (!d.open) d.showModal(); d.scrollTop = y;
  if (n === "dictee") { etatRemplir(); $("dit").focus(); }
}
const ouvrir = (n, v) => { const d = $("feuille"); if (d.open && feuille?.[0] !== n) { d.innerHTML = ""; d.scrollTop = 0; } feuille = [n, v]; dessinerFeuille(); };
const fermer = () => { feuille = null; if ($("feuille").open) $("feuille").close(); };
$("feuille").addEventListener("close", () => { if (!$("feuille").open) feuille = null; });

/* ---- Gestes ---- */
function demarrer() { const r = cur(); for (const x of Object.values(S.g)) if (x !== r && x.tm?.run) J.arreter(x.tm); r.abs = ""; r.tm ??= { acc: 0, run: null, s: maintenant(), e: Date.now() }; r.tm.run ??= Date.now(); }
const QTES = ["n", "prof", "cl", "aut", "ch", "acc", "hote", "frais", "tot"];
const change = () => { zero = null; coches = {}; ecart = false; cur().ok = false; if (!cur().done) demarrer(); };
const pavePour = k => { pave = k; premier = true; dessiner(); $("r-" + k)?.scrollIntoView({ block: "nearest" }); };
function marquer(id, done, abs, txt) { const g = J.tous(S).find(g => g.id === id), r = F(g); retour = { txt: `${nom(g)} : ${txt}`, l: [[`${S.musee}|${id}`, { ...r }]] }; if (done && heure() === null) done.hors = true; Object.assign(r, { done, abs, tm: null, ok: false }); }
const faits = () => Object.values(S.g).filter(J.trace).length;
const jourCible = () => { const iso = J.isoMaster(assemblage().jour), auj = J.isoJour(); return iso ? iso > auj ? iso : auj : S.jour > auj ? S.jour : auj; }; // préparé la veille : la liste attend son jour
function poserMaster(avant = JSON.stringify({ ...S, imp: null, ph: "jour", cur: null })) {
  const o = JSON.parse(avant), remplace = o.groupes.length + o.x.length > 0;
  const r = assemblage(), partiel = r.alertes.some(a => /manquante|absente|numéro lisible/.test(a)), n = J.installer(S, r.groupes, partiel);
  if (n && partiel) avis = "Il manque des pages à ce Master : les groupes déjà dans la liste y sont restés.";
  else if (n) avis = `${pl(n, "groupe")} déjà touché${n > 1 ? "s" : ""} à la caisse, absent${n > 1 ? "s" : ""} de ce Master : gardé${n > 1 ? "s" : ""} dans la liste.`;
  S.jm = J.isoMaster(r.jour); if (autreMaster()) for (const x of Object.values(S.g)) if (x.done) x.done.hors = true;
  S.imp = null; retour = remplace ? { txt: o.jour === S.jour ? "Liste mise à jour" : `Liste du ${jourDit(o.jour)} remplacée`, tout: avant } : null; versListe(); dessiner();
}
const versListe = () => { S.onglet = "calc"; if (!S.imp) S.ph = "jour"; S.cur = null; pave = null; cherche = ""; filtre = "at"; };
const corr = (cle, c) => { S.imp.corr[cle] = { ...S.imp.corr[cle], ...c }; };

const A = { ...verif.actions, ...miroir.actions,
  f: v => { const [n, x] = v.split("|"); pave = null; if (n === "dictee") { dit = ""; choisis = {}; gardee = false; } if (n === "comparer") ecart = false; if (n === "bilan" || n === "ancien") durees = false; dessiner(); ouvrir(n, x); },
  fermer, avis: () => { avis = ""; dessiner(); },
  musee: m => { if (!S.musee) avis = ""; S.musee = m; S.cur = null; retour = null; fermer(); dessiner(); },
  plein: v => { plein = v === "oui"; choisi = null; ecranEntier(plein); ecranBassin(); (plein ? $("sortir-plein") : $("commandes").querySelector('[data-a="plein"]'))?.focus({ preventScroll: true }); },
  tranche: h => { tranche = tranche === +h ? null : +h; ecranBassin(); },
  horaire: v => { const [ouvre, ferme] = v.split("|").map(Number), H = { ...heures, [S.musee]: { ouvre, ferme } }; if (horaire(H, S.musee) !== H[S.musee]) return; heures = H; tranche = null; try { localStorage.setItem("risonatore-heures", JSON.stringify(heures)); } catch { avis = "Le téléphone refuse d’enregistrer les heures du musée."; } dessinerFeuille(); if (page() === "bassin") ecranBassin(); },
  plier: () => { importer = !importer; dessiner(); },
  lumiere: () => { const v = nuit() ? "jour" : "nuit"; lumiere = (v === "nuit") === SOMBRE.matches ? null : v; try { lumiere ? localStorage.setItem("risonatore-lumiere", lumiere) : localStorage.removeItem("risonatore-lumiere"); } catch { /* seulement pour cette fois */ } eclairer(); ecranBassin(); },
  poisson: id => { choisi = choisi === id ? null : id; ecranBassin(); }, son: async () => { const { creerSon } = await import("./bassin/son.mjs"); son ??= creerSon(); sonOn = son(); ecranBassin(); }, "refaire-bassin": () => { moteur = null; ecranBassin(); },
  onglet: v => { if (v === "calc" && page() === "calc" && S.cur) { S.cur = null; pave = null; } S.onglet = v; retour = null; if (!echec) avis = S.musee ? "" : "Choisis d’abord ton musée."; if (v === "master") echec = false; dessiner(); },
  sortir: id => { const g = J.tous(S).find(g => g.id === id), tout = JSON.stringify(S); if (g.extra) S.x = S.x.filter(x => x.id !== id); else { const h = S.groupes.find(x => x.id === id), v = J.visite(h, S.musee); h.visites = h.visites.filter(x => x !== v); if (!h.visites.length) S.groupes = S.groupes.filter(x => x !== h); } delete S.g[`${S.musee}|${id}`]; retour = { txt: `${nom(g)} : retiré de la liste`, tout }; dessiner(); }, liste: () => { avis = ""; retour = null; versListe(); dessiner(); },
  neuf: () => { const { imp, src, ph } = S, garde = lecture() || pdfEtat, tout = JSON.stringify(S), bil = bilans, plein = S.groupes.length || S.x.length; if (!mettreDeCote()) { fermer(); return dessiner(); } S = J.neuve(S.musee); if (garde) Object.assign(S, { imp, src, ph, onglet: "master" }); else file = []; retour = plein && !garde ? { txt: "Nouvelle journée commencée", tout, bil } : null; cherche = ""; filtre = "at"; fermer(); dessiner(); },
  fichier: v => { const i = $(v); i.value = ""; i.click(); },
  "retirer-page": i => { S.imp.pages.splice(+i, 1); dessiner(); }, oublier: n => { file = file.filter(f => f.no !== +n); dessiner(); },
  "quitter-import": () => ouvrir("quitter"), abandonner: () => { importNo++; lecteur.abandonner(); file = []; pdfEtat = null; S.imp = null; S.ph = "debut"; S.onglet = "master"; fermer(); dessiner(); },
  relire: () => { ouverte = null; S.ph = "relire"; file = []; lecteur.ranger(); dessiner(); }, "remettre-retires": () => { for (const c of Object.values(S.imp.corr)) delete c.retire; dessiner(); }, pages: () => { S.ph = "pages"; dessiner(); },
  ouvrir: c => { ouverte = ouverte === c ? "" : c; dessiner(); }, juste: c => { corr(c, { vu: true }); ouverte = null; dessiner(); }, retirer: c => { corr(c, { retire: true }); ouverte = null; dessiner(); },
  installer: () => { const c = jourCible(); if (c === S.jour) poserMaster(); else A["autre-jour"](c); },
  "autre-jour": iso => { const { imp, src, ph } = S, avant = JSON.stringify({ ...S, imp: null, ph: "jour", cur: null }), bil = bilans; fermer(); if (!mettreDeCote()) return dessiner(); S = { ...J.neuve(S.musee, iso), imp, src, ph }; poserMaster(avant); if (retour) retour.bil = bil; }, "meme-jour": () => { S.imp = null; fermer(); versListe(); avis = `Import laissé de côté : la liste du ${jourDit(S.jour)} est intacte.`; dessiner(); },
  tri: v => { S.tri = v; dessiner(); }, filtre: v => { filtre = v === "tous" ? "" : v; remplirListe(J.tous(S).sort((p, q) => (p.m ?? 1e4) - (q.m ?? 1e4)), heure()); },
  groupe: id => { avis = ""; S.cur = id; coches = {}; retour = null; dessiner(); },
  nouveau: () => { avis = ""; let n = Date.now(); while (S.x.some(x => x.id === "x" + n)) n++; const id = "x" + n; S.x.push({ id, nom: "", no: "", musee: S.musee }); S.cur = id; S.onglet = "calc"; coches = {}; retour = null; dessiner(); },
  annuler: () => { if (retour.tout) { const ici = page(); S = JSON.parse(retour.tout); if (retour.bil) { bilans = retour.bil; B.garder(localStorage, bilans); } S.onglet = ici; retour = null; avis = ""; return dessiner(); } if (retour.x) S.x.push(retour.x); for (const [k, r] of retour.l) S.g[k] = r; retour = null; dessiner(); },
  remettre: () => { const r = cur(); if (r.done && r.done.n !== null) r.tm = { acc: r.done.d || 0, run: null, s: r.done.s, e: r.done.e, x: r.done.x }; Object.assign(r, { done: null, abs: "", ok: false }); dessiner(); }, // l'heure d'arrivée reste
  type: k => { const r = cur(); if (r.type !== k) { r.main = true; const de = r.type, res = () => { const c = calc(r); return !c.base ? "" : c.tarif ? pl(c.gratuits, "gratuité") : "pas de tarif de groupe"; }, vieux = de && J.total(r) ? res() : ""; avis = "";
      if (r.type === "sc" && r.prof) { avis = `${pl(r.prof, "professeur")} : maintenant compté${r.prof > 1 ? "s" : ""} avec les adultes.`; r.n.ad = Math.min(999, r.n.ad + r.prof); r.avantProf = [r.prof, r.n.ad]; }
      else if (r.hote && !(r.type === "to" && r.hote === 1)) avis = `${pl(r.hote, TYPES[r.type].hote[2])} : ajoute-les à la main s’ils entrent.`;
      r.prof = r.cl = 0; r.type = k; if (k === "sc" && r.avantProf) { const [p, a] = r.avantProf; if (r.n.ad === a) { r.prof = p; r.n.ad = Math.max(0, a - p); avis = `${pl(p, "professeur")} : remis dans leur case.`; } delete r.avantProf; } r.hote = k === "to" ? 1 : 0; if (vieux) { const neuf = res(); avis = `${TYPES[de].nom} devient ${TYPES[k].nom}${neuf ? ` : ${neuf}${neuf === vieux ? ", comme avant" : `. Avant : ${vieux}`}` : ""}.${avis ? " " + avis : ""}${r.done ? " Le groupe est déjà passé : corrige aussi dans Galaxy." : ""}`; }
      if (r.tm || J.total(r)) change(); } fermer(); const vierge = r.tm && !J.total(r); dessiner(); if (vierge) pavePour(premiere(r)); },
  vis: v => { const [m, x] = v.split("|"), r = cur(); if (x) r.vis[m] = x; else delete r.vis[m]; r.ok = false; r.main = true; dessiner(); }, divise: () => { const r = cur(); r.divise = !r.divise; r.tot ||= Math.max(0, ...freres(r).map(x => x.tot || 0)); r.ok = false; r.main = true; dessiner(); },
  moins: k => { const o = boite(cur(), k); if (!o[k]) return; o[k]--; change(); premier = true; dessiner(); }, plus: k => { const o = boite(cur(), k); o[k] = Math.min(999, (o[k] || 0) + 1); change(); premier = true; dessiner(); },
  frais: () => { cur().frais = !cur().frais; change(); dessiner(); }, effacer: () => { const r = cur(), garde = JSON.stringify(Object.fromEntries(QTES.map(k => [k, r[k]]))); Object.assign(r, { n: { ad: 0, ai: 0, et: 0, en: 0, bb: 0 }, prof: 0, cl: 0, aut: 0, ch: 0, acc: 0, hote: r.type === "to" ? 1 : 0, frais: false, tot: 0 }); delete r.avantProf; pave = null; change(); zero = { id: S.cur, garde }; dessiner(); dessinerFeuille(); },
  gardee: () => { gardee = !gardee; dessinerFeuille(); },
  // dans la feuille : vider le texte ; sur la calculatrice : reprendre les nombres d'avant la dictée, puis redicter
  refaire: () => { dit = ""; choisis = {}; gardee = false; if (feuille) { const c = $("dit"); c.blur(); c.value = ""; dessinerFeuille(); return c.focus(); }
    const r = cur(), garde = JSON.stringify(Object.fromEntries(QTES.map(k => [k, r[k]]))); for (const k of deDictee()) boite(r, k)[k] = derniere.avant[k]; pave = null; change(); zero = { id: S.cur, garde, mot: "Dictée annulée." }; dessiner(); ouvrir("dictee"); },
  dezero: () => { const { garde } = zero; Object.assign(cur(), JSON.parse(garde)); change(); dessiner(); dessinerFeuille(); },
  pave: k => { if (pave === k) { pave = null; dessiner(); } else pavePour(k); },
  touche: x => { const r = cur(), o = boite(r, pave), Q = lignes(r).map(l => l[0]);
    if (x === "Fermer") pave = null; else if (x === "Suivant") { const s = Q[Q.indexOf(pave) + 1]; if (s && Q.includes(pave)) return pavePour(s); pave = null; }
    else { o[pave] ||= 0; o[pave] = x === "⌫" ? Math.floor(o[pave] / 10) : premier ? +x : o[pave] > 99 ? o[pave] : o[pave] * 10 + +x; premier = false; change(); } dessiner(); },
  pause: () => { const t = cur().tm; t.run ? J.arreter(t) : demarrer(); dessiner(); },
  etape: e => { const r = cur(); if (e === "Commencer") { demarrer(); J.total(r) ? dessiner() : pavePour(premiere(r)); } else if (e === "Comparer") A.f("comparer");
    else { const t = r.tm; const avantFin = { ...t }; J.arreter(t); marquer(S.cur, { s: t.s, e: t.e, m: maintenant(), n: J.total(r), d: Math.max(1, t.acc), ...(t.x ? { x: true } : {}) }, "", "passé à la caisse"); retour.l[0][1].tm = avantFin; avis = ""; { const g = groupe(), c = calc(r); retour.fin = { id: g.id, nom: nom(g), d: r.done.d, quoi: `${pl(r.done.n, "personne")}${c.base ? `, ${pl(c.gratuits, "gratuité")}${c.profG ? ` et ${c.profG > 1 ? `${c.profG} professeurs gratuits` : "1 professeur gratuit"}` : ""}` : ""}. Rien d’autre à faire : le groupe est rangé dans « Passés ».` }; } versListe(); dessiner(); } },
  exigeant: id => { const d = F(J.tous(S).find(g => g.id === id)).done; d.x = !d.x; dessiner(); },
  histri: v => { triH = v; dessinerFeuille(); }, reunir: v => { H.reunir(histo, ...v.split("|")); garder(true); dessinerFeuille(); }, differents: v => { H.differents(histo, ...v.split("|")); garder(true); dessinerFeuille(); }, separer: c => { H.separer(histo, c); garder(true); ouvrir("historique"); },
  imprimer: id => donnerPdf(bilanDe(id), false), telecharger: id => donnerPdf(bilanDe(id), durees), durees: () => { durees = !durees; dessinerFeuille(); }, oublibilan: id => { bilans = bilans.filter(x => x.id !== id); B.garder(localStorage, bilans); ouvrir("bilans"); },
  "oublier-histo": c => { if (c === "*") { histo = H.neuf(); } else H.effacer(histo, c); H.oublier(histo, S); garder(true); ouvrir("historique"); },
  suivant: () => { retour = null; dessiner(); }, coche: k => { coches[k] = !coches[k]; dessinerFeuille(); }, ecart: () => { ecart = true; dessinerFeuille(); $("feuille").scrollTop = 1e6; },
  pareil: () => { const r = cur(); fermer(); if (r.done) { r.done = { ...r.done, m: r.done.m ?? maintenant(), s: r.done.s ?? maintenant(), n: J.total(r) }; versListe(); } else r.ok = true; dessiner(); },
  vers: v => { const [k, id] = v.split("|"); fermer(); if (k === "cat" || k === "rouvrir") { A.groupe(id); return k === "cat" ? cur().type && ouvrir("types") : A.remettre(); } if (k === "enlever") { const x = S.x.find(x => x.id === id), cle = `${S.musee}|${id}`; retour = { txt: `${nom(x)} : enlevé de la liste`, x, l: [[cle, S.g[cle]]] }; S.x = S.x.filter(y => y !== x); delete S.g[cle]; } else if (k === "exi") { const d = F(J.tous(S).find(g => g.id === id)).done; d.x = !d.x; } else if (k === "dur") delete F(J.tous(S).find(g => g.id === id)).done.d; else marquer(id, k === "autre" ? { s: maintenant(), m: maintenant(), n: null } : null, k === "np" || k === "an" ? k : "", { at: "de nouveau attendu", autre: "passé à une autre caisse", np: "non présenté", an: "annulé" }[k]); dessiner(); },
  cloturer: () => { const L = J.tous(S).filter(g => ["attendu", "retard"].includes(etat(g))); retour = { txt: `${pl(L.length, "groupe")} : non présenté${L.length > 1 ? "s" : ""}`, l: L.map(g => [`${S.musee}|${g.id}`, { ...F(g) }]) }; for (const g of L) F(g).abs = "np"; fermer(); dessiner(); $("vue").scrollTop = 0; },
  choix: v => { const i = v.lastIndexOf("|"); const x = v.slice(i + 1); choisis[v.slice(0, i)] = /^\d+$/.test(x) ? +x : x; dessinerFeuille(); },
  remplir: () => { const { q, reste, choix, frais, partis } = lireDit(), r = cur(); if (reste.length) { $("dit").blur(); $("compris").querySelector(".question")?.scrollIntoView({ block: "center" }); return; }
    const avant = valeurs(r), seule = gardee || AJOUT.test(dit); if (!seule) for (const k of deDictee()) avant[k] = derniere.avant[k]; if (!seule) for (const k of partis) boite(r, k)[k] = avant[k];
    for (const c of choix) if (c.cles) for (const k of c.cles) boite(r, k)[k] = 0; for (const [k, n] of Object.entries(q)) boite(r, k)[k] = Math.min(999, n); if (frais !== undefined) r.frais = frais; derniere = { id: S.cur, type: r.type, avant, mis: valeurs(r) }; change(); fermer(); dessiner(); $("vue").scrollTop = 0; },
  preparer: () => preparerHorsLigne(), maj: () => nouvelleVersion?.postMessage("prendre-la-suite")
};
document.addEventListener("click", e => {
  const x = e.target.closest("[data-a]"); if (!x) { if (e.target === $("feuille")) fermer(); return; } if (x.disabled) return;
  const { a, v } = x.dataset, dans = !!x.closest("dialog"); A[a]?.(v);
  if (!x.isConnected && a !== "f") (dans ? $("feuille") : document).querySelector(`[data-a="${a}"]${v !== undefined ? `[data-v="${CSS.escape(v)}"]` : ""}`)?.focus({ preventScroll: true });
});
document.addEventListener("input", e => { const { i, v } = e.target.dataset, val = e.target.value;
  if (e.target.id === "q") { cherche = val; remplirListe(J.tous(S).sort((p, q) => (p.m ?? 1e4) - (q.m ?? 1e4)), heure()); $("vue").scrollTop = 0; return; }
  if (!i) return;
  if (i === "dit") { dit = val; return dessinerFeuille(); }
  if (i === "no" || i === "xno") e.target.value = val.replace(/\D/g, "");
  if (i === "site") { const c = S.imp.corr[v] || {}, de = String(c.site ?? null), m = { ...c.m }; if (de in m) { const h = m[de]; delete m[de]; m[val || "null"] = h; } corr(v, { site: val || undefined, m }); return dessiner(); } // l'heure corrigée suit le musée
  if (i === "nom" || i === "no") corr(v, { [i]: e.target.value });
  else if (i === "m") { const m = /^(\d\d):(\d\d)/.exec(val), g = assemblage().groupes.find(g => g.cle === v), s = String((J.visite(g, S.musee) || g.visites[0]).site); corr(v, { m: { ...S.imp.corr[v]?.m, [s]: m ? +m[1] * 60 + +m[2] : null } }); }
  else { const g = S.x.find(x => x.id === S.cur); g[i === "xno" ? "no" : "nom"] = e.target.value; $("haut").querySelector("h1").textContent = nom(g); $("haut").querySelector("p").textContent = `Imprévu · ${g.no ? "nº " + g.no : "Sans numéro"}`; const d = g.no && J.tous(S).find(x => x.id !== g.id && x.no === g.no); $("double").innerHTML = d ? doubleHtml(d) : ""; }
  garder();
});

// La feuille de dictée tient au-dessus du clavier
const placer = () => document.documentElement.style.setProperty("--vv", `${Math.round(visualViewport.height)}px`);
if (window.visualViewport) { for (const e of ["resize", "scroll"]) visualViewport.addEventListener(e, placer); document.addEventListener("focusin", () => { for (const d of [100, 400, 900]) setTimeout(placer, d); }); placer(); }
document.addEventListener("keydown", e => { if (["dit", "q"].includes(e.target.id) && e.key === "Enter") { e.preventDefault(); e.target.blur(); } }); // ✓ ferme le clavier au lieu d'aller à la ligne

/* ---- Import ---- */
let importNo = 0, photoNo = 0;
function commencerImport(src) { if (!lecture()) { S.imp = { pages: [], corr: {} }; file = []; photoNo = 0; importNo++; } S.src = src; S.ph = "pages"; S.onglet = "master"; rangerBassin(); avis = ""; retour = null; }
$("f-pdf").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  commencerImport("pdf"); const no = importNo; pdfEtat = { i: 1, n: 0 }; dessiner();
  try {
    const P = await lecteur.lireUnPdf(f, (i, n) => { if (no === importNo) { pdfEtat = { i, n }; suivreLecture(); } });
    if (no !== importNo) return;
    pdfEtat = null; S.imp.pages = P.filter(p => p.page).map(p => ({ page: J.alleger(p.page), floue: p.floue }));
    const rates = P.filter(p => !p.page).map(p => p.no);
    if (!S.imp.pages.some(p => p.page.morceaux.some(m => m.no))) { S.imp = null; S.ph = "debut"; avis = "Je ne trouve aucun groupe dans ce PDF. Est-ce bien le Master ?"; echec = page() !== "master"; }
    else { if (rates.length) avis = `Page${rates.length > 1 ? "s" : ""} illisible${rates.length > 1 ? "s" : ""} dans le PDF : ${rates.join(", ")}.`; ouverte = null; S.ph = "relire"; }
  } catch (x) { if (no !== importNo) return; pdfEtat = null; S.imp = null; S.ph = "debut"; avis = x.message; echec = page() !== "master"; }
  lecteur.ranger(); suivreLecture();
});
for (const id of ["f-cam", "f-photos"]) $(id).addEventListener("change", e => {
  const l = [...e.target.files]; if (!l.length) return;
  commencerImport("photo"); const no = importNo; file = file.filter(f => f.etat !== "ratee");
  for (const fichier of l) { const f = { no: ++photoNo, etat: "attente" }; file.push(f); lire(f, fichier, no); }
  dessiner();
});
async function lire(f, fichier, no) {
  const premiere = file.find(x => x.etat === "lit"); if (!premiere) f.etat = "lit";
  try {
    const { page, floue } = await lecteur.lireUnePhoto(fichier);
    if (no !== importNo) return;
    // page reprise : la nouvelle photo remplace l'ancienne, si c'est bien la même feuille
    const p = { page: J.alleger(page), floue }, sont = x => x.page.morceaux.filter(m => m.no), i = p.page.numero === null ? -1 : S.imp.pages.findIndex(x => x.page.numero === p.page.numero);
    if (i >= 0) { const v = sont(S.imp.pages[i]), n = sont(p); if ((!v.length && !n.length) || n.some(m => v.some(o => o.no === m.no || (o.nom && o.nom === m.nom)))) { S.imp.pages.splice(i, 1); avis = `Page ${p.page.numero} reprise : la nouvelle photo remplace l’ancienne.`; } }
    S.imp.pages.push(p); S.imp.pages.sort((p, q) => (p.page.numero ?? 999) - (q.page.numero ?? 999)); file = file.filter(x => x !== f);
  } catch (x) { if (no !== importNo) return; f.etat = "ratee"; f.pourquoi = x.message; }
  const s = file.find(x => x.etat === "attente"); if (s) s.etat = "lit";
  suivreLecture();
}

/* ---- Sans internet, mises à jour, horloge ---- */
const montrerHors = () => { if (!(S.cur && page() === "calc") && !feuille && !document.activeElement?.matches("input, select, textarea")) dessiner(); };
// Une panne se voit : un bouton ne doit jamais sembler mort
window.addEventListener("error", e => { avis = `Quelque chose a coincé (${e.message}). Fais une capture de cet écran, puis réessaie.`; try { dessiner(); } catch { $("vue").innerHTML = avisHtml(); } });
// La copie de l'app existe-t-elle vraiment ? Sinon on la refait : iOS peut vider les réserves.
const attendre = (p, ms) => Promise.race([p, new Promise((_, non) => setTimeout(() => non(new Error("trop long")), ms))]);
async function copiePrete(reparer) {
  if (!("serviceWorker" in navigator)) return false;
  let r = await navigator.serviceWorker.getRegistration();
  if (!r?.active) { if (!reparer) return false; await navigator.serviceWorker.register("sw.js"); r = await attendre(navigator.serviceWorker.ready, 60000); }
  const la = async () => { for (const k of await caches.keys()) if (k.startsWith("risonatore-app-")) { const c = await caches.open(k); if (await c.match("./") && await c.match("app.mjs") && await c.match("lecture/ouvrier.mjs") && await c.match("bassin/bassin.mjs")) return true; } return false; };
  if (await la()) return true; if (!reparer) return false;
  await attendre(new Promise((ok, non) => { const c = new MessageChannel(); c.port1.onmessage = e => e.data ? ok() : non(new Error("copie")); r.active.postMessage("refaire", [c.port2]); }), 60000);
  return la();
}
async function preparerHorsLigne() {
  const tout = async () => await lecteur.pret() && await reserveBassin.pret();
  if (await tout().catch(() => false) && await copiePrete().catch(() => false)) { hors = "pret"; return montrerHors(); }
  hors = 0; montrerHors();
  const dire = p => { hors = p; const e = $("hors"); if (e) e.textContent = `Préparation du mode sans internet : ${Math.round(p * 100)} %. Garde l’app ouverte.`; };
  try { await lecteur.preparer(p => dire(p * .82)); await reserveBassin.preparer(p => dire(.82 + p * .18)); hors = await copiePrete(true) && await tout() ? "pret" : "echec"; } catch { hors = "echec"; }
  montrerHors();
}
if ("serviceWorker" in navigator) {
  const suivre = r => { const vu = w => { if (w && navigator.serviceWorker.controller) { nouvelleVersion = w; montrerHors(); } };
    vu(r.waiting); r.addEventListener("updatefound", () => { const w = r.installing; w.addEventListener("statechange", () => { if (w.state === "installed") vu(w); }); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) r.update().catch(() => {}); }); };
  navigator.serviceWorker.register("sw.js").then(suivre).catch(() => {});
  let avaitGardien = !!navigator.serviceWorker.controller; // au tout premier lancement, pas de rechargement
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (avaitGardien) location.reload(); avaitGardien = true; });
}
navigator.storage?.persist?.().catch(() => {});
setInterval(() => { if (page() === "calc" && !S.cur && !feuille && !document.hidden && $("gl")) remplirListe(J.tous(S).sort((p, q) => (p.m ?? 1e4) - (q.m ?? 1e4)), heure()); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) montrerHors(); });

eclairer();
if (S.ph === "pages" && !S.imp?.pages.length) S.ph = S.groupes.length ? "jour" : "debut"; // l'app a été fermée pendant une lecture
if ((S.ph === "pages" || S.ph === "relire") && !S.imp) S.ph = "debut";
dessiner(); preparerHorsLigne();
