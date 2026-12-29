/* RÈGLES DE CAISSE. À relire chaque janvier.
   « doute » = règle pas encore confirmée : l'app l'affiche « à confirmer ».
   Aucun prix ici : c'est la caisse qui les calcule. */

export const MUSEES = ["Biodôme", "Biosphère", "Insectarium", "Jardin botanique", "Planétarium"];
export const RETARD = 15; // minutes après l'heure du Master (à confirmer)
// Sortie estimée d'un groupe, en minutes. duree : sans rien d'autre au Master (1 h à 1 h 30 selon Saheb) ; trajet : départ avant une activité ailleurs ;
// plancher : séjour minimal d'un groupe très en retard ; loin : au-delà, l'activité suivante ne dit plus quand il sort.
export const HORAIRE = { ouvre: 9, ferme: 17 }; // au départ, changé dans l'app pour chaque musée ; l'été, fermeture à 18 h selon Saheb
export const SEJOUR = { duree: 75, trajet: 15, plancher: 15, loin: 150 };

// Ordre des gratuités : du billet le plus cher au moins cher (à confirmer) : [clé, titre, mot]
export const AGES = [["ad", "Adultes", "adulte"], ["ai", "Aînés", "aîné"], ["et", "Étudiants", "étudiant"], ["en", "Enfants de 5 à 17 ans", "enfant"], ["bb", "Enfants de moins de 5 ans", "enfant de moins de 5 ans"]];
// Ordre à l'écran, choisi par Saheb : du plus âgé au plus jeune. Il ne change rien au calcul.
export const PAR_AGE = ["ai", "ad", "et", "en", "bb"].map(k => AGES.find(a => a[0] === k));

/* « 1 billet gratuit par 21 (ou 11) personnes payantes », dit le document « Gratuités groupes 2025 ». La personne gratuite est-elle comprise dans les 21 ?
   true : oui, 20 payants et la 21e gratuite (avis de Saheb) ; false : non, 21 payants puis 1 gratuite ; null : pas confirmé, l'app calcule comme « oui » et signale quand « non » changerait le résultat. */
export const GRATUIT_COMPRIS = null;
// seuil = payants nécessaires pour le tarif de groupe ; autreSeuil, autresRatios : les autres valeurs possibles, tant que la règle n'est pas confirmée (ratio 0 = aucune gratuité de groupe)
export const TYPES = {
  st: { nom: "Groupe standard", seuil: 15, ratio: 21 },
  sc: { nom: "Scolaire", seuil: 15, ratio: 21, plus: "Professeurs gratuits : 1 par classe. École passée par un tour opérateur : choisis Tour opérateur." },
  to: { nom: "Tour opérateur", seuil: 15, ratio: 21, hote: ["Guides", "1 par autobus", "guide"] },
  cj: { nom: "Camp de jour", seuil: 15, ratio: 21 },
  cv: { nom: "Camp de jour Ville", seuil: 15, autreSeuil: 10, ratio: 11 } /* minimum absent du document 2025 */,
  bp: { nom: "Besoins particuliers", seuil: 10, ratio: 21, autresRatios: [11, 0] /* seuil écrit dans le document 2025, qui ne leur donne pas de gratuité de groupe */, hote: ["Accompagnateurs", "1 par personne handicapée", "accompagnateur"] }
};

/* Les quantités sont les personnes PRÉSENTES. n = { ad, ai, et, en, bb } ; prof et cl (classes) : scolaire seulement ;
   frais : les 0 à 4 ans paient des frais de service (dîner en salle, spectacle) ; divise : le groupe se sépare entre musées. */
export function calculer({ type, n, prof = 0, cl = 0, hote = 0, aut = 0, frais = false, divise = false }) {
  const T = TYPES[type], ecole = type === "sc", doutes = [];
  // Scolaire, règle stricte : 1 professeur gratuit par classe, les autres comptent comme adultes
  const profG = ecole ? Math.min(prof, cl) : 0, profA = ecole ? prof - profG : 0, N = { ...n, ad: n.ad + profA };
  const comptes = AGES.filter(([k]) => k !== "bb" || frais), base = comptes.reduce((s, [k]) => s + N[k], 0);
  const tarif = base >= T.seuil, combien = r => tarif && r ? Math.floor(base / r) : 0, gratuits = combien(GRATUIT_COMPRIS === false ? T.ratio + 1 : T.ratio), payants = base - gratuits;
  let reste = gratuits; const retires = {}, payes = {};
  for (const [k] of comptes) { retires[k] = Math.min(reste, N[k]); reste -= retires[k]; payes[k] = N[k] - retires[k]; }
  const rangs = comptes.filter(([k]) => N[k]);
  if (GRATUIT_COMPRIS === null && combien(T.ratio + 1) !== gratuits) doutes.push(`1 gratuité par ${T.ratio} personnes : la personne gratuite comprise ? Si les ${T.ratio} doivent payer, ce serait ${combien(T.ratio + 1)}. À confirmer.`);
  if (T.autresRatios && [...new Set(T.autresRatios.map(combien))].some(a => a !== gratuits)) doutes.push(`${T.nom} : le document 2025 ne parle pas de gratuité de groupe pour eux. À confirmer.`);
  if (T.autreSeuil && base && tarif !== base >= T.autreSeuil) doutes.push(`${T.nom} : tarif de groupe dès ${T.seuil} payants, ou dès ${T.autreSeuil} ? À confirmer.`);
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
