/* DICTÉE. Une phrase -> des quantités. Règle d'or : ne rien deviner.
   Tout nombre qui n'est pas rattaché à une catégorie est signalé, jamais compté en silence. */

const U = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
const D = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90 };
const NOMS = { ad: "adultes", ai: "aînés", et: "étudiants", en: "enfants", bb: "enfants de moins de 5 ans", prof: "professeurs", cl: "classes", hote: "accompagnateurs ou guides", aut: "autochtones", acc: "accompagnateurs de personnes handicapées", ch: "chauffeurs" };
const MOTS = [[/^adultes?$|^parents?$/, "ad"], [/^aine?e?s?$|^seniors?$|^retraite?e?s?$/, "ai"], [/^etudiante?s?$/, "et"], [/^enfants?$|^eleves?$|^jeunes?$|^ados?$|^adolescente?s?$|^ecolier?e?s?$/, "en"],
  [/^petits?$|^bebes?$|^poupons?$|^bambins?$/, "bb"], [/^profs?$|^professeure?s?$|^enseignante?s?$/, "prof"], [/^classes?$/, "cl"], [/^guides?$/, "guide"], [/^accph$/, "accph"], [/^autochtones?$/, "aut"], [/^educat(eur|rice)s?$/, "educ"], [/^accompagnat(eur|rice)s?$|^accompagnante?s?$/, "acc"], [/^chauffeure?s?$|^conduct(eur|rice)s?$/, "ch"]];

// Mots qui changent le sens des nombres : « 25 chacune », « 3 de plus », « y compris 2 »... On ne calcule pas, on demande les totaux.
const PIEGE = /\b(chacune?s?|chaque|par (classe|groupe|autobus|bus)|(de|en) plus|plus de|moins|r?ajoute[rsz]?|enleve[rsz]?|retire[rsz]?|encore|absente?s?|manquante?s?|manque(nt)?|incluant|inclue?s?|inclut|compris|comprenant|dont|parmi|sauf|excepte|sans compter|pas(?! (de|d)\b)|double|moitie|environ|presque|a peu pres|entre|peut etre|ou)\b/;
// Mots sans effet sur les quantités ; tout autre mot inconnu est signalé
const NEUTRE = /^(d|de|des|du|les|le|la|l|et|avec|puis|plus|il|ils|elles?|y|a|au|aux|j|ai|on|nous|vous|avons|avez|ont|est|sont|sommes|c|ce|ca|fait|cela|euh|hum|bon|bonjour|merci|alors|donc|voila|voici|ok|oui|ans|autres|n|en|tout|total|pis|seule?s?|aussi|ensuite|qui|visitent|visite|entrent|pour|dans|ici|groupes?|personnes?)$/;

// Ce que le micro écrit à la place du bon mot. Corrigé seulement juste après un nombre, et toujours montré à l'écran.
const OREILLE = [["aînés", "ans nee?s?|est nee?s?|et nee?s?|en nee?s?|(?:est|et|en) nez|nee?s?|nez|annees?|annes|enn?ees?|ennes|enes|hain?es?|hann?ee?s?|aisnes?|innee?s?|inn?es?|aimee?s?|aidee?s?|ainsi|zaines?|zenes?|seigneurs?|signors?"],
  ["enfants", "enfin|enfances?|en fants?|infants?"], ["élèves", "(?:et |elle |les |e )?leves?|elevent"], ["adultes", "a dultes?|ah dultes?|adulteres?|adultees?|adulent"], ["étudiants", "etudient|et udiants?|etudiantes? et"],
  ["bébés", "babys?|babies|bb"], ["professeurs", "proff?s?|profess(?:er|eures?|e)|enseignent"], ["classes", "class|classent|clase?s?"], ["guides", "guids?|guident"], ["accompagnateurs", "accompagnent|accompagneurs?"], ["chauffeurs", "chauffent|chauffer?s?|chauffeure?s"],
  ["autochtones", "(?:auto|au|oto|octo|aux to)[ -]?(?:ch?)?ton+e?s?|automnes?|octogones?"]];
const SONNE = new RegExp(`\\b(\\d+|cents?|quatre[- ]vingts?|${[...Object.keys(U), ...Object.keys(D)].join("|")})([ -]+|[.,;] )(${OREILLE.map(([, m]) => m).join("|")})(?![a-z0-9])`, "g");
const NOMBRE_SUIT = new RegExp(`^[ ,]*(\\d|(${[...Object.keys(U), ...Object.keys(D), "cent"].join("|")})\\b)`);
const sansAccent = c => { const x = c.toLowerCase().normalize("NFD")[0]; return x === "’" || x === "'" ? " " : x; };

// Tranches d'âge écrites de travers : « 1017 ans », « 10-17 », « 5 17 ans » pour « 5 à 17 ans » ; « moins de 54 ans » ou « -5 ans » pour « moins de 5 ans ».
const AGE_COLLE = /\b(5017|51017|1017|517|(?:510|10|5)\s?[-/:h.,]\s?17)( ans)\b/g;
const AGE_ENFANT = /\b((?:enfants?|jeunes?|eleves?|ados?) (?:ages?e?s? )?(?:de |entre ))((?:51017|5017|1017|517|(?:510|10|5|cinq|dix)(?: ?[-/:h.,] ?| (?:a |et )?)(?:17|dix[- ]sept))(?: ans)?)(?![a-z0-9])/g;
const AGE_PETIT = /\b((?:(?:enfants?|petits?|jeunes?|bebes?)(?: ages?e?s?)?|\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix) (?:de )?)((?:en )?(?:(?:moins|mois) de (?:5\d{0,2}|cinq|cinquante)(?: (?:ans|en|an|temps|annees?))?|(?:moins|mois|- ?de|-|<) ?(?:5|cinq) (?:ans|en|an|annees?)))(?![a-z0-9])/g;

// Remplace ce que « juger » accepte, en citant les mots tels qu'écrits
function corriger(texte, motif, entendus, juger) {
  const plat = [...texte].map(c => c.length > 1 ? "  " : sansAccent(c)).join(""); // même longueur que le texte
  let sortie = "", fin = 0;
  for (const m of plat.matchAll(motif)) {
    const bout = m.index + m[0].length, r = juger(m, plat.slice(0, m.index), plat.slice(bout)); if (!r) continue;
    const debut = bout - r.mot.length, cite = debut - (r.nombre || "").length - (r.nombre ? m[2].length : 0);
    entendus.push(`« ${texte.slice(cite, bout)} » : compris « ${r.nombre ? r.nombre + " " : ""}${r.bon} ». Corrige si ce n’est pas ça.`);
    sortie += texte.slice(fin, debut) + r.bon; fin = bout;
  }
  return sortie + texte.slice(fin);
}

// L'iPhone met des points et des virgules où l'on respire : « trois enfants, de moins de cinq ans », « de 5. À 17 ans »
const ponctuation = t => t.replace(/\s*[.,;!?…][\s.,;!?…]*(?=[\p{L}\d])/gu, m => (/^\s*,/.test(m) ? "," : /^\s*;/.test(m) ? ";" : ".") + " ") // « 17.années », « 17 . Aînés », « 17… aînés » : une seule forme
  .replace(/(^|[^\p{L}])(de|moins|entre|à|âgée?s?)[.,;]+ ?(?=[\p{L}\d])/giu, "$1$2 ")
  .replace(/(\d|\p{L})[.,;]+ ?(?=(?:ans|à (?:\d+|\p{L}+(?:-\p{L}+)?) ans)(?![\p{L}]))/giu, "$1 ")
  .replace(/(\p{L}|\d)[.,;]+ ?(?=(?:âgée?s? )?(?:de |entre )(?:moins|plus de \d|(?:\d+|\p{L}+) (?:à|et) (?:\d+|\p{L}+(?:-\p{L}+)?) ans))/giu, "$1 ");

function ecouter(texte, entendus) {
  let t = ponctuation(texte.normalize("NFC").replace(/\s+/g, " ").replace(/(?<![\d.,] ?)\b(\d{1,2}) (0\d\d)\b/g, "$1$2"));
  t = corriger(t, AGE_ENFANT, entendus, m => /^(5|cinq) ?(a|-) ?(17|dix[- ]sept)( ans)?$/.test(m[2]) || /^(10|dix) ?(a|-) ?(17|dix[- ]sept) ans$/.test(m[2]) ? null : { mot: m[2], bon: "5 à 17 ans" });
  t = corriger(t, AGE_COLLE, entendus, m => /^(5|10) ?- ?17$/.test(m[1]) ? null : { mot: m[0], bon: "5 à 17 ans" }); // « 10-17 ans » est déjà compris
  t = corriger(t, AGE_PETIT, entendus, m => /^moins de (5|cinq ans|5 ans)$/.test(m[2]) || (/5\d|cinquante/.test(m[2]) && !/^[a-z]+s? /.test(m[1])) ? null : { mot: m[2], bon: "moins de 5 ans" });
  return corriger(t, SONNE, entendus, (m, avant, apres) => {
    const [, nombre, , mot] = m;
    if (MOTS.some(([r]) => r.test(mot))) return null; // déjà un mot connu
    if (/nee?s?$/.test(mot) && /^ (en|avant|apres|le|depuis)\b/.test(apres)) return null; // « 5 nés en 2020 »
    if (/^ann/.test(mot) && /\b(en|de|du|la|le)\s+$/.test(avant)) return null; // « élèves de 6 année »
    if (mot === "enfin" && NOMBRE_SUIT.test(apres)) return null; // « 10, enfin 12 adultes »
    const bon = OREILLE.find(([, r]) => new RegExp(`^(?:${r})$`).test(mot))[0];
    return { mot, nombre, bon: /^(1|une?)$/.test(nombre) ? bon.slice(0, -1) : bon };
  });
}

const ecart = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
const ORDRE = ["ai", "ad", "et", "en", "bb"]; // l'ordre dans lequel Saheb dicte
// Un mot jamais vu : la catégorie dont il se rapproche le plus à l'oreille, s'il n'y en a qu'une. Toujours à confirmer.
const VOISINS = { ai: ["aine", "senior", "retraite"], ad: ["adulte", "parent"], et: ["etudiant", "universitaire"], en: ["enfant", "eleve", "ecolier", "jeune"], bb: ["bebe", "petit", "poupon", "bambin"], prof: ["professeur", "enseignant"], cl: ["classe"], aut: ["autochtone"] };
const oreille = m => m.replace(/ph/g, "f").replace(/qu|k/g, "c").replace(/h/g, "").replace(/e?au/g, "o").replace(/ai|ei/g, "e").replace(/[ae][nm](?=[^aeiouy]|$)/g, "an").replace(/z/g, "s").replace(/y/g, "i").replace(/(.)\1+/g, "$1").replace(/(?:es|ent|e|s|t)$/, "");
function voisin(mot, type) {
  const m = oreille(mot); if (m.length < 3) return null;
  const N = Object.entries(VOISINS).filter(([k]) => type === "sc" || (k !== "prof" && k !== "cl")).map(([k, l]) => [k, Math.min(...l.map(x => { const y = oreille(x), n = ecart(m, y); return n <= (Math.max(m.length, y.length) > 5 ? 2 : 1) ? n / y.length : 9; }))]).sort((a, b) => a[1] - b[1]);
  return N[0][1] < 9 && N[0][1] < N[1][1] ? N[0][0] : null;
}
const NOMS_AGE = { ai: "aînés", bb: "enfants de moins de 5 ans" };
/* sans : catégories tirées d'un âge seul (« 3 de plus de 65 ans »), donc peut-être déjà comptées ailleurs */
function preparer(texte, notes, sans) {
  return texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ")
    .replace(/tout-?\s?petits?/g, "petits").replace(/\b(parents?|adultes?)\s+(?=accompagnat|accompagnant)/g, "").replace(/quatre[- ]vingts?/g, "quatrevingt")
    .replace(/\b(adultes?|aine?e?s?|etudiante?s?|enfants?|eleves?|jeunes?|personnes?|visiteurs?)\s+autochtones?/g, "autochtones").replace(/\bautochtones?\s+(adultes?|aine?e?s?|etudiante?s?|enfants?|eleves?)\b/g, "autochtones")
    .replace(/accompagn\w+\s+((de|d|des|pour|un|une|la|les)\s+)*(personnes?\s+)?((en situation de|avec un|a)\s+)?(handicap\w*|mobilite reduite|en fauteuil( roulant)?)/g, "accph")
    .replace(/\b(enfants?|jeunes?|eleves?)\s+(ages?e?s?\s+)?(de\s+)?(plus de\s+)?(5|cinq)\s+ans(\s+(et|ou)\s+plus)?(?!\s*(et|ou)\s+moins)/g, "$1")
    .replace(/\bsoixante[- ]cinq(?= ans)/g, "65").replace(/\bzero(?= a )/g, "0").replace(/\bcinq(?= a (17|dix[- ]sept))/g, "5").replace(/\bdix[- ]sept(?= ans)/g, "17").replace(/\bdix[- ]huit(?= ans)/g, "18")
    .replace(/\b([a-z]+)(?= ans)/g, m => U[m] ?? m)
    .replace(/\b(petite?s?|gros|grosse|grand|grande)\s+(?=(groupe|classe|camp|ecole|gang)s?\b)/g, "").replace(/\b(un|une|1)\s+(groupe|camp|ecole|autobus|bus)\b(\s+(de|d)\b)?/g, " ")
    .replace(/((enfants?|petits?|jeunes?|bebes?|eleves?|personnes?)\s+)?(ages?e?s?\s+)?(de\s+)?\b(moins de (\d+)\s+ans|(\d+)\s+ans\s+(et|ou)\s+moins)/g, (m, avecNom, _b, _c, _d, _e, x, y) => {
      const max = x ? +x - 1 : +y; if (max > 17) return m;
      if (max === 5) notes.push("« 5 ans et moins » : compté avec les enfants de moins de 5 ans. Un enfant de 5 ans va plutôt avec les 5 à 17 ans.");
      if (max > 5) notes.push(`Moins de ${max + 1} ans : compté avec les enfants de 5 à 17 ans. Les moins de 5 ans ont leur propre case.`);
      if (max <= 5 && !avecNom) sans.add("bb");
      return max <= 5 ? " petits " : " enfants "; })
    .replace(/((adultes?|personnes?)\s+)?(ages?e?s?\s+)?(de\s+)?\b18\s+ans\s+(et|ou)\s+plus/g, " adultes ")
    // tranches d'âge : elles contiennent des nombres qui ne sont pas des quantités
    .replace(/((enfants?|petits?|jeunes?|bebes?|personnes?)\s+)?(ages?e?s?\s+)?(de\s+)?\b((moins de 5|0\s*(a|-)\s*4)(\s+ans)?|4 ans (et|ou) moins)/g, (_, avecNom) => { if (!avecNom) sans.add("bb"); return " petits "; })
    .replace(/((adultes?|aine?e?s?|seniors?|personnes?|gens)\s+)?(ages?e?s?\s+)?(de\s+)?(plus de\s+)?\b65(\s+ans|\s*\+)(\s+(et|ou)\s+plus)?/g, (_, avecNom) => { if (!avecNom) sans.add("ai"); return " aines "; })
    .replace(/((enfants?|jeunes?|eleves?)\s+)?(ages?e?s?\s+)?(de\s+)?\b5\s*(a|-)\s*17(\s+ans)?/g, " enfants ")
    // autres tranches : « 30 enfants de 6 à 12 ans »
    .replace(/((enfants?|petits?|jeunes?|bebes?|eleves?|personnes?|adultes?|etudiante?s?)\s+)?(ages?e?s?\s+)?((de|entre)\s+)?\b(\d+|[a-z]+)(\s+ans)?\s*(a|et|-)\s*(\d+)\s+ans\b/g, (m, _a, qui, _b, _c, _d, x, _e, _f, y) => {
      const min = /^\d+$/.test(x) ? +x : U[x], max = +y;
      if (min === undefined || min >= max || max > 64 || (min < 18 && max > 17)) return m;
      if (min < 5 && max > 4) notes.push(`De ${min} à ${max} ans : compté avec les enfants de 5 à 17 ans. Les moins de 5 ans ont leur propre case.`);
      if (max < 5 && !qui) sans.add("bb");
      return max < 5 ? " petits " : qui && qui[0] !== "p" ? ` ${qui} ` : min > 17 ? " adultes " : " enfants "; })
    .replace(/personnes?\s+agees?/g, " aines ").replace(/petits\s+enfants/g, "petits").replace(/personnes?\s+(?=(adultes?|aine)s?)/g, "");
}

function lexemes(prepare) {
  const brut = prepare.match(/\d+|[a-z]+|[,.;:]/g) || [], out = [];
  for (let i = 0; i < brut.length; i++) {
    const m = brut[i];
    if (/^\d+$/.test(m)) { out.push({ n: +m, dit: m }); continue; }
    // nombre en lettres : cent vingt et un, soixante-quinze, quatre-vingt-douze
    let j = i, total = 0, bloc = null, dernier = 0;
    for (; j < brut.length; j++) {
      const w = brut[j];
      if (w === "et" && dernier >= 20 && dernier <= 60 && /^(un|une|onze)$/.test(brut[j + 1] || "")) continue;
      if (w === "cent" || w === "cents") { if (dernier === 100) break; total += (bloc || 1) * 100; bloc = null; dernier = 100; continue; }
      const v = w === "quatrevingt" ? 80 : D[w] ?? U[w];
      if (v === undefined) break;
      const suite = (dernier >= 20 && dernier <= 90 && v > 0 && v < 10) || ((dernier === 60 || dernier === 80) && v >= 10 && v <= 16) || (dernier === 10 && v >= 7 && v < 10);
      if (bloc !== null && !suite) break;
      bloc = (bloc || 0) + v; dernier = v;
    }
    if (j > i) { out.push({ n: total + (bloc || 0), dit: brut.slice(i, j).join(" ").replace("quatrevingt", "quatre-vingt") }); i = j - 1; continue; }
    if (/^(aucune?|pas)$/.test(m)) { out.push({ n: 0, dit: m }); continue; }
    const c = MOTS.find(([r]) => r.test(m));
    out.push(c ? { c: c[1], dit: m } : /^[,.;:]$/.test(m) ? { p: m } : { w: m });
  }
  return out;
}

// « 18 adultes dont 3 professeurs » : la seule tournure de ce genre qui est claire. Les autres restent refusées (PIEGE).
const HANDICAP = /^[^,.;\d]*(handicap|mobilit[ée] r[ée]duite|fauteuil)/i;
const DONT = new RegExp(`(?<![a-zà-ÿ])(adultes?|a[iî]n[ée]e?s?|[ée]tudiante?s?|enfants?|[ée]l[èe]ves?|jeunes?)[ ,.]+(?:dont|incluant|comprenant|y compris|compris|inclus)(?: les)? ((?:\\d+|${[...Object.keys(U), ...Object.keys(D)].join("|")}) (professeure?s?|profs?|enseignante?s?|guides?|accompagnat(?:eur|rice)s?|autochtones?|chauffeure?s?))(?![a-zà-ÿ])`, "gi"), VERBE = /ajout|encore|enl[eè]v|retir|(de|en) plus/i;

/* type : catégorie du groupe ; deja : quantités déjà entrées, pour « ajoute 5 aînés ».
   Renvoie { q: {clé: nombre}, choix: [{ cle, texte, options }], alertes: [texte], entendus: [mots corrigés], inconnus: [{ n, texte, alerte, probables: [clés] }] } */
export function comprendre(texte, type, deja = null) {
  const entendus = [], dans = {}, t = ecouter(texte, entendus).replace(DONT, (tout, mot, libres, qui, ou) => { // null : pas prévu pour ce groupe, donc refusé plus loin
    const a = /^ad/i.test(mot) ? "ad" : /^a/i.test(mot) ? "ai" : /^[ée]t/i.test(mot) ? type === "sc" ? null : "et" : "en", k = /^(p|e)/i.test(qui) ? type === "sc" && "prof" : /^g/i.test(qui) ? type === "to" && "hote" : /^ac/i.test(qui) ? type === "bp" ? "hote" : HANDICAP.test(texte.slice(ou + tout.length)) && "acc" : /^au/i.test(qui) ? "aut" : "ch";
    if (!a || !k || dans[k] || VERBE.test(texte) || (a !== "ad" && a !== "ai" && (k === "prof" || k === "ch" || (k === "hote" && type === "to")))) return tout;
    dans[k] = a; return `${mot}, ${libres}`; });
  return { ...(Object.keys(dans).length ? { dans } : {}), inconnus: [], ...((deja && ajuster(t, type, deja, entendus)) || analyser(t, type, entendus)), entendus: [...new Set(entendus)] };
}

/* « ajoute 5 aînés », « enlève 2 adultes », « 5 aînés de plus » : le nouveau total est proposé, jamais appliqué seul. */
function ajuster(texte, type, deja, entendus) {
  const plat = [...texte].map(c => c.length > 1 ? "  " : sansAccent(c)).join(""), verbes = [...plat.matchAll(/\b(?:(r?ajoute[rsz]?|encore)|enleve[rsz]?|retire[rsz]?)\b(?: (?:moi|encore|aussi)\b)*/g)], fin = plat.match(/ (?:de|en) plus[ .]*$/);
  if (verbes.length + (fin ? 1 : 0) !== 1) return null;
  const v = verbes[0], signe = !v || v[1] ? 1 : -1, avant = v ? texte.slice(0, v.index) : "", apres = v ? texte.slice(v.index + v[0].length) : texte.slice(0, fin.index);
  const vide = !lexemes(preparer(avant, [], new Set())).some(x => x.c || x.n !== undefined), entends = [], A = analyser(apres, type, entends), B = vide ? { q: {}, choix: [], alertes: [], inconnus: [] } : analyser(avant, type, entends), cles = Object.keys(A.q);
  if (!cles.length || A.choix.length || B.choix.length || (!vide && !Object.keys(B.q).length) || (fin && cles.length > 1)) return null;
  const q = { ...B.q }, choix = [], alertes = [...B.alertes, ...A.alertes];
  for (const k of cles) {
    const la = q[k] ?? deja[k] ?? 0, n = A.q[k];
    if (signe < 0 && n > la) alertes.push(`Enlever ${n} : il y en a seulement ${la} (${NOMS[k]}).`);
    else if (!la) q[k] = n;
    else { delete q[k]; choix.push({ cle: k, texte: `${NOMS[k][0].toUpperCase()}${NOMS[k].slice(1)} : ${la} ${signe > 0 ? "+" : "−"} ${n}`, options: [la + signe * n, signe > 0 ? n : la] }); }
  }
  entendus.push(...entends);
  const frais = A.frais ?? B.frais;
  return { q, choix, alertes: [...new Set(alertes)], ...(frais === undefined ? {} : { frais }), inconnus: [...(B.inconnus || []), ...(A.inconnus || [])] };
}

/* L'iPhone écrit parfois un nombre en morceaux : « 60 10 » ou « 6010 » pour 70, « 4 20 12 » pour 92.
   Renvoie le nombre, ou null si les morceaux ne se disent pas ainsi. */
function recoller(l) {
  const [a, b, ...reste] = l;
  if (b === undefined) return a;
  if (a === 4 && b === 20) return recoller([80, ...reste]);
  if (a % 100 === 0 && a > 0 && a < 1000) { const x = recoller([b, ...reste]); return x !== null && x < 100 && x > 0 ? a + x : null; }
  if (a > 100 && a < 1000) { const x = recoller([a % 100, b, ...reste]); return x !== null && x < 100 ? a - a % 100 + x : null; } // « 160 10 »
  if (a < 10 && b > 100 && b < 1000 && !reste.length) return decoller(a * 1000 + b); // « 1 205 »
  if (a > 1 && a < 10 && b === 100) return recoller([a * 100, ...reste]);
  if ((a === 60 || a === 80) && b === 10 && reste.length === 1 && reste[0] > 6 && reste[0] < 10) return a + 10 + reste[0];
  if (reste.length) return null;
  return ((a === 60 || a === 80) && b > 9 && b < 20) || (a > 10 && a < 90 && a % 10 === 0 && b > 0 && b < 10) ? a + b : null;
}
// Collé en un seul nombre : 6010, 42012, 10020, 16010, 1205. Règle de Saheb : jamais plus de 3 chiffres, donc une seule lecture.
function decoller(n) {
  const t = String(n), m = /^(?:(60|80)(1\d)|4(20)([1-9]|1\d))$/.exec(t); if (m) return m[1] ? +m[1] + +m[2] : 80 + +m[4];
  if (t.length < 4) return null;
  const c = /^([1-9])00([1-9]\d*)$/.exec(t); if (c) { const x = c[2].length < 3 ? +c[2] : c[2] === "420" ? 80 : /^[2-68]0[1-9]$/.test(c[2]) ? +c[2][0] * 10 + +c[2][2] : decoller(c[2]); return x && x < 100 ? c[1] * 100 + x : null; }
  const d = /^([1-9])(?:([2-68]0)([1-9])|(60|80)(1\d))$/.exec(t); return d ? d[1] * 100 + (d[2] ? +d[2] + +d[3] : +d[4] + +d[5]) : null; // 120|5, 160|10
}
/* Seulement quand les morceaux se suivent juste devant leur mot. Deux morceaux peuvent aussi être deux nombres dont un mot s'est perdu : on demande. */
const joli = x => NOMS_AGE[x.c] || NOMS[x.c] || x.dit;
function nombresCasses(l, entendus) {
  const out = [], pause = x => /^[,.;:]$/.test(x?.p || "") || /^(et|h)$/.test(x?.w || "");
  for (let i = 0; i < l.length; i++) {
    if (l[i].n === undefined) { out.push(l[i]); continue; }
    const suite = [i]; let j = i + 1;
    for (;;) { let k = j; while (pause(l[k])) k++; if (l[k]?.n === undefined) break; suite.push(k); j = k + 1; }
    let c = j; while (/^[,.;]$/.test(l[c]?.p || "") || l[c]?.w === "de") c++;
    const morceaux = suite.map(k => l[k].n), dit = suite.map(k => l[k].dit).join(" "), avant = out.filter(x => x.c || x.n !== undefined), seul = !(avant.at(-1)?.c && avant.at(-2)?.n === undefined); // « adultes 60, 10 enfants »
    const n = l[c]?.c && seul ? suite.length > 1 ? recoller(morceaux) : decoller(morceaux[0]) : null;
    if (n !== null && (suite.length > 2 || suite.length === 1)) { entendus.push(`« ${dit} ${joli(l[c])} » : compris ${n}. Corrige si ce n’est pas ça.`); out.push({ n, dit: String(n) }); i = j - 1; }
    else if (n !== null) { out.push({ n, dit, options: [n, morceaux[1]] }); i = j - 1; }
    else if (l[c]?.c && seul && suite.length === 1 && morceaux[0] === 420 && dit === "420") out.push({ n: 80, dit, options: [80, 420] });
    else { for (let k = i; k < j; k++) out.push(l[k]); i = j - 1; }
  }
  return out;
}

const SERVICE = new RegExp(`\\b((?:petits?|bebes?|poupons?|bambins?)(?:[ ,.;]+(?:\\d+|(?:(?:${[...Object.keys(U), ...Object.keys(D), "quatrevingt", "cents?", "et"].join("|")})\\b[ -]?)+))?)[ ,.;]*\\b(avec|sans) (?:(?:le|la|les|l|un|une|du|des|de|frais) )*(?:services?|frais|diners?|repas|spectacles?|salle)\\b(?: (?:a|de) (?:manger|diner)| en salle)?`, "g"); // dîner en salle ou spectacle

// « 31 adultes, moins de 5 ans 4 » : pour les tout-petits, le nombre peut venir après. On le remet devant.
function nombreApres(l) {
  const S = l.filter(x => x.c || x.n !== undefined); if (S.length > 2 && S.length % 2 === 0 && S.every((x, i) => i % 2 ? x.n !== undefined : x.c)) return l; // tout est dans cet ordre
  const pause = x => /^[,.;:]$/.test(x?.p || ""), out = [...l];
  for (let i = 0; i < out.length; i++) {
    if (out[i].c !== "bb") continue;
    let a = i - 1; while (pause(out[a]) || out[a]?.w === "de") a--;
    let j = i + 1; while (pause(out[j])) j++;
    let k = j + 1; while (pause(out[k])) k++;
    if (out[a]?.n !== undefined || out[j]?.n === undefined || (out[k]?.c && out[k].c !== "bb")) continue;
    out.splice(i, j - i + 1, { p: "," }, out[j], out[i]); i += 2;
  }
  return out;
}

function analyser(texte, type, entendus) {
  const notes = [], sans = new Set(), refus = t => ({ q: {}, choix: [], alertes: [t] }), TOTAUX = "Dis plutôt le nombre total de chaque catégorie, par exemple « 50 élèves, 3 professeurs, 2 classes ».";
  let annonce = null; // « 25 en tout » sert à vérifier, pas à compter
  let frais; // « moins de 5 ans avec service » : ils deviennent payants
  const services = new Set(), prepare = preparer(texte, notes, sans).replace(SERVICE, (_, qui, mot) => { services.add(mot === "avec"); return qui + " "; });
  // Confirmé par Saheb : dans un groupe, ils ont tous le service, ou aucun
  if (services.size > 1) return refus("« Avec service » et « sans service » dans le même groupe : c’est l’un ou l’autre pour tous les moins de 5 ans. Redis la phrase."); if (services.size) [frais] = services;
  const net = prepare.replace(/\b(\d+)\s+(personnes?\s+)?(en tout|au total)\b/g, (_, n) => { annonce = +n; return " "; }), piege = net.match(PIEGE);
  if (piege) return refus(`« ${piege[0].trim()} » : je pourrais me tromper. ${TOTAUX}`);
  // « Neuf. Aînés 31 adultes » : un point ou une virgule entre le nombre et son mot est une pause, sauf dans « adultes 10, enfants 15 ».
  const brut = nombresCasses(nombreApres(lexemes(net)), entendus), ordre = brut.filter(x => x.c || x.n !== undefined), direct = ordre.length > 1 && ordre.length % 2 === 0 && ordre.every((x, i) => i % 2 ? x.c : x.n !== undefined);
  const tout = brut.filter((x, i, l) => !(/^[,.;]$/.test(x.p || "") && l[i - 1]?.n !== undefined && l[i + 1]?.c && (direct || ((i < 2 || /^[,.;]$/.test(l[i - 2].p || "") || /^(et|avec|puis)$/.test(l[i - 2].w || "")) && l[i + 2]?.n === undefined && l[i + 2]?.p !== ":"))));
  if (tout.some((x, i) => x.n !== undefined && /^(ont|sont|est|a|etaient|avaient|viennent)$/.test(tout[i + 1]?.w || ""))) return refus(`Une phrase comme « 5 ont plus de 65 ans » peut compter les gens deux fois. ${TOTAUX}`); // « 18 adultes, 5 ont plus de 65 ans »
  const L = tout.filter(x => !NEUTRE.test(x.w || "") || /^(de|avec|et|groupes?|personnes?)$/.test(x.w)), q = {}, choix = [], alertes = [], inconnus = [], vus = {}, casses = [];
  // « adultes 10, enfants 15 » : seulement si toute la phrase suit cet ordre
  const suite = L.filter(x => x.c || x.n !== undefined), inverse = suite.length > 1 && suite.length % 2 === 0 && suite.every((x, i) => i % 2 ? x.n !== undefined : x.c);
  if (inverse && L.some((x, i) => x.c && (x.dit === "classe" || L[i + 1]?.p === "," || L[i + 1]?.w))) return refus("Dis le nombre avant le mot, par exemple « 25 élèves, 2 professeurs, 1 classe »."); // « classe 201, élèves 25 »
  const cle = c => { // où ranger chaque mot selon la catégorie du groupe
    if (c === "accph") return type === "bp" ? "hote" : "acc";
    if (c === "guide" || c === "acc") return (type === "to" && c === "guide") || (type === "bp" && c === "acc") ? "hote" : c === "acc" ? "ad" : null;
    if (c === "educ") return "ad";
    if (c === "prof") return type === "sc" ? "prof" : "ad";
    if (c === "cl") return type === "sc" ? "cl" : null;
    return c;
  };
  const poser = (n, c, dit) => {
    const k = cle(c);
    if (n > 999) return alertes.push(`${n} ${dit} : trop grand. Un nombre a 3 chiffres au maximum.`);
    if (n >= 300) alertes.push(`${n} ${dit} : c’est rare. Vérifie bien le nombre.`);
    if (!k) return alertes.push(c === "cl" ? "Les classes ne comptent que pour un groupe scolaire." : `« ${n} ${dit} » : pas prévu pour cette catégorie de groupe.`);
    if (k === "ad" && c !== "ad") alertes.push(`${n} ${dit} : compté${n > 1 ? "s" : ""} avec les adultes.${/^accompagnat/.test(dit) ? " S’il est là pour une personne handicapée, il est gratuit : utilise plutôt sa case." : ""}`);
    (vus[k] ??= []).push({ n, c });
  };
  const pris = new Set();
  L.forEach((x, i) => {
    if (x.c === undefined) return;
    const pas = inverse ? 1 : -1; let j = i + pas;
    while (L[j] && (L[j].w === "de" || (inverse && L[j].p))) j += pas;
    const v = L[j];
    if (!v || v.n === undefined || pris.has(j)) { alertes.push(`« ${x.dit} » : combien ?`); return; }
    pris.add(j);
    if (v.options) { // « 60 10 adultes » : 70, ou 10 avec un mot perdu ?
      const k = cle(x.c); if (!k) return poser(v.n, x.c, x.dit);
      if (k === "ad" && x.c !== "ad") alertes.push(`${joli(x)[0].toUpperCase()}${joli(x).slice(1)} : comptés avec les adultes.`);
      casses.push({ cle: k, texte: `« ${v.dit} ${joli(x)} »`, options: v.options }); return; }
    // « 3 classes de 20 élèves », « 3 classes 20 élèves » : 20 en tout, ou 20 par classe ?
    let a = j - 1; while (/^(de|avec)$/.test(L[a]?.w || "")) a--;
    const av = !inverse && (x.c === "en" || (x.c === "et" && type === "sc")) && L[a]?.c === "cl" ? L[a - 1]?.n : undefined;
    if (av > 1 && v.n) { choix.push({ cle: x.c, texte: `${av} classes de ${v.n} ${x.c === "et" ? "étudiants" : "élèves"}`, options: [av * v.n, v.n] }); return; }
    poser(v.n, x.c, x.dit);
  });
  L.forEach((x, i) => { if (x.n !== undefined && !pris.has(i) && !(x.n === 0 && x.dit === "pas")) { const s = L[i + 1]; const alerte = `« ${x.dit}${s?.w ? " " + s.w : ""} » : pas compris, donc pas compté.`; alertes.push(alerte);
    if (!x.n || x.n > 999 || /^(de|avec|et|groupes?|personnes?)$/.test(s?.w || "")) return;
    // L'ordre fixe sert d'indice : les catégories possibles entre les deux voisines comprises. La personne confirme toujours.
    const rang = l => { const v = l.find(y => ORDRE.includes(cle(y.c))); return v && ORDRE.indexOf(cle(v.c)); }, avant = rang(L.slice(0, i).reverse()), apres = rang(L.slice(i + 1));
    const probables = avant === undefined && apres === undefined ? [] : ORDRE.filter((k, o) => o > (avant ?? -1) && o < (apres ?? ORDRE.length) && !vus[k]);
    const sonne = s?.w && voisin(s.w, type), k0 = sonne && !vus[sonne] ? sonne : null;
    const nom = `« ${x.dit}${s?.w ? " " + s.w : ""} »`, fois = inconnus.filter(y => y.nom === nom).length; inconnus.push({ n: x.n, nom, texte: nom + (fois ? ` (${fois + 1})` : ""), alerte, probables: k0 ? [k0] : probables, oreille: !!k0 }); } });
  if (casses.some((c, i) => vus[c.cle] || choix.some(d => d.cle === c.cle) || casses.findIndex(d => d.cle === c.cle) < i)) return refus(TOTAUX);
  if (choix.length && (choix.length > 1 || choix.some(c => vus[c.cle]) || (vus.cl || []).length > 1 || L.some((x, i) => x.n !== undefined && !pris.has(i)))) return refus(TOTAUX); // « 2 classes de 25 et 1 classe de 22 »
  if ((vus.cl || []).some(x => x.n > 40)) { alertes.push(`${vus.cl[0].n} classes : est-ce bien le nombre de classes ?`); delete vus.cl; }
  const etranges = L.filter((x, i) => x.w && !NEUTRE.test(x.w) && (inverse || L[i - 1]?.n === undefined)).map(x => `« ${x.w} »`);
  if (etranges.length) alertes.push(`${[...new Set(etranges)].join(", ")} : pas compris. Vérifie bien les nombres.`);
  if (L.some((x, i) => x.w && x.w !== "de" && L[i - 1]?.n > 1 && L[i + 1]?.w === "de" && L[i + 2]?.n !== undefined)) return refus(TOTAUX); // « 2 groupes de 20 élèves »
  for (const [k, l] of Object.entries(vus)) {
    const meme = l.every(x => x.c === l[0].c), somme = l.reduce((s, x) => s + x.n, 0);
    if (l.length > 1 && meme) choix.push({ cle: k, texte: `${NOMS[k]} : ${l.map(x => x.n).join(", puis ")}`, options: [...new Set([somme, l.at(-1).n])] });
    else q[k] = somme;
  }
  // « 18 adultes, 3 de plus de 65 ans » : les 3 sont-ils déjà dans les 18 ?
  for (const [k, dans, mot] of [["ai", "ad", "d’adultes"], ["bb", "en", "d’enfants"]]) if (sans.has(k) && q[k] && q[dans] >= q[k])
    choix.push({ cle: dans, texte: `${q[dans]} ${NOMS[dans]} et ${q[k]} ${NOMS_AGE[k]}`, question: `Combien ${mot}, sans compter les ${NOMS_AGE[k]} ?`, options: [q[dans], q[dans] - q[k]] });
  // à l'école, « étudiants » veut souvent dire « élèves » : deux tarifs différents, donc on demande
  if (type === "sc" && choix.some(c => c.cle === "et")) return refus(TOTAUX);
  if (type === "sc" && q.et && !q.en) choix.push({ cle: "et", cles: ["en", "et"], n: q.et, texte: `${q.et} étudiant${q.et > 1 ? "s" : ""}`, question: "Quel âge ?", options: ["en", "et"], noms: ["5 à 17 ans", "18 ans et plus"] });
  choix.push(...casses);
  for (const c of choix) delete q[c.cle];
  const compte = ["ad", "ai", "et", "en", "bb", "prof", "aut"].reduce((s, k) => s + (q[k] || 0), 0) + choix.reduce((s, c) => s + (c.cles ? c.n : 0), 0);
  if (annonce !== null && choix.every(c => c.cles) && annonce !== compte) alertes.push(`Tu dis ${annonce} en tout, et j’en compte ${compte}.`);
  return { q, choix, alertes: [...new Set([...alertes, ...notes])], inconnus, ...(frais === undefined ? {} : { frais }) };
}
