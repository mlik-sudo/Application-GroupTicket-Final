/* RÈGLES DE CAISSE. À relire chaque janvier.
   « doute » = règle pas encore confirmée : l'app l'affiche « à confirmer ».
   Aucun prix ici : c'est la caisse qui les calcule. */

export const MUSEES = ["Biodôme", "Biosphère", "Insectarium", "Jardin botanique", "Planétarium"];
export const RETARD = 15; // minutes après l'heure du Master (à confirmer)
// Sortie estimée d'un groupe, en minutes. duree : sans rien d'autre au Master (1 h à 1 h 30 selon Saheb) ; trajet : départ avant une activité ailleurs ;
// plancher : séjour minimal d'un groupe très en retard ; loin : au-delà, l'activité suivante ne dit plus quand il sort.
export const HORAIRE = { ouvre: 9, ferme: 17 }; // au départ, changé dans l'app pour chaque musée ; l'été, fermeture à 18 h selon Saheb
export const SEJOUR = { duree: 75, trajet: 15, plancher: 15, loin: 150 };

// Ordre des gratuités, réglé par Saheb : aux adultes, sinon aux aînés, sinon aux étudiants, sinon aux enfants : [clé, titre, mot]
export const AGES = [["ad", "Adultes", "adulte"], ["ai", "Aînés", "aîné"], ["et", "Étudiants", "étudiant"], ["en", "Enfants de 5 à 17 ans", "enfant"], ["bb", "Enfants de moins de 5 ans", "enfant de moins de 5 ans"]];
// Ordre à l'écran, choisi par Saheb : du plus âgé au plus jeune. Il ne change rien au calcul.
export const PAR_AGE = ["ai", "ad", "et", "en", "bb"].map(k => AGES.find(a => a[0] === k));

// ratio 21 = la 21e personne est gratuite : 20 en tout, aucune ; 21, une ; 42, deux ; 63, trois (réglé par Saheb).
// seuil = payants nécessaires pour le tarif de groupe. Réponses rapportées du travail par Saheb le 29 décembre 2026 : camp de la Ville, besoins particuliers, enseignants, groupe séparé.
export const TYPES = {
  st: { nom: "Groupe standard", seuil: 15, ratio: 21 },
  sc: { nom: "Scolaire", seuil: 15, ratio: 21, plus: "Professeurs gratuits, s’il y a un groupe. École passée par un tour opérateur : choisis Tour opérateur." },
  to: { nom: "Tour opérateur", seuil: 15, ratio: 21, hote: ["Guides", "1 par autobus", "guide"] },
  cj: { nom: "Camp de jour", seuil: 15, ratio: 21 },
  cv: { nom: "Camp de jour Ville", seuil: 10, ratio: 11, hote: ["Moniteurs", "à confirmer", "moniteur"] /* gratuits selon Saheb, absents du document : à confirmer */ },
  bp: { nom: "Besoins particuliers", seuil: 10, ratio: 21, hote: ["Accompagnateurs", "1 par personne handicapée", "accompagnateur"] }
};

/* Les quantités sont les personnes PRÉSENTES. n = { ad, ai, et, en, bb } ; prof : scolaire seulement ;
   frais : les 0 à 4 ans paient des frais de service (dîner en salle, spectacle).
   divise : une partie du groupe seulement entre ici ; tot : les payants de la réservation entière. Une réservation = un groupe : minimum et gratuité se comptent dessus, une seule fois.
   deja : les gratuités de cette réservation déjà données dans un autre musée. */
export function calculer({ type, n, prof = 0, hote = 0, aut = 0, frais = false, divise = false, tot = 0, deja = 0 }) {
  const T = TYPES[type], comptes = AGES.filter(([k]) => k !== "bb" || frais), P = type === "sc" ? prof : 0, doutes = [], infos = [];
  const eleves = comptes.reduce((s, [k]) => s + n[k], 0), manque = divise && (tot || 0) < eleves + (eleves ? 0 : 1), entier = divise && !manque ? tot : eleves;
  // Enseignants : on demande combien ils sont, et ils sont tous gratuits s'il y a un groupe (coutume, sans compter les classes). Sans groupe, ils paient comme des adultes.
  const groupe = entier >= T.seuil, profG = groupe ? P : 0, profA = P - profG, N = { ...n, ad: n.ad + profA }, base = eleves + profA, compte = entier + profA;
  // 14 élèves et 1 professeur : s'il paie, ils sont 15. Raisonnement de Saheb, pas confirmé au travail : une possibilité, jamais une certitude.
  const profPaie = !groupe && profA > 0 && compte >= T.seuil, tarif = groupe || profPaie, toutes = tarif ? Math.floor(compte / T.ratio) : 0, gratuits = Math.max(0, Math.min(base, toutes - deja)), payants = base - gratuits;
  let reste = gratuits; const retires = {}, payes = {};
  for (const [k] of comptes) { retires[k] = Math.min(reste, N[k]); reste -= retires[k]; payes[k] = N[k] - retires[k]; }
  if (profPaie) doutes.push(`Sans ${profA > 1 ? "les professeurs" : "le professeur"}, il y a ${entier} payant${entier > 1 ? "s" : ""} : pas assez pour un groupe. ${profA > 1 ? "S’ils paient comme des adultes" : "S’il paie comme un adulte"}, ça fait ${compte} : tarif de groupe possible, sans gratuité de professeur. À confirmer${profA > 1 ? ", surtout avec plusieurs professeurs" : ""}.`);
  if (divise && !manque && toutes) infos.push(`Groupe séparé : ${toutes > 1 ? `${toutes} gratuités` : "1 gratuité"} pour toute la réservation (${entier} personnes), une seule fois, pas dans chaque musée.${deja ? ` Déjà ${deja > 1 ? "données" : "donnée"} dans un autre musée : ${Math.min(deja, toutes)}.` : ""}`);
  if (type === "bp" && hote > base) doutes.push("Il y a plus d’accompagnateurs gratuits que de personnes : 1 seul par personne handicapée.");
  if (type === "cv" && hote) doutes.push("Moniteurs : gratuits, et pas comptés pour la gratuité de groupe. À confirmer.");
  // Autochtones : toujours gratuits, hors du calcul en attendant la réponse de Saheb
  if (aut) doutes.push(`Autochtones : gratuits, et pas comptés pour les gratuités ni pour le minimum de ${T.seuil}. À confirmer.`);
  return { T, base, payants, tarif, gratuits, retires, payes, profG, profA, profPaie, manque, entier, toutes, doutes, infos };
}

const nu = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Éducateurs des tout-petits : leur règle est à vérifier par Saheb. En attendant, ce sont des adultes, ni guides ni professeurs.
export const petiteEnfance = nom => /\bcpe\b|petite enfance|garderie/.test(nu(nom));
/* Catégorie d'après le nom. « sur » : mot clair ; sinon la personne choisit, « pistes » d'abord. */
export function deviner(nom) {
  const t = nu(nom), to = /\bvoyages?\b|\btours?\b|tourist|\btravel/.test(t), sc = /\becoles?\b|\bcolleges?\b|\bschools?\b|\bcegep\b|universit|scolaire/.test(t), peutEtre = /academi|classe/.test(t), camp = /\bcamps?\b|\bcdj\b/.test(t), garde = petiteEnfance(nom) || /service de garde/.test(t);
  if (/residence|habitation|chsld|(troisieme|3e|3eme|bel) age|\baine?e?s\b/.test(t)) return { type: null, sur: false, pistes: ["st"] };
  if (petiteEnfance(nom) && !camp) return { type: null, sur: false, pistes: ["st"], petite: true };
  if (to && !sc && !camp && !garde) return { type: "to", sur: true, pistes: ["to"] };
  if (sc && !to && !camp && !garde) return { type: "sc", sur: true, pistes: ["sc"] };
  return { type: null, sur: false, pistes: [...(camp ? ["cj", "cv"] : []), ...(to ? ["to"] : []), ...(sc || garde || peutEtre ? ["sc"] : []), ...(garde ? ["st"] : [])] };
}
