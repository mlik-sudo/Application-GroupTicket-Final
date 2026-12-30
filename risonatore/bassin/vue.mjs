/* LE BAS DE L'ÉCRAN DU BASSIN : les chiffres, la courbe et la liste. Même source que les poissons (etatBassin), pour que le haut et le bas disent la même chose. */
import { TYPES } from "../noyau/regles.mjs";
import { NB, pl, esc, hm, b } from "../noyau/mots.mjs";
import { sejours, presents, personnes, journee, peupler, code, ESPECES, PAR_ETOILE, PAR_ANEMONE, AFFLUENCE } from "../noyau/bassin.mjs";

export const MINUTE = 60000;
export const hj = ms => { const d = new Date(ms); return hm(d.getHours() * 60 + d.getMinutes()); };
const nom = g => g.nom || "Groupe sans nom";
const pourquoi = g => g.avant === "repas" ? "pour le dîner" : g.avant ? `avant ${g.avant}` : "";
export function etatBassin(S, t) { const tout = peupler(S, sejours(S)), la = presents(tout, t); return { tout, la, n: personnes(la), code: code(personnes(la)) }; }

const vient = (x, t) => Math.floor(x / MINUTE) === Math.floor(t / MINUTE); // arrive à cette minute même : c'est la seule chose qui s'anime
/* etat : etatBassin(…) ; t : maintenant ; heures : { ouvre, ferme } ; choisi, tranche : ce que le doigt a choisi ; avis : message de l'app ; pied : boutons du bas ; calme : quand il n'y a personne */
export function panneau({ tout, la, n, code: c }, t, { heures, choisi = null, tranche = null, avis = "", pied = "", calme = "Le bassin est calme. Commence le calcul d’un groupe dans la Calculatrice : son poisson entrera ici." }) {
  const sortis = tout.filter(g => g.sortie <= t).length, vg = f => `<img alt="" src="bassin/vignettes/${f}.webp">`, moment = g => g.sortie - t < 10 * MINUTE ? 2 : t - g.entree < 10 * MINUTE ? 0 : 1;
  const lu = [c.a && pl(c.a, "anémone"), c.e && pl(c.e, "étoile")].filter(Boolean).join(" et ");
  const jumeaux = g => tout.some(x => x !== g && x.nom === g.nom); // même nom : le numéro de réservation les distingue
  const change = tout.some(g => [g.entree, g.connu, g.sortie].some(x => vient(x, t)));
  const ligne = g => `<button class="po" data-a="poisson" data-v="${esc(g.id)}" aria-pressed="${choisi === g.id}">${vg(ESPECES[g.esp].f)}<span><b title="${esc(nom(g))}">${esc(nom(g))}</b>${jumeaux(g) && g.no ? `<small>Réservation ${esc(g.no)}</small>` : ""}${TYPES[g.type]?.nom || "Groupe"}, ${ESPECES[g.esp].nom}<i><u style="width:${Math.min(100, Math.max(0, Math.round((t - g.entree) / (g.sortie - g.entree) * 100)))}%"></u></i></span><span>${g.n ? `<b>${g.n}</b>` : "<b>…</b>"}${g.encours ? "à la caisse" : `sort ≈${NB}${hj(g.sortie)}`}${pourquoi(g) && !g.encours ? `<small>${pourquoi(g)}</small>` : ""}</span></button>`;
  return `<div class="ph"><div><p><b${change ? ' class="bouge"' : ""}>${pl(n, "personne")}</b> ${pl(la.length, "groupe")}, estimation</p></div><time>${hj(t)}</time>${b("plein", '<svg width="22" height="22" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6"/></svg><span>Plein écran</span>', "", "oui", 'aria-label="Plein écran"')}</div>
<div class="defile"><div class="flux">${avis}${courbe(tout, t, heures, tranche, `<div class="cle"><span>${vg("cle-etoile")}<b>${PAR_ETOILE}</b></span><span>${vg("cle-anemone")}<b>${PAR_ANEMONE}</b></span><p>${lu ? `${lu} : ≈${NB}${c.a * PAR_ANEMONE + c.e * PAR_ETOILE} personnes, ${AFFLUENCE[Math.min(2, c.a)]}` : "Ni étoile ni anémone : personne"}</p></div>`)}</div><div class="liste">
${la.length ? ["Viennent d’entrer", "Dans l’écosystème", "En train de sortir"].map((x, k) => { const l = la.filter(g => moment(g) === k).sort((p, q) => p.sortie - q.sortie); return l.length ? `<h2>${x}</h2>${l.map(ligne).join("")}` : ""; }).join("") : `<p class="petit">${calme}</p>`}
${sortis ? `<p class="petit">${pl(sortis, "groupe")} déjà ${sortis > 1 ? "sortis" : "sorti"} aujourd’hui, selon l’estimation.</p>` : ""}
<p class="petit">Un grand poisson, ou un banc, est un groupe passé à ta caisse. Il entre quand tu commences sa facturation. Sa sortie est estimée : un peu avant sa prochaine activité au Master, à l’heure de son dîner, sinon après 1 h 15. En pointillé : seulement les groupes déjà entrés, pas ceux qui sont attendus.</p>${pied}</div></div>`;
}
/* Remplace le contenu du panneau sans perdre l'endroit où la lecture était rendue. */
export function poser(P, h) { const D = [".defile", ".liste"], y = D.map(x => P.querySelector(x)?.scrollTop || 0); P.innerHTML = h; D.forEach((x, i) => { P.querySelector(x).scrollTop = y[i]; }); }
/* Sur un grand écran, les chiffres se rangent à droite et la courbe dessous : la place qu'ils prennent, en pixels. Rien sur un téléphone. */
export function marges(P) { return getComputedStyle(P).display === "grid" && P.firstChild ? { droite: P.querySelector(".ph").offsetWidth, dessous: P.querySelector(".flux").offsetHeight } : null; }
// La journée d'ouverture, à l'heure réelle : trait plein jusqu'à maintenant, pointillé pour les départs estimés. Toucher une heure la détaille.
function courbe(L, t, heures, tranche, cle) {
  const J = journee(L, t, heures), { debut, fin, pas, tranches: T } = J, w = 340, h = 64, haut = Math.max(...pas.map(p => p[1])), mx = Math.max(200, haut) * 1.12, pc = x => ((x - debut) / (fin - debut) * 100).toFixed(2), X = x => ((x - debut) / (fin - debut) * w).toFixed(1), Y = v => (h - v / mx * h).toFixed(1);
  const la = Math.min(fin, Math.max(debut, t)), n = pas.filter(p => p[0] <= la).at(-1)[1], marches = l => l.map((p, i) => i ? `H${X(p[0])}V${Y(p[1])}` : `M${X(p[0])} ${Y(p[1])}`).join("");
  const passe = marches(pas.filter(p => p[0] <= la)) + `H${X(la)}`, futur = marches([[la, n], ...pas.filter(p => p[0] > la)]), fini = !pas.some(p => p[0] > la), // le pointillé s'arrête à la dernière sortie connue : après, on ne sait pas
    ligne = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"`;
  const ici = T.find(x => t >= x.de && t < x.a), vue = T.find(x => x.h === tranche) || ici || (t < debut ? T[0] : T.at(-1)), dedans = t >= debut && t < fin, tous = T.flatMap(x => x.entrees), partis = T.flatMap(x => x.sorties);
  // La pointe du jour, écrite sur la courbe : elle donne l'échelle. Rien si on y est encore, le grand chiffre le dit déjà ; jamais sous l'heure ni du côté du futur.
  const quandHaut = pas.find(p => p[1] === haut)[0], x0 = +pc(quandHaut), xt = +pc(la), long = Math.min(x0, xt - 22) >= 10, xh = long ? 10 : Math.min(x0, xt - 12), sommet = haut && n < haut ? `${xh >= 3 ? `<em class="max" style="left:min(${x0}%,${xt}% - ${long ? 78 : 42}px)">${long ? "pointe " : ""}${haut}</em>` : ""}<s class="pic" style="left:${x0}%;top:calc(22px + var(--hc)*${(Y(haut) / h).toFixed(4)})"></s>` : "";
  const tousBouge = L.some(g => [g.entree, g.connu, g.sortie].some(x => vient(x, t)));
  const liste = (l, m, vide) => l.length ? l.map(g => `<span>${m(g)} <b>${esc(nom(g))}</b>${g.n ? `<u>, ${g.n}</u>` : ""}</span>`).join("") : `<span>${vide}</span>`;
  return `<div class="jour"><div class="plan">${T.map(x => `<button data-a="tranche" data-v="${x.h}" aria-pressed="${x === vue}" aria-label="De ${x.h} h à ${x.h + 1} h : ${pl(x.entrees.length, "entrée")}, ${pl(x.sorties.length, "sortie")}"></button>`).join("")}
<svg class="courbe" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="onde" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".5"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient></defs><path d="${passe}V${h}H0Z" fill="url(#onde)"/>${ligne(passe)}/>${!fini ? ligne(futur) + ' stroke-dasharray="3 4"/>' : ""}</svg>
${tous.map(g => `<i class="ent${vient(g.entree, t) ? " neuf" : ""}" style="left:${pc(g.entree)}%"></i>`).join("")}${partis.map(g => `<i class="sor${vient(g.sortie, t) ? " neuf" : ""}" style="left:${pc(g.sortie)}%"></i>`).join("")}${sommet}${dedans ? `<u style="left:${pc(t)}%"></u><s class="${tousBouge ? "onde" : ""}" style="left:${pc(t)}%;top:calc(22px + var(--hc)*${(Y(n) / h).toFixed(4)})"></s><em style="left:clamp(26px,${pc(t)}%,100% - 26px)">${hj(t)}</em>` : ""}</div>
<div class="axe" aria-hidden="true">${Array.from({ length: T.length + 1 }, (_, i) => `<span${i % 2 ? ' class="imp"' : ""} style="left:${(i / T.length * 100).toFixed(2)}%">${T[0].h + i}${NB}h</span>`).join("")}</div></div>${cle}
<div class="tr"><p><b>De ${vue.h}${NB}h à ${vue.h + 1}${NB}h</b> ${vue.pointe ? `jusqu’à ${pl(vue.pointe, "personne")}${vue.a > t ? ", estimation" : ""}` : "personne"}</p><div><h3><i class="ent"></i>Entrées</h3><div class="noms">${liste(vue.entrees, g => hj(g.entree), vue.de > t ? "Pas encore" : "Aucune")}</div></div><div><h3><i class="sor"></i>Sorties estimées</h3><div class="noms">${liste(vue.sorties, g => `≈${NB}${hj(g.sortie)}`, "Aucune")}</div></div></div>`;
}
