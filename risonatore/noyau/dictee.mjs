/* DICTÉE. Une phrase -> des quantités. Règle d'or : ne rien deviner.
   Tout nombre qui n'est pas rattaché à une catégorie est signalé, jamais compté en silence. */

const U = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
const D = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90 };
const NOMS = { ad: "adultes", ai: "aînés", et: "étudiants", en: "enfants", bb: "petits de 0 à 4 ans", prof: "professeurs", cl: "classes", hote: "accompagnateurs ou guides", ch: "chauffeurs" };
const MOTS = [[/^adultes?$|^parents?$/, "ad"], [/^aine?e?s?$|^seniors?$|^retraite?e?s?$/, "ai"], [/^etudiante?s?$/, "et"], [/^enfants?$|^eleves?$|^jeunes?$|^ados?$|^adolescente?s?$|^ecolier?e?s?$/, "en"],
  [/^petits?$|^bebes?$|^poupons?$|^bambins?$/, "bb"], [/^profs?$|^professeure?s?$|^enseignante?s?$/, "prof"], [/^classes?$/, "cl"], [/^guides?$/, "guide"], [/^accompagnat(eur|rice)s?$|^accompagnante?s?$/, "acc"], [/^chauffeure?s?$|^conduct(eur|rice)s?$/, "ch"]];

// Mots qui changent le sens des nombres : « 25 chacune », « 3 de plus », « y compris 2 »... On ne calcule pas, on demande les totaux.
const PIEGE = /\b(chacune?s?|chaque|par (classe|groupe|autobus|bus)|(de|en) (plus|moins)|moins|r?ajoute[rsz]?|enleve[rsz]?|retire[rsz]?|encore|absente?s?|manquante?s?|manque(nt)?|incluant|inclue?s?|inclut|compris|comprenant|dont|parmi|sauf|excepte|sans compter|pas \d+|double|moitie|environ|presque|a peu pres|entre|peut etre|ou)\b/;
// Mots sans effet sur les quantités ; tout autre mot inconnu est signalé
const NEUTRE = /^(d|de|des|du|les|le|la|l|et|avec|puis|plus|il|ils|elles?|y|a|au|aux|j|ai|on|nous|vous|avons|avez|ont|est|sont|sommes|c|ce|ca|fait|cela|euh|hum|bon|bonjour|merci|alors|donc|voila|voici|ok|oui|ans|autres|n|en|tout|total|aussi|ensuite|qui|visitent|visite|entrent|pour|dans|ici|groupes?|personnes?)$/;

function preparer(texte) {
  return texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ")
    .replace(/tout-?\s?petits?/g, "petits").replace(/quatre[- ]vingts?/g, "quatrevingt")
    .replace(/\bsoixante[- ]cinq(?= ans)/g, "65").replace(/\bzero(?= a )/g, "0").replace(/\bcinq(?= ans| a (17|dix[- ]sept))/g, "5").replace(/\bquatre(?= ans)/g, "4").replace(/\bdix[- ]sept(?= ans)/g, "17")
    // tranches d'âge : elles contiennent des nombres qui ne sont pas des quantités
    .replace(/((enfants?|petits?|jeunes?|bebes?|personnes?)\s+)?(ages?e?s?\s+)?(de\s+)?\b((moins de 5|0\s*(a|-)\s*4)(\s+ans)?|4 ans (et|ou) moins)/g, " petits ")
    .replace(/((adultes?|aine?e?s?|seniors?|personnes?|gens)\s+)?(ages?e?s?\s+)?(de\s+)?(plus de\s+)?\b65(\s+ans|\s*\+)(\s+(et|ou)\s+plus)?/g, " aines ")
    .replace(/((enfants?|jeunes?|eleves?)\s+)?(ages?e?s?\s+)?(de\s+)?\b5\s*(a|-)\s*17(\s+ans)?/g, " enfants ")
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
    out.push(c ? { c: c[1], dit: m } : /^[,.;:]$/.test(m) ? { p: 1 } : { w: m });
  }
  return out;
}

/* type : catégorie du groupe. Renvoie { q: {clé: nombre}, choix: [{ cle, texte, options }], alertes: [texte] } */
export function comprendre(texte, type) {
  const net = preparer(texte), piege = net.replace(/pas (un|une|d|de)\b/g, "").match(PIEGE);
  if (piege && /\d|[a-z]/.test(net)) return { q: {}, choix: [], alertes: [`« ${piege[0].trim()} » : je pourrais me tromper. Dis plutôt le nombre total de chaque catégorie.`] };
  const tout = lexemes(net), L = tout.filter(x => !NEUTRE.test(x.w || "") || /^(de|avec|et|groupes?|personnes?)$/.test(x.w)), q = {}, choix = [], alertes = [], vus = {};
  // « adultes 10, enfants 15 » : seulement si toute la phrase suit cet ordre
  const suite = L.filter(x => x.c || x.n !== undefined), inverse = suite.length > 1 && suite.length % 2 === 0 && suite.every((x, i) => i % 2 ? x.n !== undefined : x.c) && !L.some((x, i) => x.c === "cl" && L[i + 1]?.w);
  const cle = c => { // où ranger chaque mot selon la catégorie du groupe
    if (c === "guide" || c === "acc") return (type === "to" && c === "guide") || (type === "bp" && c === "acc") ? "hote" : c === "acc" ? "ad" : null;
    if (c === "prof") return type === "sc" ? "prof" : "ad";
    if (c === "cl") return type === "sc" ? "cl" : null;
    return c;
  };
  const poser = (n, c, dit) => {
    const k = cle(c);
    if (n > 999) return alertes.push(`${n} ${dit} : ce nombre est trop grand.`);
    if (!k) return alertes.push(c === "cl" ? "Les classes ne comptent que pour un groupe scolaire." : `« ${n} ${dit} » : pas prévu pour cette catégorie de groupe.`);
    if (k === "ad" && c !== "ad") alertes.push(`${n} ${dit} : compté${n > 1 ? "s" : ""} avec les adultes.`);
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
    // « 3 classes de 20 élèves », « 3 classes 20 élèves » : 20 en tout, ou 20 par classe ?
    let a = j - 1; while (/^(de|avec)$/.test(L[a]?.w || "")) a--;
    const av = !inverse && x.c === "en" && L[a]?.c === "cl" ? L[a - 1]?.n : undefined;
    if (av > 1 && v.n) { choix.push({ cle: "en", texte: `${av} classes de ${v.n} élèves`, options: [av * v.n, v.n] }); return; }
    poser(v.n, x.c, x.dit);
  });
  L.forEach((x, i) => { if (x.n !== undefined && !pris.has(i) && !(x.n === 0 && x.dit === "pas")) { const s = L[i + 1]; alertes.push(`« ${x.dit}${s?.w ? " " + s.w : ""} » : pas compris, donc pas compté.`); } });
  const inconnus = L.filter((x, i) => x.w && !NEUTRE.test(x.w) && L[i - 1]?.n === undefined).map(x => `« ${x.w} »`);
  if (inconnus.length) alertes.push(`${[...new Set(inconnus)].join(", ")} : pas compris. Vérifie bien les nombres.`);
  if (L.some((x, i) => x.w && x.w !== "de" && L[i - 1]?.n > 1 && L[i + 1]?.w === "de" && L[i + 2]?.n !== undefined)) return { q: {}, choix: [], alertes: ["Dis plutôt le nombre total de chaque catégorie."] }; // « 2 groupes de 20 élèves »
  for (const [k, l] of Object.entries(vus)) {
    const meme = l.every(x => x.c === l[0].c), somme = l.reduce((s, x) => s + x.n, 0);
    if (l.length > 1 && meme) choix.push({ cle: k, texte: `${NOMS[k]} : ${l.map(x => x.n).join(", puis ")}`, options: [...new Set([somme, l.at(-1).n])] });
    else q[k] = somme;
  }
  for (const c of choix) delete q[c.cle];
  return { q, choix, alertes: [...new Set(alertes)] };
}
