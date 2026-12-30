/* VÉRIFIER. Le calcul à l'envers : partir d'une preuve de paiement et trouver ce qui n'est pas juste.
   Mêmes règles que la calculatrice (regles.mjs). Une règle pas confirmée donne « à vérifier », jamais « faute ».
   Les prix lus servent seulement à contrôler la lecture (quantité × prix = total) ; ils ne sont ni affichés ni gardés. */
import { AGES, MUSEES, TYPES, calculer } from "./regles.mjs";
import { pl } from "./mots.mjs";

const nu = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Le mot est-il dans le texte, à « k » lettres près ? La lecture d'une photo abîme parfois une lettre.
export function contient(s, mot, k = mot.length > 9 ? 2 : mot.length > 5 ? 1 : 0) {
  let d = Array.from({ length: mot.length + 1 }, (_, i) => i);
  for (const c of s) { const e = [0]; for (let i = 1; i <= mot.length; i++) e[i] = Math.min(d[i] + 1, e[i - 1] + 1, d[i - 1] + (mot[i - 1] === c ? 0 : 1)); if (e[mot.length] <= k) return true; d = e; }
  return false;
}

/* Les sortes de lignes : [clé, nom]. « groupe » = la gratuité du 21e ; les autres gratuités suivent la fonction de la personne. */
export const SORTES = [["ad", "Adulte"], ["ai", "Aîné"], ["et", "Étudiant"], ["en", "Enfant"], ["bb", "0 à 4 ans"], ["groupe", "Gratuité groupe"], ["prof", "Gratuité enseignant"], ["guide", "Gratuité guide"], ["chauf", "Gratuité chauffeur"], ["acc", "Gratuité accompagnateur"], ["aut", "Gratuité autochtone"], ["autre", "Autre gratuité"], ["fam", "Billet famille"], ["serv", "Service, salle de dîner"]];
export const TARIFS = [["TP", "Tarif préférentiel (TP)"], ["TG", "Tarif de groupe (TG)"], ["camp", "Camp de jour"], ["", "Ni TP, ni TG"]];
const AGE = AGES.map(a => a[0]), nomSorte = k => SORTES.find(s => s[0] === k)?.[1];

/* « Visite du Jardin Adulte TP.BU Jardin botanique Visit 12/27/2026 09:00 » -> ce que ça veut dire */
export function lireLibelle(texte) {
  const colle = String(texte || "").replace(/\s+/g, ""), q = /(\d\d)[/.-]?(\d\d)[/.-]?(20\d\d)(\d\d)[:.h]?(\d\d)/.exec(colle), brut = q ? colle.slice(0, q.index) : colle, s = nu(brut).replace(/[^a-z0-9]/g, "");
  const musee = [["biodome", 0], ["biosphere", 1], ["insectarium", 2], ["jardin", 3], ["planetarium", 4]].find(([m]) => contient(s, m, m === "biodome" || m === "jardin" ? 1 : 2));
  const a = (...m) => m.some(x => contient(s, x)), gratuite = /grat/.test(s) || a("gratuite");
  const jeune = /0a?4ans|moinsde5/.test(s) || /0-4/.test(brut); let k = null;
  if (!gratuite && (/fraisd?e?s?service/.test(s) || jeune && /salle|diner|lunch|service/.test(s))) k = "serv"; else if (a("autochtone")) k = "aut"; else if (a("chauffeur") || /chauf/.test(s)) k = "chauf"; else if (a("accompagnateur")) k = "acc";
  else if (gratuite) k = a("groupe") ? "groupe" : /ensei/.test(s) || a("enseignant") ? "prof" : /guide/.test(s) ? "guide" : /autre/.test(s) ? "autre" : null;
  else if (a("famille")) k = "fam"; else if (jeune) k = "bb"; else if (a("adulte")) k = "ad"; else if (/a[il1]ne/.test(s)) k = "ai"; else if (a("etudiant")) k = "et"; else if (a("enfant")) k = "en";
  else if (/salle|diner|lunch|service/.test(s)) k = "serv";
  const petits = k === "serv" && jeune; // « frais de service 0-4 ans » : la quantité est le nombre d'enfants
  return { musee: musee ? MUSEES[musee[1]] : null, k, ...(petits ? { petits } : {}), xtra: contient(s, "xtra"), tarif: /camp/.test(s) ? "camp" : /TP(?![VS])|[IF1l]P[.,]?(?:BU|AG)/.test(brut) ? "TP" : /TG|T6[.,]?(?:BU|AG)/.test(brut) ? "TG" /* selon Saheb ; pas encore vu sur une vraie preuve */ : "", date: q ? `${q[3]}-${q[1]}-${q[2]}` : null, m: q ? +q[4] * 60 + +q[5] : null };
}

const euros = x => Math.round(x * 100);
/* Ce qui cloche dans la lecture elle-même : à régler avant de parler de faute. l.vu : la personne a confirmé la ligne. */
export function doutesLigne(l) {
  if (l.vu) return l.k && l.q !== null && (l.musee || l.k === "serv") ? [] : ["à compléter"];
  const d = [];
  if (!l.k) d.push("sorte de billet"); if (!l.musee && l.k !== "serv") d.push("musée");
  if (l.q === null) d.push("quantité");
  else if (l.prix !== null && l.total !== null && euros(l.prix * l.q) !== euros(l.total)) d.push("quantité");
  else if (l.flou && !(l.prix > 0 && l.total !== null)) d.push("quantité"); // quantité × prix = total prouve la lecture ; pas à 0,00
  if (AGE.includes(l.k) && l.k !== "bb" && l.prix === 0) d.push("sorte de billet");
  return d;
}
/* Le total du papier retrouve-t-il la somme des lignes ? Calculé sur la lecture d'origine (doc.feuilles) : corriger une ligne à l'écran ne prouve pas qu'il n'en manque pas une autre.
   Une feuille se suffit (une preuve par musée), ou se lit avec les suivantes (une preuve de plusieurs pages). null : total pas lu.
   doc.complet : la personne a comparé avec le papier et dit que tout y est. */
export const feuille = p => ({ trou: !!p.trou, lu: p.lignes.some(l => l.total === null) ? null : euros(p.lignes.reduce((x, l) => x + l.total, 0)), montants: p.montants.map(m => Math.abs(euros(m))) });
export function sommeJuste(doc) {
  if (doc.complet || !doc.feuilles?.length) return true;
  let s = 0, M = [];
  for (const f of doc.feuilles) { if (f.lu === null) return M.length || f.montants.length ? false : null; s += f.lu; M.push(...f.montants); if (M.includes(s)) { s = 0; M = []; } }
  return s === 0 && !M.length ? true : M.length ? false : null;
}

/* La catégorie : celle de la calculatrice, sinon le nom du groupe, sinon les billets. cles : les possibles quand on ne sait pas. */
export function categorie(doc, connu = null) {
  if (doc.type) return { type: doc.type, dou: "choisie par toi", cles: [doc.type] };
  if (connu?.type) return { type: connu.type, dou: connu.dou, cles: [connu.type] };
  if (doc.lignes.some(l => l.tarif === "camp")) return { type: null, dou: "billets Camp : de la Ville ou non ?", cles: ["cv", "cj"] };
  if (doc.piste?.sur) return { type: doc.piste.type, dou: "d’après le nom du groupe", cles: [doc.piste.type] };
  if (doc.lignes.some(l => l.tarif === "TP")) return { type: null, dou: "billets TP : un tour ou une école ?", cles: ["to", "sc"] };
  return { type: null, dou: "pas écrite sur le papier", cles: ["st", "sc", "cj", "cv", "bp"] };
}

/* Un musée, un jour = une visite.
   Moins de 5 ans : gratuits et hors du calcul, sauf si le groupe a payé des frais de service (salle de dîner, spectacle) : ils deviennent alors tous des payants.
   Les frais se lisent sur la ligne « 0-4 ans » qui a un prix, ou sur une ligne de service. Payés une seule fois dans la réservation : dans un autre musée, ou pour une salle sans nombre d'enfants, on ne sait pas (v.ailleurs). */
export function visites(doc) {
  const V = new Map(), quand = l => l.date || doc.date || "", S = doc.lignes.filter(l => l.k === "serv" && l.q);
  for (const l of doc.lignes) {
    if (!l.musee || !l.k || l.q === null || !l.q) continue;
    const cle = `${l.date || doc.date || ""}|${l.musee}`; let v = V.get(cle);
    if (!v) V.set(cle, v = { cle, musee: l.musee, date: l.date || doc.date || null, m: null, n: { ad: 0, ai: 0, et: 0, en: 0, bb: 0 }, libres: {}, l: [], heures: {} });
    if (l.m !== null && (v.m === null || l.m < v.m)) v.m = l.m;
    const paie = AGE.includes(l.k) && (l.k !== "bb" || l.prix > 0 || l.frais);
    if (l.k === "serv") continue;
    v.l.push(l);
    if (paie) v.n[l.k] += l.q; else v.libres[l.k] = (v.libres[l.k] || 0) + l.q;
    if (l.k !== "bb" && (paie || l.k === "groupe")) { const h = v.heures[l.m] ??= { P: 0, G: 0 }; h[paie ? "P" : "G"] += l.q; }
  }
  for (const v of V.values()) {
    const seule = [...V.values()].filter(x => x.date === v.date).length === 1, jour = S.filter(l => quand(l) === (v.date || "")), ici = jour.filter(l => l.musee ? l.musee === v.musee : seule); // plusieurs musées et une ligne sans musée : on ne sait pas auquel elle va
    const libres = v.libres.bb || 0, payes = v.n.bb, F = ici.filter(l => l.petits).map(l => l.q), somme = F.reduce((t, q) => t + q, 0), nb = F.includes(libres) ? libres : somme; // seulement les frais marqués « 0-4 ans » : « Salle de dîner, 2 » peut vouloir dire deux salles. Deux services de 10 pour les 10 mêmes enfants : 10
    if (libres && (payes || nb && nb !== libres)) { v.partie = libres; v.memes = payes === libres; if (!payes && nb > libres) v.trop = nb; if (!payes) { v.n.bb = Math.min(nb, libres); v.libres.bb = libres - v.n.bb; } } // une partie seulement a payé, ou les mêmes enfants sur deux lignes : à demander
    else if (nb || payes) { v.n.bb = Math.max(payes, nb); delete v.libres.bb; }
    else if (libres) v.ailleurs = jour.length > 0 || [...V.values()].some(x => x !== v && x.date === v.date && x.l.some(l => l.k === "bb" && (l.prix > 0 || l.frais)));
    else { const q = jour.filter(l => (!l.musee || l.musee === v.musee) && (l.petits || l.q > 1)); if (q.length) v.service = { q: q.reduce((t, l) => t + l.q, 0), petits: q.some(l => l.petits) }; } // des frais, mais aucun enfant de moins de 5 ans sur le papier
    if (v.n.bb) { const h = v.heures[Object.keys(v.heures)[0] ?? v.m] ??= { P: 0, G: 0 }; h.P += v.n.bb; }
  }
  return [...V.values()].map(v => { const age = v.l.filter(l => AGE.includes(l.k)); return { ...v, P: AGE.reduce((s, k) => s + v.n[k], 0), G: v.libres.groupe || 0, age, tarifs: [...new Set(age.filter(l => l.k !== "bb").map(l => l.tarif))], xtra: v.l.some(l => l.xtra), mixte: new Set(v.l.map(l => !!l.xtra)).size > 1 }; }).sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.m ?? 1e4) - (b.m ?? 1e4));
}

/* Le nombre de gratuités de groupe selon la règle, le même que dans la calculatrice. base : payants + gratuits ; P : payants seuls. */
const compter = (k, base, P) => new Set([P >= TYPES[k].seuil ? Math.floor(base / TYPES[k].ratio) : 0]);
const dit = l => l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0];
const auMusee = m => ({ "Biosphère": "à la Biosphère", "Insectarium": "à l’Insectarium" }[m] || `au ${m}`);
const leMusee = m => ({ "Biosphère": "la Biosphère", "Insectarium": "l’Insectarium" }[m] || `le ${m}`);
const nomTarif = t => ({ TP: "tarif préférentiel", TG: "tarif de groupe", camp: "tarif camp de jour", "": "ni TP, ni TG" })[t];

/* connu : ce que l'app sait déjà de cette réservation, ou null
   { type, dou, avant: { musée: [musées prévus avant] }, calc: { musée: fiche de la calculatrice } }
   Rend { points: [{ n: "faute" | "verif" | "oubli" | "info", code, titre, texte }], lecture: [phrases], cat, visites } */
export function verifier(doc, connu = null) {
  const V = visites(doc), cat = categorie(doc, connu), points = [], lecture = [], dire = (n, code, titre, texte) => points.push({ n, code, titre, texte });
  const flous = doc.lignes.filter(l => doutesLigne(l).length);
  if (flous.length) lecture.push(`${pl(flous.length, "ligne")} à relire avec le papier.`);
  const juste = sommeJuste(doc);
  if (juste === false) lecture.push("Les lignes lues ne donnent pas le total du papier : il en manque peut-être une, ou une page."); // l'écran propose « Tout y est »
  if (juste === null && doc.lignes.length) lecture.push("Le total du papier n’a pas été trouvé. S’il y a une autre page, ajoute-la.");
  const trou = !doc.complet && !!doc.feuilles?.some(f => f.trou);
  if (trou) lecture.push("Il y a un vide dans le tableau : une ligne est peut-être cachée. Compte les lignes du papier.");
  if (doc.attente?.length) lecture.push("Une feuille qui ressemble à une autre attend ta réponse.");
  if (V.some(v => v.libres.fam)) lecture.push("Billet famille : l’app ne sait pas combien de personnes il compte.");
  const plusieurs = V.length > 1;
  if (!cat.type && doc.lignes.length) dire("verif", "cat", "Quelle catégorie de groupe ?", "Tout part de là : le minimum de payants, la gratuité et le tarif. Le papier ne le dit pas clairement.");

  // Une partie du groupe seulement ? Nettement moins de monde que dans un autre musée le même jour, deux musées à la même heure, ou dit dans la calculatrice.
  const monde = v => v.P + v.G, separe = v => { const autres = V.filter(x => x !== v && x.date === v.date && monde(x)); return autres.some(x => monde(v) < 0.9 * monde(x) || v.m !== null && x.m === v.m); };
  /* Une réservation = un groupe : la gratuité et le minimum se comptent sur la réservation entière, même si le groupe se sépare (réponse du travail, 29 décembre 2026).
     Une faute seulement si le papier le prouve : les parties refont exactement le groupe vu en entier dans un autre musée. Sinon, on demande. */
  const parties = new Set(), divise = v => !!connu?.calc?.[v.musee]?.divise, attendu = n => cat.cles.map(k => n >= TYPES[k].seuil ? Math.floor(n / TYPES[k].ratio) : 0), somme = Q => Q.reduce((s, v) => s + monde(v), 0), seulJuste = v => cat.cles.every(k => compter(k, monde(v), v.P).has(v.G));
  // Tous les ensembles d'au moins deux musées (cinq musées au plus)
  const ensembles = L => Array.from({ length: 2 ** L.length }, (_, i) => L.filter((_, k) => i >> k & 1)).filter(Q => Q.length > 1);
  const separes = [...new Set(V.map(v => v.date))].flatMap(jour => {
    const L = V.filter(v => v.date === jour && monde(v)), memes = [true, false].map(x => L.filter(v => v.xtra === x)).filter(C => C.length > 1);
    if (L.length === 1) return divise(L[0]) || L[0].xtra && !(monde(L[0]) >= Math.max(...cat.cles.map(k => TYPES[k].seuil)) && seulJuste(L[0])) ? [[L, L]] : [];
    // 1) des visites du même genre (toutes XTRA, ou aucune) refont exactement un groupe vu en entier : c'est prouvé
    const sur = memes.flatMap(ensembles).find(Q => L.some(v => !Q.includes(v) && monde(v) === somme(Q)));
    if (sur) return [[sur, L]];
    // 2) la calculatrice le dit pour l'une d'elles : les autres visites plus petites que la réservation en font partie aussi
    const dit = L.filter(divise), tot = Math.max(0, ...dit.map(v => connu.calc[v.musee].tot || 0));
    if (dit.length) return [[L.filter(v => divise(v) || v.xtra === dit[0].xtra && monde(v) < tot), L]];
    // 3) nettement moins de monde qu'ailleurs, ou deux musées à la même heure
    const p = L.filter(separe); if (p.length) return [[p, L]];
    // 4) musée par musée, le compte est faux, mais il est bon si ces visites sont les parties d'une seule réservation
    const Q = memes.find(C => C.some(v => !seulJuste(v)) && attendu(somme(C)).includes(C.reduce((s, v) => s + v.G, 0))); return Q ? [[Q, L, true]] : [];
  });
  for (const [p, L, demander] of separes) {
    p.forEach(v => parties.add(v));
    const S = p.reduce((s, v) => s + monde(v), 0), P = p.reduce((s, v) => s + v.P, 0), G = S - P, entiers = L.filter(v => !p.includes(v)), tot = Math.max(0, ...p.map(v => connu?.calc?.[v.musee]?.divise && connu.calc[v.musee].tot || 0)), groupe = Math.max(0, ...entiers.map(monde)) || tot;
    const entier = groupe || S, veut = [...new Set(cat.cles.map(k => entier >= TYPES[k].seuil ? Math.floor(entier / TYPES[k].ratio) : 0))].sort((a, b) => a - b), choix = veut.length > 1 ? `${veut.slice(0, -1).join(", ")} ou ${veut.at(-1)}` : `${veut[0]}`, doute = p.some(v => v.libres.bb || v.partie || v.service || v.libres.aut);
    const vu = dit(p.map(v => `${pl(monde(v), "personne")} ${auMusee(v.musee)}, dont ${pl(v.G, "gratuité")}`)), regle = "La gratuité se compte sur la réservation entière, une seule fois, même si le groupe se sépare.", prevu = `Pour ${pl(entier, "personne")} : ${choix} gratuité${veut.at(-1) > 1 ? "s" : ""}.`;
    // le minimum se compte aussi sur l'ensemble
    const mini = Math.min(...cat.cles.map(k => TYPES[k].seuil)), tarif = p.flatMap(v => v.tarifs).find(t => t === "TP" || t === "TG"), min = p.length > 1 && !entiers.length && entier < mini;
    if (min) dire("verif", "seuil", `Groupe séparé : ${pl(entier, "personne")} en tout`, `Il en faut ${mini} pour ${tarif ? `le ${nomTarif(tarif)}` : "un tarif de groupe"}, même en réunissant les musées. Est-ce bien une seule réservation ?`);
    if (!demander && S === entier && p.length > 1 && veut.includes(G) || p.length === 1 && !entiers.length && tot >= S && veut.length === 1 && veut[0] === G) continue; // le compte est bon sur l'ensemble, ou pareil que dans la calculatrice
    if (p.length > 1 && groupe && S === groupe && !doute) dire("faute", "gratuite", `Groupe séparé : ${G} gratuité${G > 1 ? "s" : ""} sur le papier, ${choix} attendue${veut.at(-1) > 1 ? "s" : ""}`, `${vu}. ${prevu} ${regle}`);
    else dire("verif", "separe", `Groupe séparé${p.length === 1 && plusieurs ? ` ${auMusee(p[0].musee)}` : ""} ?`, `${vu}. ${regle} ${groupe || p.length > 1 ? prevu : ""} ${groupe && S > groupe ? `Ici, on en voit ${S}, plus que le groupe : regarde les heures et les quantités.` : groupe && S < groupe ? `Ici, on en voit ${S} : le reste du groupe est-il ailleurs, ou absent ?` : groupe || p.length > 1 ? "Est-ce bien une seule réservation ?" : "Combien de personnes compte la réservation entière ?"}`.replace(/ {2,}/g, " "));
  }

  for (const v of V) {
    const ou = plusieurs ? ` ${auMusee(v.musee)}` : "", base = v.P + v.G, r = connu?.calc?.[v.musee], T = cat.type && TYPES[cat.type];
    if (!base && !v.libres.bb) continue;
    /* 1. Combien de gratuités de groupe ? Le papier donne les payants ET les gratuits : ensemble, ils font le groupe. */
    const petits = v.libres.bb || 0, nombres = plus => new Set(cat.cles.flatMap(k => [...compter(k, base + plus, v.P + plus)])), avecFrais = nombres(petits), possibles = nombres(0);
    const parHeure = Object.values(v.heures).reduce((s, h) => s + Math.floor((h.P + h.G) / 21), 0), aut = v.libres.aut || 0;
    const compte = `${pl(v.P, "payant")}${v.n.bb ? ` (dont ${v.n.bb} de moins de 5 ans, avec frais de service)` : ""} et ${pl(v.G, "gratuité")} : ${pl(base, "personne")}.`;
    const part = parties.has(v); // groupe séparé : la gratuité et le minimum sont comptés plus haut, sur la réservation entière
    if (part) { /* déjà dit */ }
    else if (possibles.size > 1 || !possibles.has(v.G)) {
      const titre = `Gratuité de groupe${ou} : ${v.G} sur le papier`, moniteurs = [1, 2, 3, 4, 5].find(m => m <= v.G && compter("cv", base - m, v.P).has(v.G - m)); // moniteur du camp de la Ville inscrit en « Gratuité Groupe » : sa gratuité n'est pas confirmée
      if (!possibles.has(v.G)) {
        const n = Object.keys(v.heures).length > 1 && parHeure === v.G ? "Le groupe est passé en plusieurs heures, et le compte est bon seulement si ce sont des réservations différentes. Une seule réservation se compte en entier." : aut && cat.cles.some(k => compter(k, base + aut, v.P + aut).has(v.G)) ? "Le compte est bon seulement si on ajoute les autochtones au groupe. Règle à confirmer." : cat.cles[0] === "cv" && moniteurs ? `Le compte est bon si ${moniteurs > 1 ? `${moniteurs} de ces gratuités sont celles de moniteurs` : "une de ces gratuités est celle d’un moniteur"} du camp. À confirmer.` : v.partie ? "Le compte dépend des frais de service des moins de 5 ans : règle d’abord ce point." : petits && avecFrais.has(v.G) ? `Le compte est bon seulement si les ${petits} enfants de moins de 5 ans ont payé des frais de service. Ces frais ne se voient pas ${plusieurs ? "pour ce musée" : "sur le papier"}.` : "";
        if (n) dire("verif", "gratuite", titre, `${compte} ${n}`);
        else { const p = [...possibles].sort((a, b) => a - b), veut = p.length > 1 ? `${p.slice(0, -1).join(", ")} ou ${p.at(-1)}` : `${p[0]}`;
          dire("faute", "gratuite", `${titre}, ${veut} attendue${p.at(-1) > 1 ? "s" : ""}`, `${compte} ${v.G > p.at(-1) ? `Il y a ${pl(v.G - p.at(-1), "gratuité")} de trop.` : v.G > p[0] ? "Ce nombre n’est juste selon aucune des règles possibles." : `Il manque ${p.length > 1 ? "au moins " : ""}${pl(p[0] - v.G, "gratuité")}.`}${!v.G && doc.feuilles?.length ? " Regarde sur le papier qu’il n’y a vraiment aucune ligne « Gratuité Groupe »." : ""}${T ? ` ${T.nom} : 1 gratuité par ${T.ratio} personnes, dès ${T.seuil} payants.` : ""}${cat.type === "cv" && v.G < p[0] && v.G === Math.floor(base / 21) ? " Ce compte est celui d’un groupe ordinaire, 1 sur 21." : ""}`); }
      } else dire("verif", "gratuite", titre, `${compte} Ça peut être juste pour : ${dit(cat.cles.filter(k => compter(k, base, v.P).has(v.G)).map(k => TYPES[k].nom))}. Choisis la catégorie du groupe pour savoir.`);
    }
    if (!part && aut && possibles.has(v.G) && ![...new Set(cat.cles.flatMap(k => [...compter(k, base + aut, v.P + aut)]))].includes(v.G)) dire("verif", "gratuite", `${pl(aut, "autochtone")}${ou} : compté${aut > 1 ? "s" : ""} dans le groupe ?`, `Sans ${aut > 1 ? "les" : "le"} compter, la gratuité est juste. En ${aut > 1 ? "les" : "le"} comptant, ils seraient ${base + aut} et ce nombre changerait. Règle à confirmer.`);
    /* 2. Assez de payants pour un tarif de groupe ? */
    const seuils = cat.cles.map(k => TYPES[k].seuil), haut = T ? Math.max(...seuils) : Math.min(...seuils);
    // TP ou TG écrit sur des billets, et trop peu de monde : la catégorie ne va pas avec le nombre. Certain seulement si rien d'autre ne peut faire monter le compte.
    const profs1 = base < Math.min(...seuils) && (!T || cat.type === "sc") && v.libres.prof || 0, roles = [...(profs1 ? [] : ["prof"]), "guide", "acc", "chauf", "autre"].reduce((s, k) => s + (v.libres[k] || 0), 0), gratuits = roles && base < Math.min(...seuils) ? ` ${roles > 1 ? `Les ${roles} gratuits` : "La personne gratuite"} ne compte${roles > 1 ? "nt" : ""} pas pour atteindre le minimum.` : "", profs = profs1 && base + profs1 >= Math.min(...seuils) ? profs1 : 0, enseignant = profs ? ` ${profs > 1 ? "Si les professeurs payaient comme des adultes, ils seraient" : "Si le professeur payait comme un adulte, ils seraient"} ${base + profs} : le tarif de groupe serait possible, sans gratuité de professeur.` : profs1 ? ` Sans groupe, ${profs1 > 1 ? "les professeurs paient comme des adultes" : "le professeur paie comme un adulte"}.` : "";
    // pas tranché au travail : le moniteur du camp de la Ville et l'éducateur de CPE comptent-ils ? Et sans catégorie, un groupe à besoins particuliers se contente de 10.
    const petite = !!(doc.piste?.petite || connu?.petite), fonction = ["prof", "guide", "autre"].reduce((s, k) => s + (v.libres[k] || 0), 0), horsRegle = (cat.type === "cv" || petite) && fonction && base + fonction >= Math.min(...seuils), inconnue = !T && base >= TYPES.bp.seuil;
    const ecrit = v.tarifs.find(t => t === "TP" || t === "TG"), doute = petits || v.partie || v.service || aut || profs || horsRegle || inconnue || v.xtra || V.some(x => x !== v && x.date === v.date), bas = Math.min(...(ecrit === "TP" && !T ? [TYPES.to.seuil] : seuils));
    if (part) { /* déjà dit : une seule question */ } else if (ecrit && base < bas) dire(doute ? "verif" : "faute", "seuil", `${nomTarif(ecrit).replace(/^./, c => c.toUpperCase())} à ${pl(base, "payant")}${ou}`, `Il faut ${bas} payants pour ce tarif : à ${base}, c’est le tarif régulier, sans gratuité.${gratuits}${enseignant} ${doute ? "À vérifier : " + (petits || v.partie || v.service ? "commence par les frais de service. S’ils n’ont pas été payés, par exemple parce que le dîner a été annulé, c’est une faute." : aut ? "des autochtones étaient là, et on ne sait pas encore s’ils comptent." : profs ? "ce cas n’est pas encore confirmé au travail." : horsRegle ? `on ne sait pas encore si ${cat.type === "cv" ? "les moniteurs du camp" : "les éducateurs de la petite enfance"} sont gratuits ou comptés.` : inconnue ? `choisis d’abord la catégorie. Un groupe à besoins particuliers a droit au tarif dès ${TYPES.bp.seuil}.` : "le groupe a visité un autre musée le même jour, il s’est peut-être séparé.") : "Le groupe est peut-être venu moins nombreux que réservé."}`);
    else if (base < haut) dire("verif", "seuil", base ? `Seulement ${pl(base, "payant")}${ou}` : `Aucun payant${ou}`, `Le tarif de groupe en demande ${[...new Set(seuils)].sort((a, b) => a - b).join(" ou ")}${new Set(seuils).size > 1 ? ", selon la catégorie ou une règle à confirmer" : ""}. ${(petits || v.partie) && v.P + (v.libres.bb || 0) >= Math.min(...seuils) ? "La réponse sur les frais de service peut tout changer : commence par elle." : "Si le groupe est venu moins nombreux que réservé, il sort du tarif de groupe ou du tarif préférentiel : c’est alors le tarif régulier."}${gratuits}${enseignant}${profs ? " À confirmer." : ""}`);
    /* Les moins de 5 ans : oublier qu'ils paient des frais de service fausse le tarif de groupe et la gratuité */
    const seuilBas = Math.min(...seuils);
    if (v.memes) dire("verif", "frais", `Moins de 5 ans${ou} : ${v.partie} avec frais de service, ${v.partie} sans`, `Si ce sont les mêmes enfants sur deux lignes, le groupe en a ${v.partie}, et c’est ce que l’app a compté. Sinon, il y en a ${2 * v.partie}, et tous devraient payer les frais.`);
    else if (v.trop) dire("verif", "frais", `${v.trop} frais de service pour ${pl(v.partie, "enfant")} de moins de 5 ans${ou}`, "Combien étaient-ils vraiment ? Avec ces frais, ils comptent tous comme payants.");
    else if (v.partie) dire("verif", "frais", `Frais de service pour une partie des moins de 5 ans${ou}`, "Dans un même groupe, ils les paient tous ou aucun.");
    else if (v.service) dire(v.service.petits ? "verif" : "info", "frais", `Frais de service, mais aucun enfant de moins de 5 ans${ou}`, "Si des enfants de moins de 5 ans ont payé ces frais, ils comptent comme payants, pour le tarif de groupe et la gratuité. Combien étaient-ils ?");
    else if (petits) { const change = v.P < seuilBas && v.P + petits >= seuilBas || ![...avecFrais].every(x => possibles.has(x)), G = [...avecFrais].sort((a, b) => a - b), indice = r?.frais && r.n.bb ? "Dans la calculatrice, tu avais noté des frais payés. " : connu?.repas ? "Le Master prévoit un dîner. " : v.ailleurs ? "Il y a des frais de service sur cette preuve. " : v.musee === "Planétarium" ? "Un spectacle au Planétarium entraîne aussi ces frais. " : "";
      if ((possibles.has(v.G) || !avecFrais.has(v.G))) dire(change || connu?.repas || r?.frais ? "verif" : "info", "frais", `Frais de service pour les moins de 5 ans${ou} ?`, `Pas de frais lus pour ${pl(petits, "enfant")} de moins de 5 ans. ${indice}À vérifier en premier : avec une salle de dîner ou un spectacle payé, le groupe compte ${pl(base + petits, "personne")} au lieu de ${base}, ${v.P + petits < seuilBas ? "sans atteindre le tarif de groupe" : `avec le tarif de groupe et ${G.length > 1 ? `${G.slice(0, -1).join(", ")} ou ${G.at(-1)}` : G[0]} gratuité${G.at(-1) > 1 ? "s" : ""}`}.`); }
    else if (v.n.bb && v.P >= seuilBas && v.P > v.n.bb && v.P - v.n.bb < seuilBas && v.tarifs.includes("")) dire(possibles.has(v.G) ? "info" : "verif", "frais", `Tarif de groupe grâce aux moins de 5 ans${ou}`, `Avec leurs frais de service, le groupe compte ${pl(v.P, "payant")} : les autres billets doivent être au tarif de groupe, pas au tarif régulier. L’app n’y a lu ni TP, ni TG.`);
    /* 3. À qui la gratuité a été donnée. Le papier ne le dit pas ; la calculatrice, oui. */
    const meme = r && !r.divise && doc.lignes.length && calcule(r);
    if (meme) {
      const ecarts = AGES.filter(([k]) => (meme.payes[k] || 0) !== v.n[k]).map(([k, t]) => `${k === "bb" ? "moins de 5 ans payants" : t.toLowerCase()} : ${v.n[k]} sur le papier, ${meme.payes[k] || 0} dans la calculatrice`);
      if (ecarts.length) { const deplace = meme.base === base && meme.gratuits === v.G; dire("verif", deplace ? "quia" : "calcul", deplace ? `Gratuité donnée au mauvais billet${ou} ?` : `Pas pareil que la calculatrice${ou}`, `${ecarts.join(" ; ")}.${deplace ? " La gratuité va d’abord aux adultes, puis aux aînés, aux étudiants et aux enfants." : ""}`.replace(/^./, c => c.toUpperCase())); }
    } else if (v.G) {
      const autres = AGES.filter(([k]) => k !== "ad" && v.n[k]);
      if (!v.n.ad && autres.length) dire(cat.type === "sc" ? "info" : "verif", "quia", `Aucun adulte payant${ou}`, `La gratuité va d’abord aux adultes. Y avait-il ${v.G > 1 ? `${v.G} adultes` : "un adulte"} dans ce groupe, ou a-t-elle remplacé un billet moins cher ?`);
      else if (autres.length) dire("info", "quia", `À qui la gratuité${ou} ?`, `Le papier ne le dit pas. Si elle a bien été donnée aux adultes, le groupe avait ${pl(v.n.ad + v.G, "adulte")} en tout, dont ${v.n.ad} payant${v.n.ad > 1 ? "s" : ""}.`);
    }
    /* 4. Le bon tarif pour ce groupe ? */
    if (v.tarifs.length > 1) dire(v.tarifs.includes("TP") ? "faute" : "verif", "tarif", `Deux tarifs mélangés${ou}`, `${v.tarifs.map(t => `${nomTarif(t)} : ${v.age.filter(l => l.tarif === t && l.k !== "bb").map(l => nomSorte(l.k).toLowerCase()).join(", ")}`).join(" ; ")}. Un groupe garde le même tarif pour tous ses billets.`.replace(/^./, c => c.toUpperCase()));
    else if (cat.type && v.tarifs.length) { const t = v.tarifs[0];
      // la catégorie de tarif est choisie aux réservations, pas à la caisse : une remarque, jamais une faute
      const signaler = "Ce choix vient des réservations, pas de la caisse : à leur signaler. La gratuité se calcule pareil.";
      if (["to", "sc"].includes(cat.type) && base >= T.seuil && (t === "TG" || t === "") && !V.some(x => x.date === v.date && x.tarifs.includes("TP"))) dire("info", "tarif", `${T.nom} sans tarif préférentiel${ou}`, `Les tours et les écoles ont d’habitude le TP. ${signaler}`);
      if (!["to", "sc"].includes(cat.type) && t === "TP") dire(cat.type === "cv" ? "verif" : "info", "tarif", `Tarif préférentiel${ou}`, `Le TP est d’habitude pour les tours et les écoles, et ce groupe est noté « ${T.nom} ». ${cat.type === "cv" ? "Un camp de la Ville a ses propres billets." : signaler}`);
      if (cat.type === "cv" && t !== "camp" && t !== "TP") dire("verif", "tarif", `Camp de jour Ville sans billet Camp${ou}`, "Galaxy a des billets Camp. Était-ce le bon tarif ?");
      if (t === "camp" && !["cv", "cj"].includes(cat.type)) dire("verif", "tarif", `Billets Camp${ou}`, `Ce groupe est noté « ${T.nom} ».`); }
    /* 5. Les gratuités de fonction */
    const { prof = 0, guide = 0, acc = 0 } = v.libres;
    if (prof && cat.type === "sc") { if (r?.type === "sc" && !r.divise && r.prof && r.prof !== prof) dire("verif", "prof", `${pl(prof, "professeur")} gratuit${prof > 1 ? "s" : ""}${ou}, ${r.prof} dans la calculatrice`, "Combien étaient-ils vraiment ?"); else if (base >= T.seuil || part) dire("info", "prof", `${pl(prof, "professeur")} gratuit${prof > 1 ? "s" : ""}${ou}`, "C’est normal dans un groupe scolaire. Vérifie seulement leur nombre."); }
    else if (prof && cat.type) dire("verif", "prof", `${pl(prof, "professeur")} gratuit${prof > 1 ? "s" : ""}${ou}`, cat.type === "cv" ? "Si c’est un moniteur du camp, il est gratuit : à confirmer." : cat.type === "to" ? "Une école passée par un tour opérateur n’a pas droit aux professeurs gratuits." : `Cette gratuité est pour les écoles, et ce groupe est noté « ${T.nom} ».`);
    if (cat.type === "to" && !guide) dire("oubli", "guide", `Guide pas inscrit${ou}`, "Il a droit à sa gratuité. Le montant ne change pas, mais son entrée n’est pas comptée.");
    if (cat.type === "bp" && acc > v.P) dire("verif", "acc", `Plus d’accompagnateurs gratuits que de payants${ou}`, "La règle : 1 par personne handicapée.");
  }

  /* La réservation est préparée des mois avant : le papier peut garder un ancien nombre, un musée annulé ou un dîner annulé. L'app ne voit que le papier : elle le montre, la personne compare. */
  const la = V.filter(v => v.P + v.G + (v.libres.bb || 0));
  if (la.length) { const combien = v => pl(v.P + Object.values(v.libres).reduce((s, q) => s + q, 0) - (v.memes ? v.partie : 0), "personne");
    dire("info", "change", "Un changement depuis la réservation ?", `Le papier montre ${dit(la.map(v => `${combien(v)} ${auMusee(v.musee)}`))}. Est-ce bien ${la.length > 1 ? "ce qui a été visité, avec les personnes" : "le nombre de personnes"} vraiment présentes ? ${la.length > 1 ? "Un musée annulé ne se facture pas. " : ""}${la.some(v => v.n.bb) ? "Si le dîner ou le spectacle a été annulé, les moins de 5 ans ne sont plus payants : tout est à recalculer." : ""}`.trim()); }

  /* 6. D'un musée à l'autre, le même jour : XTRA dès le deuxième, et la même catégorie de tarif */
  for (const jour of new Set(V.map(v => v.date))) {
    const L = V.filter(v => v.date === jour && v.P + v.G), divise = L.some(v => parties.has(v) || connu?.calc?.[v.musee]?.divise);
    for (const v of L) if (v.mixte) dire("verif", "xtra", `XTRA sur une partie des billets ${auMusee(v.musee)}`, "Tous les billets d’une même visite devraient être pareils.");
    if (L.length > 1) {
      const sans = L.filter(v => !v.xtra), premier = L[0], ordre = L.every(v => v.m !== null) && new Set(L.map(v => v.m)).size === L.length;
      if (sans.length > 1) for (const v of sans.filter(v => v !== (sans.includes(premier) ? premier : sans[0]))) {
        if (!ordre || divise) dire("verif", "xtra", `Pas de XTRA ${ordre ? auMusee(v.musee) : `sur ${sans.length} musées`}`, divise ? "Le groupe s’est peut-être séparé. Ceux qui ont déjà visité un autre musée ce jour-là devaient être en XTRA." : "Les visites sont à la même heure, ou l’heure n’est pas lue. Si le même groupe a fait les deux, la deuxième visite devait être en XTRA."); else dire("faute", "xtra", `XTRA oublié ${auMusee(v.musee)}`, `Le groupe a visité ${premier.musee === v.musee ? "un autre musée" : leMusee(premier.musee)} avant, le même jour. Dès le deuxième musée, les billets sont en XTRA, moins chers.`);
        if (!ordre) break; }
      if (!sans.length) dire("verif", "xtra", "XTRA partout, même au premier musée", "C’est juste seulement si une autre visite, payée ailleurs, a eu lieu avant.");
      else if (sans.length === 1 && ordre && sans[0] !== premier) dire("verif", "xtra", `XTRA ${auMusee(premier.musee)}, la première visite`, `C’est ${auMusee(sans[0].musee)}, plus tard, que le XTRA était attendu.`);
      const T = L.filter(v => v.tarifs.length === 1), t = [...new Set(T.map(v => v.tarifs[0]))];
      if (t.length > 1) dire(t.every(x => x === "TP" || x === "TG") ? "verif" : "faute", "categorie", "La catégorie change d’un musée à l’autre", `${T.map(v => `${v.musee} : ${nomTarif(v.tarifs[0])}`).join(" ; ")}. Le même groupe garde la même catégorie toute la journée.`);
    } else if (L.length) { const [v] = L, av = connu?.avant?.[v.musee] || [];
      if (!v.xtra && av.length) dire("verif", "xtra", `XTRA oublié ${auMusee(v.musee)} ?`, `Le Master prévoit ${dit(av.map(leMusee))} avant, le même jour. Si le groupe y est allé, ces billets devaient être en XTRA.`);
      if (v.xtra && !av.length) dire("info", "xtra", `Billets XTRA ${auMusee(v.musee)}`, "C’est juste si le groupe a visité un autre musée avant, le même jour.");
      if (!v.xtra && !av.length) dire("info", "xtra", "Un autre musée avant, le même jour ?", "Cette preuve n’en montre qu’un. Si oui, ces billets devaient être en XTRA. Un musée ajouté après celui-ci se facture en XTRA."); }
  }
  const rang = ["faute", "verif", "oubli", "info"], avant = p => p.code === "cat" ? 2 : p.code === "frais" || p.code === "change" ? 1 : 0; points.sort((a, b) => rang.indexOf(a.n) - rang.indexOf(b.n) || avant(b) - avant(a)); // l'ordre de Saheb : la catégorie, puis les frais de service des moins de 5 ans, puis le reste
  return { points, lecture, cat, visites: V, somme: juste, complet: juste === true && !trou };
}
// Ce que la calculatrice avait trouvé, si le groupe y est vraiment passé
function calcule(r) { if (!r?.type || !Object.values(r.n).some(Boolean)) return null; return calculer(r); }

/* Le verdict en un mot. « relire » passe avant tout : on n'accuse pas sur une lecture douteuse. */
export const verdict = r => r.lecture.length ? "relire" : ["faute", "verif", "oubli"].find(n => r.points.some(p => p.n === n)) || "juste";
export const titreVerdict = (r, v = verdict(r)) => { const n = x => r.points.filter(p => p.n === x).length; return { relire: "À relire d’abord", faute: n("faute") > 1 ? `${n("faute")} fautes trouvées` : "1 faute trouvée", verif: n("verif") > 1 ? `${n("verif")} points à vérifier` : "1 point à vérifier", oubli: "Montant juste, un oubli", juste: "Aucune faute trouvée" }[v]; };

/* ---- Les fautes qui reviennent : on compte les sortes de fautes, jamais les personnes ---- */
export const CLE = "risonatore-verif", CODES = { gratuite: "Nombre de gratuités", quia: "Gratuité au mauvais billet", xtra: "XTRA oublié ou mal placé", categorie: "Catégorie changée entre deux musées", tarif: "Mauvais tarif pour la catégorie", seuil: "Trop peu de payants", separe: "Groupe séparé entre deux musées", frais: "Moins de 5 ans et frais de service", prof: "Professeurs gratuits", guide: "Guide pas inscrit", acc: "Accompagnateurs", calcul: "Différent de la calculatrice" };
export function charger(mem) { try { const L = JSON.parse(mem.getItem(CLE)); return Array.isArray(L) ? L.filter(x => typeof x?.j === "string" && Array.isArray(x.c)) : []; } catch { return []; } }
// Gardé : jour de la vérification, numéro de réservation (pour ne pas compter deux fois), sortes de points. Rien d'autre.
export function noter(L, doc, r, jour) { const x = { j: jour, no: doc.no || "", c: [...new Set(r.points.filter(p => p.n !== "info" && p.code !== "cat").map(p => `${p.n}:${p.code}`))] }; return [...L.filter(y => !x.no || y.no !== x.no), x].slice(-2000); }
export const garder = (mem, L) => { try { mem.setItem(CLE, JSON.stringify(L)); return true; } catch { return false; } };
export function compteur(L, mois) { const M = L.filter(x => x.j.startsWith(mois)), n = {}; for (const x of M) for (const c of x.c) { const [niv, code] = c.split(":"); (n[code] ??= { faute: 0, verif: 0, oubli: 0 })[niv]++; } return { total: M.length, justes: M.filter(x => !x.c.some(c => !c.startsWith("oubli"))).length, l: Object.entries(n).sort((a, b) => b[1].faute - a[1].faute || b[1].verif - a[1].verif) }; }
