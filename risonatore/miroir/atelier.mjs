/* L'ATELIER INTÉRIEUR. Cinq outils, cinq gestes. Un seul chemin : explorer, regarder, garder ou laisser partir.
   L'app ne dit jamais ce que le dessin veut dire. */
import { densite } from "./peinture.mjs";
import { silhouettes } from "./corps.mjs";
import { EMOTIONS, CLES, zoneCorps, nomme } from "../noyau/miroir.mjs";
import { esc, hm } from "../noyau/mots.mjs";

export const OUTILS = {
  mandala: { nom: "Mandala de l’instant", quoi: "Un geste, répété tout autour d’un centre.", duree: "3 min", invite: "Pars du centre ou du bord. Un geste lent s’élargit ; reste posé, et la couleur s’étale." },
  decharge: { nom: "Décharge sans forme", quoi: "Toute la feuille, toute la main. Rien à réussir.", duree: "5 min", invite: "Vite, lentement, à plusieurs doigts. Ici, rien ne s’annule." },
  dialogue: { nom: "Dialogue avec le trait", quoi: "Une ligne, puis un endroit de la ligne qui prend la parole.", duree: "5 min", invite: "Ferme les yeux un moment et repère une sensation dans ton corps. Puis laisse ta main la moins habile la tracer. Lentement, la mine appuie ; vite, elle effleure." },
  corps: { nom: "Cartographie corporelle", quoi: "Où est-ce que ça se sent ?", duree: "3 min", invite: "Choisis une couleur, puis pose le doigt là où tu la sens, dans le corps ou autour. Plus tu restes, plus elle s’étend." },
  pont: { nom: "Pont des médiums", quoi: "L’eau qui court, la plume qui tient.", duree: "4 min", invite: "" }
};
const QUESTION = { mandala: "Qu’est-ce que tu remarques ?", decharge: "Qu’est-ce que tu remarques ?", dialogue: "Fais parler cet endroit", corps: "Qu’est-ce que tu remarques ?", pont: "Qu’est-ce que tu remarques ?" };
const PIG = Object.fromEntries(CLES.map(k => [k, densite(EMOTIONS[k].teinte)])), fois = (p, k) => p.map(v => v * k), borne = (x, a, b) => Math.max(a, Math.min(b, x)), al = () => Math.random() * 97;
const passe = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const RETOUR = I('<path d="M8 5 3.500 9.500 8 14"/><path d="M4 9.500h10a6 6 0 0 1 0 12h-3"/>'), TOURNER = I('<path d="M20 12a8 8 0 1 1-2.600-5.900"/><path d="M20.500 3v4.500H16"/>'), GOUTTE = I('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>');

/* Un doigt : des points réguliers et lissés, avec la vitesse (points d'écran par milliseconde) */
class Doigt {
  constructor(x, y, t) { Object.assign(this, { x, y, t, px: x, py: y, mx: x, my: y, v: 0, s: 0, reste: 0, dx: 0, dy: 0, pose: t, ax: x, ay: y }); }
  aller(x, y, t, pas, f) { const d = Math.hypot(x - this.x, y - this.y); if (d < .6) return; const dt = Math.max(4, t - this.t), v = Math.min(5, d / dt), k = 1 - Math.exp(-dt / 55); this.v += (v - this.v) * k; this.t = t;
    if (Math.hypot(x - this.ax, y - this.ay) > 7) { this.ax = x; this.ay = y; this.pose = t; }
    const ax = this.mx, ay = this.my, cx = this.x, cy = this.y, bx = (cx + x) / 2, by = (cy + y) / 2, l = Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy), n = Math.max(1, Math.ceil(l)); let qx = ax, qy = ay;
    for (let i = 1; i <= n; i++) { const u = i / n, w = 1 - u, X = w * w * ax + 2 * w * u * cx + u * u * bx, Y = w * w * ay + 2 * w * u * cy + u * u * by, e = Math.hypot(X - qx, Y - qy); if (!e) continue; this.reste += e; this.s += e; const q = Math.min(1, e / 7); this.dx += ((X - qx) / e - this.dx) * q; this.dy += ((Y - qy) / e - this.dy) * q; qx = X; qy = Y; if (this.reste >= pas) { this.reste = 0; const m = Math.hypot(this.dx, this.dy) || 1; f(X, Y, this.dx / m, this.dy / m, this.s); } }
    this.mx = bx; this.my = by; this.x = x; this.y = y; }
}

/* ---- Les cinq gestes. Chacun reçoit A = { P, l, h, couleur(), ech } et renvoie { feuille, pose, va, leve, tenu, annule, outils } ---- */
const GESTES = {
  /* Le mandala : chaque goutte est posée à chaque branche, et en miroir */
  mandala(A) { let n = 8, gros = 1, eau = false; const c = () => A.l / 2, R = () => A.l * .485;
    const autour = L => { const o = [], k = c(); for (const g of L) { const x = g.x - k, y = g.y - k, f = 1 / borne(2 * n * g.r / (Math.PI * Math.max(1, Math.hypot(x, y))), 1, 2 * n); for (let i = 0; i < n; i++) for (const m of [1, -1]) { const a = i * 2 * Math.PI / n, X = x, Y = y * m; o.push({ ...g, x: k + X * Math.cos(a) - Y * Math.sin(a), y: k + X * Math.sin(a) + Y * Math.cos(a), pig: fois(g.pig, f), eau: (g.eau ?? 0) * f }); } } return o; };
    const trait = (D, x, y, t) => { const L = []; D.r ??= 3; D.aller(x, y, t, 1.6, (X, Y, _dx, _dy, s) => { const but = [3.2, 6.5, 12][gros] * (1.45 - .75 * passe(.05, 1.1, D.v)); D.r += (but - D.r) * .06; const r = D.r * (.35 + .65 * passe(0, 16, s)); L.push({ x: X, y: Y, r, pig: eau ? [0, 0, 0] : fois(A.pig(), .6 * 1.6 / r), eau: (eau ? 1.1 : .75) * 1.6 / r, graine: 5, net: .35 }); }); if (L.length) A.P.gouttes(autour(L)); D.trace ||= L.length > 0; };
    return { feuille: () => { const m = document.createElement("canvas"); m.width = m.height = Math.round(A.l * A.ech); const x = m.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, m.width, m.width); x.fillStyle = "#fff"; x.beginPath(); x.arc(m.width / 2, m.width / 2, R() * A.ech, 0, 7); x.fill(); return { l: A.l, h: A.l, masque: m }; },
      depart: p => A.P.gouttes([{ x: c(), y: c(), r: 17, pig: fois(p, .5), eau: .85, graine: al(), dur: .8, net: .6 }]),
      guide: () => { const k = 100; return `<svg class="mi-guide" viewBox="0 0 200 200" aria-hidden="true">${[94, 70, 46, 22].map(r => `<circle cx="${k}" cy="${k}" r="${r}"/>`).join("")}${Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return `<path d="M${k + 8 * Math.cos(a)},${k + 8 * Math.sin(a)}L${k + 97 * Math.cos(a)},${k + 97 * Math.sin(a)}"/>`; }).join("")}</svg>`; },
      pose: D => { D.r = 3; }, va: trait, tenu: (D, t, k) => { if (t - D.pose < 220) return; const q = Math.min(1, (t - D.pose - 220) / 1600); A.P.gouttes(autour([{ x: D.x, y: D.y, r: (5 + 13 * q) * [.6, 1, 1.4][gros], pig: eau ? [0, 0, 0] : fois(A.pig(), .012 * k), eau: .035 * k, graine: D.g, dur: .6, net: .7 }])); D.trace = true; },
      leve: D => { if (!D.trace) A.P.gouttes(autour([{ x: D.x, y: D.y, r: [5, 9, 15][gros], pig: eau ? [0, 0, 0] : fois(A.pig(), .5), eau: .9, graine: D.g, dur: .9, net: .6 }])); }, annule: true, eau: v => v === undefined ? eau : eau = v,
      outils: () => `<div class="mi-seg" role="group" aria-label="Combien de fois le geste se répète">${[6, 8, 12].map(k => bt("branches", `${k}<small> fois</small>`, k, k === n)).join("")}</div><div class="mi-seg" role="group" aria-label="Largeur du pinceau">${["Fin", "Moyen", "Large"].map((t, i) => bt("gros", `<i style="width:${6 + i * 5}px;height:${6 + i * 5}px"></i><span class="vh">${t}</span>`, i, i === gros)).join("")}</div>`,
      regle: (k, v) => { if (k === "branches") n = +v; if (k === "gros") gros = +v; } }; },

  /* La décharge : gouache. La vitesse élargit le pinceau et l'assèche ; s'arrêter fait une flaque */
  decharge(A) { const R = (D, sec, r, fin) => ({ x: D.X, y: D.Y, nx: -D.DY, ny: D.DX, r, u: D.S, sec, force: fin });
    const poser = D => { if (D.L.length > 1) { A.P.ruban(D.L, D.pig, "gouache"); D.L = [D.L.at(-1)]; } };
    return { feuille: () => ({ l: A.l, h: A.h, relief: 1 }), plusieurs: true, pose: D => { D.pig = fois(A.pig(), 1.02); D.r = 6; D.sec = 0; D.L = []; D.u0 = Math.random() * 4000; },
      depart: p => A.P.gouttes([{ x: A.l / 2, y: A.h * .42, r: 26, pig: fois(p, .8), eau: 1, graine: al(), dur: .9 }]),
      va: (D, x, y, t) => { const eclats = []; D.aller(x, y, t, 2.4, (X, Y, dx, dy, s) => { const v = D.v, but = 7.5 + 19 * passe(.15, 2.4, v), sec = borne(.85 * passe(.4, 2.8, v) + .3 * passe(260, 1300, s), 0, .72); D.r += (but - D.r) * .045; D.sec += (sec - D.sec) * .05; const e = Math.sqrt(passe(0, D.r * 1.1, s)); const a0 = Math.atan2(D.DY ?? dy, D.DX ?? dx); let da = Math.atan2(dy, dx) - a0; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI)); const k = D.X === undefined ? 1 : Math.ceil(Math.abs(da) / .1), X0 = D.X ?? X, Y0 = D.Y ?? Y;
          for (let i = 1; i <= k; i++) { const q = i / k, b = a0 + da * q; Object.assign(D, { X: X0 + (X - X0) * q, Y: Y0 + (Y - Y0) * q, DX: Math.cos(b), DY: Math.sin(b), S: s + D.u0 }); D.L.push(R(D, D.sec, Math.max(.4, D.r * e), 1)); } // un virage serré reste rond
          if (v > 1.3 && Math.random() < .035 * v) { const k = 18 + Math.random() * 70 * v * .6, c = (Math.random() - .5) * (30 + 26 * v), g = .7 + Math.random() ** 3 * 5.5; eclats.push({ x: X + dx * k - dy * c, y: Y + dy * k + dx * c, r: g, pig: D.pig, eau: .95, angle: Math.atan2(dy, dx), long: 1 + Math.random() * 1.3 * v * .6, graine: al(), net: .5 }); } });
        poser(D); if (eclats.length) A.P.gouttes(eclats, { couvrant: true }); D.trace = true; },
      tenu: (D, t, k) => { if (t - D.pose < 260) return; const q = Math.min(1, (t - D.pose - 260) / 2200); D.g2 ??= al(); A.P.gouttes([{ x: D.x, y: D.y, r: 10 + 26 * q, pig: fois(D.pig, .02 * k), eau: .05 * k, graine: D.g2, dur: .85, net: 1 }]); D.trace = true; },
      leve: D => { if (D.L.length && D.X !== undefined) { const r = D.L[0].r, n = 9; for (let i = 1; i <= n; i++) { const k = i / n; D.X += D.DX * r * .11; D.Y += D.DY * r * .11; D.S += r * .11; D.L.push(R(D, borne(D.sec + k * .3, 0, .96), r * Math.sqrt(1 - k * k * .97), 1)); } poser(D); } else if (!D.trace) A.P.gouttes([{ x: D.x, y: D.y, r: 9, pig: D.pig, eau: 1, graine: al(), net: .7 }], { couvrant: true }); } }; },

  /* Le dialogue : une mine de graphite, presque sans couleur */
  dialogue(A) { const poser = D => { if (D.L.length > 1) { A.P.ruban(D.L, D.pig, "mine"); D.L = [D.L.at(-1)]; } };
    return { feuille: () => ({ l: A.l, h: A.h }), sansCouleur: true, annule: true, pose: D => { D.pig = [1.72, 1.6, 1.5].map((v, i) => v * .88 + A.pig()[i] * .12); D.L = []; D.r = 1.2; D.f = .6; },
      va: (D, x, y, t) => { D.aller(x, y, t, 1.5, (X, Y, dx, dy, s) => { const lent = 1 - passe(.05, 1.3, D.v); D.r += (1 + 2.1 * lent - D.r) * .05; D.f += (.34 + .6 * lent - D.f) * .05; D.L.push({ x: X, y: Y, nx: -dy, ny: dx, r: Math.max(.3, D.r * passe(-3, 8, s)), u: s, force: D.f }); }); poser(D); D.trace = true; },
      leve: D => { if (!D.trace) A.P.gouttes([{ x: D.x, y: D.y, r: 2.2, pig: D.pig, eau: .8, graine: al(), net: .4 }], { couvrant: true }); } }; },

  /* Le corps : la couleur diffuse sous le doigt et s'arrête au contour */
  corps(A) { let S; const lieux = {}, piles = []; const ou = (x, y) => { for (let i = 0; i < 2; i++) { const b = S.boites[i], X = (x - b.x) / b.l, Y = (y - b.y) / b.h; if (X > .12 && X < .88 && Y >= 0 && Y <= 1) { const m = S.masque.getContext("2d").getImageData(Math.round(x * A.ech), Math.round(y * A.ech), 1, 1).data[0]; return m > 200 ? zoneCorps((X - .5) / .74 + .5, Y, i === 1) : "autour du corps"; } } return "autour du corps"; };
    const noter = (D, x, y) => { const z = ou(x, y), L = lieux[D.k] ??= []; if (!L.includes(z) && !(z === "autour du corps" && D.z.length)) { L.push(z); D.z.push(z); } };
    return { feuille: () => { S = silhouettes(A.l, A.h, A.ech); return { l: A.l, h: A.h, masque: S.masque, trait: S.trait, murs: true, encre: "#3c4a4f", reglage: { evap: .0022, diff: .05, bord: .45 } }; }, annule: true, nommes: true, plusieurs: true,
      pose: D => { D.k = A.cle(); D.z = []; piles.push([D.k, D.z]); noter(D, D.x, D.y); A.P.gouttes([{ x: D.x, y: D.y, r: 8, pig: fois(A.pig(), .2), eau: .5, graine: D.g, dur: .5, net: .6 }]); },
      va: (D, x, y, t) => { const L = []; D.aller(x, y, t, 3, (X, Y) => { noter(D, X, Y); L.push({ x: X, y: Y, r: 8, pig: fois(A.pig(), .085), eau: .2, graine: 3, dur: .2, net: .4 }); }); A.P.gouttes(L); },
      tenu: (D, t, k) => { const q = Math.min(1, (t - D.pose) / 2600); A.P.gouttes([{ x: D.x, y: D.y, r: 8 + 20 * q, pig: fois(A.pig(), (.007 + .004 * q) * k), eau: .024 * k, graine: D.g, dur: .3, net: .6 }]); }, leve: () => {}, defait: () => { const [k, z] = piles.pop() || []; if (z) lieux[k] = lieux[k].filter(x => !z.includes(x)); },
      legende: () => CLES.filter(k => lieux[k]?.length).map(k => ({ e: k, ou: lieux[k] })) }; },

  /* Le pont : l'eau d'abord puis la plume, ou la trame d'abord puis la couleur, retenue par les traits */
  pont(A) { let phase = A.ordre === "eau" ? "eau" : "plume", eau = false; const droit = A.ordre !== "eau", segs = [], piles = [], poser = D => { if (D.L.length > 1) { A.P.ruban(D.L, [0, 0, 0], "plume"); D.L = [D.L.at(-1)]; } };
    const regle = (D, x, y) => { let dx = x - D.x0, dy = y - D.y0; const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI / 12, l = Math.hypot(dx, dy); return [D.x0 + Math.cos(a) * l, D.y0 + Math.sin(a) * l]; };
    // un trait qui s'arrête juste avant le bord ou un autre trait le rejoint : la case est bien fermée
    const joindre = (x, y, dx, dy) => { let m = 20; const q = []; if (dx) q.push((dx > 0 ? A.l + 3 - x : -3 - x) / dx); if (dy) q.push((dy > 0 ? A.h + 3 - y : -3 - y) / dy); for (const [a, b, c, d] of segs) { const ux = c - a, uy = d - b, n = dx * uy - dy * ux; if (Math.abs(n) < 1e-3) continue; const s = ((a - x) * uy - (b - y) * ux) / n, v = ((a - x) * dy - (b - y) * dx) / n; if (v > -.02 && v < 1.02) q.push(s); } for (const s of q) if (s > -8 && Math.abs(s) < Math.abs(m)) m = s; return m < 20 ? [x + dx * m, y + dy * m] : [x, y]; };
    return { feuille: () => ({ l: A.l, h: A.h, murs: droit, encre: "#22313a", reglage: droit ? { evap: .0024, diff: .08, sec: .12, bord: .07 } : { evap: .0016, depot: .0018, diff: .08, bord: .6, sec: .55 } }), annule: true, phase: () => phase, get sansCouleur() { return phase === "plume"; },
      depart: p => { if (phase === "eau") A.P.gouttes([{ x: A.l / 2, y: A.h * .4, r: 34, pig: fois(p, .5), eau: 1.1, graine: al(), dur: .7 }]); },
      defait: () => { if (piles.pop()) segs.pop(); }, pose: D => { piles.push(false); D.L = []; D.x0 = D.x; D.y0 = D.y; D.r = 1; D.clos = phase === "eau" && droit && A.P.enclore(D.x, D.y); if (phase === "eau") A.P.gouttes([{ x: D.x, y: D.y, r: droit ? 9 : 20, pig: eau ? [0, 0, 0] : fois(A.pig(), D.clos ? .1 : .42), eau: D.clos ? .2 : 1, graine: D.g, dur: D.clos ? .1 : .7 }]); },
      va: (D, x, y, t) => { if (phase === "eau") { const L = []; D.aller(x, y, t, 3, (X, Y) => L.push({ x: X, y: Y, r: droit ? 8 : 17, pig: eau ? [0, 0, 0] : fois(A.pig(), .05), eau: .16, graine: 4, dur: .2, net: .5 })); A.P.gouttes(L); return; }
        if (droit) { D.fin = regle(D, x, y); A.fil(D.x0, D.y0, ...D.fin); return; }
        D.aller(x, y, t, 1.5, (X, Y, dx, dy, s) => { D.r += (1.75 - 1.05 * passe(.1, 1.5, D.v) - D.r) * .08; D.L.push({ x: X, y: Y, nx: -dy, ny: dx, r: D.r * passe(-3, 9, s) + .35, u: s, force: 1 }); }); poser(D); D.trace = true; },
      tenu: (D, t, k) => { if (phase === "eau" && droit) return A.P.gouttes([{ x: D.x, y: D.y, r: D.clos ? 12 + Math.min(260, .16 * Math.max(0, t - D.pose - 150)) : 10, pig: eau ? [0, 0, 0] : fois(A.pig(), .0055 * k), eau: .009 * k, graine: D.g, dur: .5, net: .8 }], { enclos: D.clos }); // la flaque grandit jusqu'aux traits
        if (phase === "eau") { const q = Math.min(1, (t - D.pose) / 2000); A.P.gouttes([{ x: D.x, y: D.y, r: 18 + 26 * q, pig: eau ? [0, 0, 0] : fois(A.pig(), .011 * k), eau: .05 * k, graine: D.g, dur: .4 }]); } },
      leve: D => { if (phase === "plume" && droit && D.fin) { A.fil(); let [x, y] = D.fin, l = Math.hypot(x - D.x0, y - D.y0); const dx = (x - D.x0) / l, dy = (y - D.y0) / l, L = []; if (l < 8) return; [x, y] = joindre(x, y, dx, dy); [D.x0, D.y0] = joindre(D.x0, D.y0, -dx, -dy); l = Math.hypot(x - D.x0, y - D.y0); segs.push([D.x0, D.y0, x, y]); piles[piles.length - 1] = true; for (let i = 0, n = Math.ceil(l / 2); i <= n; i++) { const s = l * i / n; L.push({ x: D.x0 + dx * s, y: D.y0 + dy * s, nx: -dy, ny: dx, r: 1.25 + .22 * Math.sin(s * .05 + D.g), u: s, force: 1 }); } A.P.ruban(L, [0, 0, 0], "plume"); } },
      eau: v => v === undefined ? eau : eau = v, change: () => { A.P.secher(); phase = phase === "eau" ? "plume" : "eau"; }, outils: () => `${!droit && phase === "eau" && "DeviceOrientationEvent" in window ? bt("pencher", "Pencher la feuille", "", A.penche) : ""}${bt("phase", phase === "eau" ? "Passer à la plume" : "Passer à la couleur", "", null, "mi-fort")}`,
      aide: () => phase === "eau" ? droit ? "Verse la couleur dans les cases de ton choix. Les traits la retiennent." : "Pose l’eau et la couleur, et laisse-les se rejoindre. Reste posé pour en verser plus." : droit ? "Tire des traits droits, d’un point à l’autre. Construis ta trame, à ton rythme." : "À la plume, souligne une ou deux formes que tu vois apparaître." }; }
};
const bt = (a, h, v = "", on = null, cl = "") => `<button data-m="${a}" data-w="${v}" class="${cl}" ${on === null ? "" : `aria-pressed="${!!on}"`}>${h}</button>`;

/* Ouvre un outil par-dessus l'app. Rend une promesse : l'œuvre à garder, ou null. */
export function ouvrirAtelier({ P, outil, trace, ordre, ech = 2, jourDit }) { return new Promise(rendre => {
  const O = OUTILS[outil], boite = document.createElement("section"); boite.className = `mi-atelier mi-${outil}`; boite.setAttribute("role", "dialog"); boite.setAttribute("aria-modal", "true"); boite.setAttribute("aria-label", O.nom);
  let e = trace?.e || "serenite", G, doigts = new Map(), etape = "explorer", peint = false, tour = 0, lieu = null, decoupe = null, sur = 0, coups = 0; const $ = s => boite.querySelector(s);
  const A = { P, ordre, ech, penche: false, pig: () => PIG[e], cle: () => e, fil: (...p) => { const f = $(".mi-fil"); f.innerHTML = p.length ? `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}"/>` : ""; } };
  const sous = trace ? `${nomme(trace)}, ${hm(trace.m)}` : "Feuille libre", guide = () => { const g = $(".mi-guides"); if (g) g.innerHTML = G.guide ? G.guide() : ""; };
  boite.innerHTML = `<header><button data-m="quitter">Quitter</button><p><b>${O.nom}</b><span>${esc(sous)}</span></p><button data-m="regarder" class="mi-fort">Regarder</button></header><div class="mi-place"><div class="mi-papier"><div class="mi-guides"></div><svg class="mi-fil" aria-hidden="true"></svg></div><p class="mi-invite" role="status"></p></div><footer></footer>`;
  document.body.append(boite); document.getElementById("app").inert = true;
  const invite = t => { const i = $(".mi-invite"); i.textContent = t; i.classList.toggle("la", !!t); };
  const pied = () => { const sans = G.sansCouleur; $("footer").innerHTML = (sans && !G.phase ? "" : `<div class="mi-pigments ${G.nommes ? "noms" : ""}" ${sans ? 'style="visibility:hidden"' : ""} role="group" aria-label="Couleurs">${CLES.map(k => `<button data-m="couleur" data-w="${k}" aria-pressed="${k === e && !G.eau?.()}" aria-label="${EMOTIONS[k].nom}"><i class="mi-g mi-${k}"></i>${G.nommes ? `<span>${EMOTIONS[k].nom}</span>` : ""}</button>`).join("")}${G.eau ? `<button data-m="eau" aria-pressed="${G.eau()}" aria-label="Eau claire"><i class="mi-g mi-claire">${GOUTTE}</i></button>` : ""}</div>`)  + (G.outils || G.annule ? `<div class="mi-outils">${G.outils?.() || ""}${G.annule ? bt("annuler", `${RETOUR}<span class="vh">Annuler le dernier geste</span>`, "", null, "mi-rond") : ""}</div>` : ""); guide(); };
  const placer = () => { // la feuille prend la place libre, mesurée une fois les outils posés
    const p = $(".mi-place").getBoundingClientRect(), plein = outil === "decharge"; A.l = Math.floor(plein ? boite.clientWidth : p.width - 20); A.h = Math.floor(plein ? boite.clientHeight : p.height - (outil === "mandala" ? 0 : 12)); if (outil === "mandala") A.l = A.h = Math.min(A.l, A.h); A.ech = Math.min(ech, 1250 / Math.max(A.l, A.h)); };
  G = GESTES[outil](A); pied(); placer(); { const { l, h, ...r } = G.feuille(); P.feuille(l, h, { ech: A.ech, ...r }); const b = $(".mi-papier"); b.style.width = l + "px"; b.style.height = h + "px"; b.prepend(P.toile); $(".mi-fil").setAttribute("viewBox", `0 0 ${l} ${h}`); }
  if (trace && G.depart) { G.depart(PIG[e]); P.vivre(); } invite(G.aide?.() || O.invite);

  /* ---- Explorer ---- */
  const toile = P.toile, pt = ev => { const r = toile.getBoundingClientRect(); return [(ev.clientX - r.left) * A.l / r.width, (ev.clientY - r.top) * A.h / r.height]; };
  const PERDU = "Le téléphone a repris la mémoire du dessin. Quitte, puis rouvre l’outil.";
  const bas = ev => { if (P.perdue) return invite(PERDU); if (etape === "lieu") { const [x, y] = pt(ev); choisir(x, y); return; } if (etape !== "explorer" || (!G.plusieurs && doigts.size)) return; ev.preventDefault(); try { toile.setPointerCapture(ev.pointerId); } catch { /* le doigt est déjà parti */ } if (G.annule) { P.retenir(borne(Math.floor(7e7 / (P.w * P.h * 20)), 2, 6)); coups++; } const [x, y] = pt(ev), D = new Doigt(x, y, ev.timeStamp); D.g = al(); doigts.set(ev.pointerId, D); invite(""); peint = true; G.pose(D); P.tenu = true; P.vivre(); };
  const va = ev => { const D = doigts.get(ev.pointerId); if (etape === "lieu" && ev.buttons) { const [x, y] = pt(ev); return choisir(x, y); } if (!D) return; ev.preventDefault(); const L = ev.getCoalescedEvents?.() || []; for (const c of L.length ? L : [ev]) { const [x, y] = pt(c); G.va(D, x, y, c.timeStamp || ev.timeStamp); } P.vivre(); };
  const leve = ev => { const D = doigts.get(ev.pointerId); if (!D) return; doigts.delete(ev.pointerId); G.leve(D); P.tenu = doigts.size > 0; P.vivre(); };
  let vu = 0; P.chaque = t => { const k = borne((t - vu) / 16.7, .2, 12); vu = t; for (const D of doigts.values()) G.tenu?.(D, t, k); };
  for (const [n, f] of [["pointerdown", bas], ["pointermove", va], ["pointerup", leve], ["pointercancel", leve]]) toile.addEventListener(n, f);
  // deux doigts peignent : ils n'agrandissent jamais la page
  const non = ev => { if (ev.cancelable && !ev.target.closest?.("input,textarea,.mi-regard")) ev.preventDefault(); }; for (const n of ["touchmove", "gesturestart", "gesturechange", "dblclick"]) boite.addEventListener(n, non, { passive: false });
  const pencher = ev => { const b = borne((ev.beta || 0) / 45, -1, 1), g = borne((ev.gamma || 0) / 45, -1, 1); P.pente = [g * .9, b * .9]; if (P.zone) P.vivre(); };
  P.siPerdue = () => { invite(PERDU); };

  /* ---- Regarder ---- */
  const champ = (n, l, plus = "") => `<label>${l}<input type="text" data-c="${n}" maxlength="120" autocomplete="off" ${plus}></label>`;
  async function regarder() { if (doigts.size) return; P.tenu = false; P.secher(); P.voir(); removeEventListener("deviceorientation", pencher); invite(""); boite.classList.add("regard");
    if (outil === "dialogue" && !lieu) { etape = "lieu"; boite.classList.add("lieu"); $("footer").innerHTML = ""; invite("Touche l’endroit de la ligne qui attire ton attention."); $("[data-m=regarder]").hidden = true; ajuster(); return; }
    etape = "regarder"; boite.classList.remove("lieu"); $("[data-m=regarder]").hidden = true;
    $("footer").innerHTML = `<div class="mi-regard">${decoupe ? "" : `<h2>${QUESTION[outil]}</h2>`}${G.legende ? `<p class="mi-legende">${legendeHtml(G.legende())}</p>` : ""}${outil === "dialogue" ? champ("suis", "Je suis…", 'placeholder="cette ligne serrée"') + champ("parce", "Je suis là parce que…") + champ("besoin", "J’ai besoin de…") : `<textarea data-c="note" rows="2" maxlength="400" placeholder="Une forme, un mot, ou rien du tout" aria-label="${QUESTION[outil]}"></textarea>${outil === "corps" ? champ("geste", "Une chose simple pour l’heure qui vient, si tu veux") : champ("titre", "Un titre, en un ou deux mots")}`}<div class="mi-fin">${bt("partir", "Laisser partir")}${bt("garder", "Garder", "", null, "mi-fort")}</div></div>`;
    if (outil === "mandala") { $(".mi-papier").insertAdjacentHTML("beforeend", bt("tourner", `${TOURNER}<span class="vh">Tourner la feuille d’un quart</span>`, "", null, "mi-rond mi-tourne")); } if (!decoupe) ajuster(); }
  // la feuille entière reste visible pendant qu'on la regarde
  const ajuster = () => { const b = $(".mi-papier"), p = $(".mi-place"); b.style.zoom = 1; const d = p.getBoundingClientRect(), z = Math.min(1, (d.width - 24) / A.l, (d.height - 14) / A.h); b.style.zoom = z; };
  function choisir(x, y) { const r = Math.min(A.l, A.h) * .2; lieu = { x: borne(x, r, A.l - r), y: borne(y, r, A.h - r), r }; const c = P.copie(Math.round(A.l * 3)), k = 3; decoupe = document.createElement("canvas"); decoupe.width = decoupe.height = Math.round(r * 2 * k); decoupe.getContext("2d").drawImage(c, (lieu.x - r) * k, (lieu.y - r) * k, 2 * r * k, 2 * r * k, 0, 0, decoupe.width, decoupe.height);
    $(".mi-fil").innerHTML = `<circle cx="${lieu.x}" cy="${lieu.y}" r="${r}"/>`; $("footer").innerHTML = `<div class="mi-outils">${bt("parler", "Fais parler cet endroit", "", null, "mi-fort")}</div>`; invite(""); }
  const final = () => { if (!tour) return P.copie(Math.round(A.l * 3)); const c = P.copie(Math.round(A.l * 3)), d = document.createElement("canvas"); d.width = c.width; d.height = c.height; const x = d.getContext("2d"); x.translate(d.width / 2, d.height / 2); x.rotate(tour * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2); return d; };
  const blob = c => new Promise(ok => c.toBlob(ok, "image/jpeg", .88));
  const fermer = r => { for (const [n, f] of [["pointerdown", bas], ["pointermove", va], ["pointerup", leve], ["pointercancel", leve]]) toile.removeEventListener(n, f); removeEventListener("deviceorientation", pencher); P.chaque = P.siPerdue = null; P.tenu = false; document.getElementById("app").inert = false; boite.remove(); rendre(r); };
  const GESTE = {
    quitter: async x => { if (etape === "fini") return; if (peint && Date.now() - sur > 3500) { sur = Date.now(); x.textContent = "Quitter sans garder"; setTimeout(() => { if (x.isConnected) x.textContent = "Quitter"; }, 3500); return; } fermer(null); },
    couleur: (_, v) => { e = v; G.eau?.(false); pied(); }, eau: () => { G.eau(!G.eau()); pied(); }, annuler: () => { if (doigts.size) return; if (P.revenir()) { G.defait?.(); coups--; } }, branches: (_, v) => { G.regle("branches", v); pied(); }, gros: (_, v) => { G.regle("gros", v); pied(); },
    phase: () => { G.change(); pied(); invite(G.aide()); }, regarder,
    pencher: async () => { if (A.penche) { A.penche = false; P.pente = [0, 0]; removeEventListener("deviceorientation", pencher); return pied(); } try { const r = await DeviceOrientationEvent.requestPermission?.(); if (r && r !== "granted") return invite("Le téléphone n’a pas donné la permission. Le doigt suffit."); } catch { return invite("Ce téléphone ne dit pas comment il est penché. Le doigt suffit."); } A.penche = true; addEventListener("deviceorientation", pencher); pied(); },
    parler: () => { boite.classList.add("parle"); $(".mi-papier").hidden = true; decoupe.className = "mi-loupe"; $(".mi-place").prepend(decoupe); regarder(); }, tourner: () => { tour = (tour + 1) % 4; toile.style.transform = `rotate(${(toile._t = (toile._t || 0) + 90)}deg)`; },
    partir: async () => { if (etape === "fini") return; etape = "fini"; document.activeElement?.blur(); $(".mi-papier").hidden = false; $(".mi-loupe")?.remove(); ajuster(); $(".mi-fil").innerHTML = ""; $(".mi-regard").inert = true; boite.classList.add("part"); await P.diluer(matchMedia("(prefers-reduced-motion:reduce)").matches ? 400 : 3000); invite("C’est parti. Rien n’a été gardé."); setTimeout(() => fermer(null), 1500); },
    garder: async x => { if (etape === "fini") return; etape = "fini"; x.disabled = true; const t = {}; boite.querySelectorAll("[data-c]").forEach(i => { const v = i.value.trim(); if (v) t[i.dataset.c] = v; }); const c = final(); fermer({ id: Date.now(), outil, textes: t, l: c.width, h: c.height, image: await blob(c), loupe: decoupe ? await blob(decoupe) : null, legende: G.legende?.() || null, trace: trace ? { id: trace.id, e: trace.e, m: trace.m, mot: trace.mot, jour: trace.jour } : null }); }
  };
  boite.addEventListener("click", ev => { const x = ev.target.closest("[data-m]"); if (!x || x.disabled) return; ev.stopPropagation(); if (x.dataset.m === "regarder" && !peint && !trace) return invite("La feuille est encore blanche."); GESTE[x.dataset.m]?.(x, x.dataset.w); });
  toile._t = 0; toile.style.transform = ""; $("[data-m=quitter]").focus({ preventScroll: true });
}); }
export const legendeHtml = L => (L || []).map(({ e, ou }) => `<span><i class="mi-g mi-${e}"></i><b>${EMOTIONS[e].nom}</b> ${esc(ou.join(", "))}</span>`).join("");
