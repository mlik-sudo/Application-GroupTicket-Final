// Ambiance sonore, fabriquée en direct : aucun fichier, donc aucune boucle qui revient.
// Pour la retirer : supprimer ce fichier et, dans app.mjs, le bouton « Son de l’eau ».
const hasard = (a, b) => a + (b - a) * Math.random();
export function creerAmbiance(ctx) {
  const sortie = ctx.createGain(), salle = ctx.createConvolver(), sec = ctx.createGain(); sortie.gain.value = 0; sec.connect(sortie); salle.connect(sortie);
  const frein = ctx.createDynamicsCompressor(); frein.threshold.value = -16; sortie.connect(frein); frein.connect(ctx.destination);
  const r = ctx.sampleRate, echo = ctx.createBuffer(2, r * 3.5, r); for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { b += (Math.random() * 2 - 1 - b) * .25; d[i] = b * Math.pow(1 - i / d.length, 2.6); } } salle.buffer = echo;
  // l'eau : deux souffles graves de durées différentes, dont le timbre dérive sans cesse
  const nappes = [[7.3, 210, .24, -.45], [11.9, 420, .09, .45]].map(([duree, f, g, cote]) => {
    const b = ctx.createBuffer(1, r * duree, r), d = b.getChannelData(0); let x = 0; for (let i = 0; i < d.length; i++) { x = x * .985 + (Math.random() * 2 - 1) * .11; d[i] = x; }
    const n = r * .6 | 0; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * Math.sqrt(k) + d[d.length - n + i] * Math.sqrt(1 - k); }   // raccord inaudible
    const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), v = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; s.loopEnd = duree - .6; l.type = 'lowpass'; l.frequency.value = f; v.gain.value = g; p.pan.value = cote; s.connect(l).connect(v).connect(p).connect(sec); s.start(); return { l, v, f, g };
  });
  const bulle = (t, f, g, cote) => { const o = ctx.createOscillator(), v = ctx.createGain(), p = ctx.createStereoPanner(), d = hasard(.05, .13); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * hasard(1.5, 2.3), t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .008); v.gain.exponentialRampToValueAtTime(.0001, t + d); p.pan.value = cote; o.connect(v).connect(p); p.connect(sec); p.connect(salle); o.start(t); o.stop(t + d + .02); };
  const GAMME = [110, 146.83, 164.81, 220, 246.94, 293.66, 329.63, 440];
  const note = t => { const f = GAMME[Math.random() * GAMME.length | 0], d = hasard(9, 16), v = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = hasard(-.6, .6); const g = .020 * Math.pow(220 / f, .35); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + d * .42); v.gain.linearRampToValueAtTime(0, t + d); for (const k of [.9985, 1.0015]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * k; o.connect(v); o.start(t); o.stop(t + d + .05); } v.connect(p); p.connect(salle); p.connect(sec); };
  let tb = 1.5, tn = 4, tv = 0, fini = 0;
  return {
    sortie,
    prevoir(jusqua) {   // on n'écrit que quelques secondes à l'avance, au hasard
      if (tb < fini - 5) tb = tn = tv = jusqua; fini = jusqua;
      while (tb < jusqua) { const n = 1 + (Math.random() ** 2 * 7 | 0), f = hasard(330, 900), c = hasard(-.7, .7); let t = tb; for (let i = 0; i < n; i++) { bulle(t, f * hasard(.8, 1.35), hasard(.012, .045), c + hasard(-.15, .15)); t += hasard(.05, .24); } tb += hasard(2.5, 13); }
      while (tn < jusqua) { note(tn); if (Math.random() < .4) note(tn + hasard(.5, 3)); tn += hasard(6, 17); }
      while (tv < jusqua) { for (const n of nappes) { n.l.frequency.linearRampToValueAtTime(n.f * hasard(.65, 1.6), tv + 6); n.v.gain.linearRampToValueAtTime(n.g * hasard(.55, 1.15), tv + 6); } tv += 6; }
    },
  };
}
export function creerSon() {
  let ctx, a, marche = false, minuterie;
  document.addEventListener('visibilitychange', () => { if (ctx && marche) document.hidden ? ctx.suspend() : ctx.resume(); });
  return () => {
    marche = !marche; if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); a = creerAmbiance(ctx); }
    clearTimeout(minuterie); const g = a.sortie.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    if (marche) { ctx.resume(); g.linearRampToValueAtTime(.9, t + 3); const suite = () => { a.prevoir(ctx.currentTime + 4); minuterie = setTimeout(suite, 1000); }; suite(); }
    else { g.linearRampToValueAtTime(0, t + 1.2); minuterie = setTimeout(() => ctx.suspend(), 1400); }
    return marche;
  };
}
