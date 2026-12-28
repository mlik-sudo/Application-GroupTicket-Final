/* BILAN. Le résumé d'une journée dans un musée : affiché, gardé sur l'appareil quand la journée est remplacée, et mis en PDF.
   Gardé : date, musée, et pour chaque groupe : numéro de réservation, nom, heures, nombre de personnes, durée, « exigeant ». Jamais de personne ni de contact. */
import { MUSEES } from "./regles.mjs";
import { etat, fiche, tous, trace } from "./journee.mjs";

export const CLE = "risonatore-bilans", MAX = 400;
export const SECTIONS = [["Venus à l’heure", g => g.e === "heure" && g.m !== null], ["Imprévus ou sans heure", g => g.e === "heure" && g.m === null], ["Venus en retard", g => g.e === "tard"], ["Passés à une autre caisse", g => g.e === "autre"], ["Non présentés", g => g.e === "np"], ["Annulés", g => g.e === "an"], ["Encore attendus", g => ["attendu", "retard", "fact"].includes(g.e)]];

/* Le bilan d'un musée. Travaille sur une copie : regarder un bilan ne change pas la journée. */
export function relever(S, musee = S.musee, t = null) {
  const T = { ...S, musee, g: { ...S.g } };
  const l = tous(T).map(g => { const r = fiche(T, g), venu = r.done && r.done.n !== null; return { no: g.no || "", nom: g.nom || "", m: g.m, e: etat(g, r, t), s: venu ? r.done.s : null, n: venu ? r.done.n : 0, d: venu && r.done.d || 0, x: !!(venu && r.done.x) }; });
  return { jour: S.jour, musee, l: l.sort((a, b) => (a.m ?? a.s ?? 1e4) - (b.m ?? b.s ?? 1e4)) };
}
export function chiffres(B) {
  const T = B.l.filter(g => g.d).sort((a, b) => b.d - a.d);
  return { personnes: B.l.reduce((s, g) => s + g.n, 0), chronos: T, moyenne: T.length ? Math.round(T.reduce((s, g) => s + g.d, 0) / T.length) : 0 };
}

/* ---- Les bilans des journées remplacées ou recommencées ---- */
export function archiver(L, S, id = String(Date.now())) { // seulement les musées où quelque chose s'est passé
  const neufs = MUSEES.filter(m => Object.entries(S.g).some(([k, r]) => k.startsWith(m + "|") && trace(r))).map((m, i) => ({ id: `${id}-${i}`, ...relever(S, m) }));
  return [...neufs, ...L].slice(0, MAX);
}
const bon = B => B && typeof B.id === "string" && /^\d{4}-\d\d-\d\d$/.test(B.jour) && MUSEES.includes(B.musee) && Array.isArray(B.l) && B.l.every(g => g && typeof g.nom === "string" && typeof g.no === "string" && Number.isInteger(g.n) && Number.isInteger(g.d) && typeof g.e === "string");
export function charger(mem) {
  let brut = null;
  try { brut = mem.getItem(CLE); if (!brut) return { L: [], abimee: false }; const L = JSON.parse(brut); if (Array.isArray(L)) return { L: L.filter(bon), abimee: !L.every(bon) }; } catch { /* illisible */ }
  return { L: [], abimee: !!brut };
}
export function garder(mem, L) { try { mem.setItem(CLE, JSON.stringify(L)); return true; } catch { return false; } }

/* ---- Le PDF, écrit ici même : aucune bibliothèque, aucun réseau ---- */
const LARG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const GRAS = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const SPEC = { "€": 128, "…": 133, "‹": 139, "Œ": 140, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "›": 155, "œ": 156, "Ÿ": 159 };
const octets = t => [...String(t).normalize("NFC")].map(c => { const n = c.codePointAt(0); if (SPEC[c]) return SPEC[c]; if (n === 0x202f || n === 0x2009) return 160; if (n >= 32 && n < 127 || n >= 160 && n < 256) return n; const s = c.normalize("NFD").codePointAt(0); return s >= 32 && s < 127 ? s : 63; });
const large = (t, corps, gras) => [...String(t)].reduce((s, c) => { const n = c.normalize("NFD").codePointAt(0), W = gras ? GRAS : LARG; return s + (n >= 32 && n < 127 ? W[n - 32] : n === 0x2019 ? 278 : n === 160 || n === 0x202f ? 278 : c === "œ" ? 944 : 1000 * 0.6); }, 0) * corps / 1000;
function couper(t, max, corps, gras) { // en lignes, et un mot trop long en morceaux
  const L = [""]; for (let mot of String(t).split(/ +/)) {
    if (L.at(-1) && large(L.at(-1) + " " + mot, corps, gras) <= max) { L[L.length - 1] += " " + mot; continue; }
    if (L.at(-1)) L.push("");
    while (large(mot, corps, gras) > max && mot.length > 1) { let n = mot.length; while (n > 1 && large(mot.slice(0, n), corps, gras) > max) n--; L[L.length - 1] = mot.slice(0, n); L.push(""); mot = mot.slice(n); }
    L[L.length - 1] = mot; }
  return L;
}
/* textes : { titre, sous, resume: [[nombre, libellé]], entetes, sections: [{ titre, lignes: [[prévu, facturé, groupe, numéro, personnes, durée si demandée]] }], notes, pied: (page, pages) => texte } */
export function pdf(T) {
  const L = 612, H = 792, G = 48, D = L - G, X = [G, G + 52, G + 108, G + 322, T.entetes.length > 5 ? D - 62 : D, D], pages = []; let o, y;
  const ecrit = (t, x, corps, gras, gris, droite) => { if (droite) x -= large(t, corps, gras); o.push(`BT /${gras ? "G" : "N"} ${corps} Tf ${gris ? "0.35 g" : "0.03 0.16 0.19 rg"} ${x.toFixed(2)} ${y.toFixed(2)} Td <${octets(t).map(n => n.toString(16).padStart(2, "0")).join("")}> Tj ET`); };
  const trait = () => o.push(`0.8 G 0.6 w ${G} ${y.toFixed(2)} m ${D} ${y.toFixed(2)} l S`);
  const page = () => { o = []; pages.push(o); y = H - 56; }, place = h => { if (y - h < 60) { page(); return true; } return false; };
  const entete = () => { T.entetes.forEach((t, i) => ecrit(t, X[i], 8.5, false, true, i > 3)); y -= 6; trait(); y -= 14; };
  page(); ecrit(T.titre, G, 22, true); y -= 24;
  for (const l of couper(T.sous, D - G, 14)) { ecrit(l, G, 14, true); y -= 18; } y -= 10;
  for (const [n, t] of T.resume) { ecrit(n, G + 90, 11, true, false, true); ecrit(t, G + 100, 11); y -= 16; }
  for (const s of T.sections) {
    place(76); y -= 16; ecrit(s.titre, G, 13, true); y -= 18; entete();
    for (const l of s.lignes) { const noms = couper(l[2], X[3] - X[2] - 10, 10, true); if (place(noms.length * 12 + 6)) { ecrit(`${s.titre} (suite)`, G, 13, true); y -= 18; entete(); }
      l.forEach((t, i) => { if (i !== 2) ecrit(t, X[i], 10, false, false, i > 3); }); noms.forEach((t, i) => { if (i) y -= 12; ecrit(t, X[2], 10, true); }); y -= 6; trait(); y -= 13; }
  }
  y -= 8; for (const n of T.notes) for (const l of couper(n, D - G, 9)) { place(12); ecrit(l, G, 9, false, true); y -= 12; }
  pages.forEach((p, i) => { o = p; y = 34; ecrit(T.pied(i + 1, pages.length), G, 8.5, false, true); });
  const obj = ["<< /Type /Catalog /Pages 2 0 R /Lang (fr-CA) >>", `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${6 + i * 2} 0 R`).join(" ")}] >>`, ...["Helvetica", "Helvetica-Bold"].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`), `<< /Title <FEFF${[...`${T.titre}, ${T.sous}`].map(c => c.charCodeAt(0).toString(16).padStart(4, "0")).join("")}> >>`,
    ...pages.flatMap((p, i) => { const f = p.join("\n"); return [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /N 3 0 R /G 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, `<< /Length ${f.length} >>\nstream\n${f}\nendstream`]; })];
  let s = "%PDF-1.4\n"; const ou = obj.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), debut = s.length;
  s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${ou.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${debut}\n%%EOF\n`;
  return new TextEncoder().encode(s); // tout est en ASCII : les accents sont écrits en code
}
