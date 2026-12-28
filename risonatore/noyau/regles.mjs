/* RÈGLES DE CAISSE. À relire chaque janvier.
   « doute » = règle pas encore confirmée : l'app l'affiche « à confirmer ».
   Aucun prix ici : c'est la caisse qui les calcule. */

export const MUSEES = ["Biodôme", "Biosphère", "Insectarium", "Jardin botanique", "Planétarium"];
export const RETARD = 15; // minutes après l'heure du Master (à confirmer)

// Ordre des gratuités : du billet le plus cher au moins cher (à confirmer) : [clé, titre, mot]
export const AGES = [["ad", "Adultes", "adulte"], ["ai", "Aînés", "aîné"], ["et", "Étudiants", "étudiant"], ["en", "Enfants de 5 à 17 ans", "enfant"], ["bb", "Enfants de moins de 5 ans", "enfant de moins de 5 ans"]];
// Ordre à l'écran, choisi par Saheb : du plus âgé au plus jeune. Il ne change rien au calcul.
export const PAR_AGE = ["ai", "ad", "et", "en", "bb"].map(k => AGES.find(a => a[0] === k));

// ratio 21 = 20 payants + 1 gratuité ; seuil = payants nécessaires pour le tarif de groupe
export const TYPES = {
  st: { nom: "Groupe standard", seuil: 15, ratio: 21 },
  sc: { nom: "Scolaire", seuil: 15, ratio: 21, plus: "Professeurs gratuits : 1 par classe. École passée par un tour opérateur : choisis Tour opérateur." },
  to: { nom: "Tour opérateur", seuil: 15, ratio: 21, hote: ["Guides", "1 par autobus", "guide"] },
  cj: { nom: "Camp de jour", seuil: 15, ratio: 21 },
  cv: { nom: "Camp de jour Ville", seuil: 15, ratio: 11, autreRatio: 10 },
  bp: { nom: "Besoins particuliers", seuil: 10, ratio: 21, hote: ["Accompagnateurs", "1 par personne handicapée", "accompagnateur"] }
};

/* Les quantités sont les personnes PRÉSENTES. n = { ad, ai, et, en, bb } ; prof et cl (classes) : scolaire seulement ;
   frais : les 0 à 4 ans paient des frais de service (dîner en salle, spectacle) ; divise : le groupe se sépare entre musées. */
// Le responsable annonce parfois un nombre qui comprend déjà des entrées gratuites : « 18 adultes », dont 3 professeurs ; « 25 adultes », dont 5 autochtones.
// r.dans[k] = l'âge où elles se cachent ; absent = à part. LIBRES : celles du groupe. lieux : les âges possibles, adultes d'abord.
export const LIBRES = r => ["prof", "hote", "aut", "ch", "acc"].filter(k => r[k] && (k === "prof" ? r.type === "sc" : k === "hote" ? TYPES[r.type]?.hote : k !== "acc" || r.type !== "bp"));
export const lieux = (r, k) => (k === "aut" || k === "acc" || (k === "hote" && r.type === "bp") ? ["ad", "ai", "et", "en", "bb"] : ["ad", "ai"]).filter(a => r.n[a]);
export const lieu = (r, k) => { const L = r.dans?.[k] ? lieux(r, k) : []; return L.includes(r.dans?.[k]) ? r.dans[k] : L[0] || null; };
export const incluses = (r, a) => LIBRES(r).filter(k => lieu(r, k) === a);
export const net = r => Object.fromEntries(Object.entries(r.n).map(([a, x]) => [a, Math.max(0, x - incluses(r, a).reduce((s, k) => s + r[k], 0))])); // les âges sans ces entrées gratuites

export function calculer(r) {
  const { type, prof = 0, cl = 0, hote = 0, aut = 0, frais = false, divise = false } = r, n = net(r);
  const T = TYPES[type], ecole = type === "sc", doutes = [];
  for (const [a, , mot] of AGES) { const x = incluses(r, a).reduce((s, k) => s + r[k], 0); if (x > r.n[a]) doutes.push(`Plus d’entrées gratuites incluses (${x}) que de personnes annoncées (${r.n[a]}, « ${mot} ») : vérifie les nombres.`); }
  // Scolaire, règle stricte : 1 professeur gratuit par classe, les autres comptent comme adultes
  const profG = ecole ? Math.min(prof, cl) : 0, profA = ecole ? prof - profG : 0, N = { ...n, ad: n.ad + profA };
  const comptes = AGES.filter(([k]) => k !== "bb" || frais), base = comptes.reduce((s, [k]) => s + N[k], 0);
  const tarif = base >= T.seuil, combien = r => tarif ? Math.floor(base / r) : 0, gratuits = combien(T.ratio), payants = base - gratuits;
  let reste = gratuits; const retires = {}, payes = {};
  for (const [k] of comptes) { retires[k] = Math.min(reste, N[k]); reste -= retires[k]; payes[k] = N[k] - retires[k]; }
  const rangs = comptes.filter(([k]) => N[k]);
  if (T.autreRatio) { const a = combien(T.autreRatio); doutes.push(`Camp de jour Ville : 1 gratuité par ${T.ratio} personnes, ou par ${T.autreRatio} ? ${a === gratuits ? "Ici, le résultat est le même." : `Par ${T.autreRatio}, ce serait ${a}.`}`); }
  if (gratuits && rangs.length > 1) doutes.push("Gratuités données d’abord aux adultes, puis aux aînés : ordre à confirmer.");
  if (tarif && payants < T.seuil) doutes.push(`Une fois la gratuité retirée, il reste ${payants} payants sur ${T.seuil} : à confirmer.`);
  if (type === "bp" && hote > base) doutes.push("Il y a plus d’accompagnateurs gratuits que de personnes : 1 seul par personne handicapée.");
  // Autochtones : toujours gratuits, hors du calcul en attendant la réponse de Saheb
  if (aut) doutes.push(`Autochtones : gratuits, et pas comptés pour les gratuités ni pour le minimum de ${T.seuil}. À confirmer.`);
  if (divise) doutes.push("Groupe divisé : gratuités et minimum comptés sur ceux qui entrent ici. À confirmer.");
  if (base && !tarif && profG) doutes.push("Professeur gratuit sans tarif de groupe : à confirmer.");
  return { T, base, payants, tarif, gratuits, retires, payes, profG, profA, classesConnues: !ecole || cl > 0, doutes };
}

const nu = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Éducateurs des tout-petits : leur règle est à vérifier par Saheb. En attendant, ce sont des adultes, ni guides ni professeurs.
export const petiteEnfance = nom => /\bcpe\b|petite enfance|garderie/.test(nu(nom));
/* Catégorie d'après le nom. « sur » : mot clair ; sinon la personne choisit, « pistes » d'abord. */
export function deviner(nom) {
  const t = nu(nom), to = /\bvoyages?\b|\btours?\b|tourist|\btravel/.test(t), sc = /\becoles?\b|\bcolleges?\b|\bschools?\b|\bcegep\b|universit|scolaire/.test(t), peutEtre = /academi|classe/.test(t), camp = /\bcamps?\b|\bcdj\b/.test(t), garde = petiteEnfance(nom) || /service de garde/.test(t);
  if (/residence|habitation|chsld|(troisieme|3e|3eme|bel) age|\baine?e?s\b/.test(t)) return { type: null, sur: false, pistes: ["st"] };
  if (petiteEnfance(nom) && !camp) return { type: null, sur: false, pistes: ["st"] };
  if (to && !sc && !camp && !garde) return { type: "to", sur: true, pistes: ["to"] };
  if (sc && !to && !camp && !garde) return { type: "sc", sur: true, pistes: ["sc"] };
  return { type: null, sur: false, pistes: [...(camp ? ["cj", "cv"] : []), ...(to ? ["to"] : []), ...(sc || garde || peutEtre ? ["sc"] : []), ...(garde ? ["st"] : [])] };
}
