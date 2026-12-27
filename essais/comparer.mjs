/* Compare une lecture aux bonnes réponses. Compte à part les erreurs SIGNALÉES (« à vérifier ») et les erreurs SILENCIEUSES. */
export function comparer(res, rep, pages = null) {
  const o = { no: [0, 0], nom: [0, 0], heure: [0, 0], nb: [0, 0], site: [0, 0] }, silence = [], signale = []; let faussesAlertes = 0;
  const G = rep.groupes.filter(g => !pages || pages.includes(g.page)), n = t => t.replace(/[\s.*]+$/g, "").replace(/\s+/g, " ").replace(/’/g, "'");
  const pris = new Set();
  for (const g of G) {
    const cle = f => g.activites.filter(a => f.activites.some(b => b.heure === a.heure && b.nb === a.nb)).length + (f.nom === n(g.nom) ? 2 : 0) + [...g.no].filter((c, i) => f.no[i] === c).length;
    const f = res.fiches.find(f => f.no === g.no) ?? res.fiches.filter(f => !pris.has(f)).sort((a, b) => cle(b) - cle(a)).find(f => cle(f) >= 6);
    o.no[1]++; o.nom[1]++;
    const note = (ok, champ, vu, voulu, doute) => { if (ok) { o[champ][0]++; if (doute) faussesAlertes++; } else (doute ? signale : silence).push(`${g.no} ${champ} : lu « ${vu} », voulu « ${voulu} »`); };
    if (!f) { note(false, "no", "rien", g.no, false); note(false, "nom", "rien", g.nom, false); for (const a of g.activites) { o.heure[1]++; o.nb[1]++; o.site[1]++; } continue; }
    pris.add(f); note(f.no === g.no, "no", f.no, g.no, f.douteux.includes("no")); note(f.nom === n(g.nom), "nom", f.nom, n(g.nom), f.douteux.includes("nom"));
    g.activites.forEach((a, i) => { if (pages && !pages.includes(a.page)) return; const b = f.activites[i]; for (const c of ["heure", "nb", "site"]) o[c][1]++;
      if (!b) { silence.push(`${g.no} activité ${i + 1} absente`); return; }
      note(b.heure === a.heure && b.date === a.date, "heure", `${b.date} ${b.heure}`, `${a.date} ${a.heure}`, b.douteux.includes("heure")); if (b.nb === null) o.nb[1]--; else note(b.nb === a.nb, "nb", b.nb, a.nb, b.douteux.includes("nb")); note(b.site === a.site, "site", b.site, a.site, b.douteux.includes("site")); });
    if (f.activites.length > g.activites.length) silence.push(`${g.no} : activité en trop`);
  }
  const trop = res.fiches.filter(f => !pris.has(f)); trop.forEach(f => silence.push(`fiche en trop ${f.no}`));
  return { o, silence, signale, faussesAlertes };
}
