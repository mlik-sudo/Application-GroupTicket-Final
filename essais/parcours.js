/* node essais/parcours.js [dossier de captures] [photos du Master…]
   Joue une journée dans un navigateur au format iPhone, puis coupe le serveur et recommence sans internet. */
const { chromium, devices } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const [, , sortie = "/tmp/captures", ...photos] = process.argv, R = path.join(__dirname, "../risonatore"), F = path.join(__dirname, "fictif");
const TYPES = { html: "text/html", mjs: "text/javascript", js: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json", png: "image/png", woff2: "font/woff2", wasm: "application/wasm" };
let ajout = ""; // simule une nouvelle version
const serveur = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/app\//, ""); if (!f) f = "index.html"; const p = path.join(R, f);
  if (!p.startsWith(R) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  let c = fs.readFileSync(p); if (f === "sw.js" && ajout) c = Buffer.from(String(c).replace(/risonatore-app-\w+/, "risonatore-app-" + ajout)); r.writeHead(200, { "Content-Type": TYPES[f.split(".").pop()] || "application/octet-stream", "Cache-Control": "max-age=600", "Content-Length": c.length }); r.end(c); });
(async () => {
  fs.mkdirSync(sortie, { recursive: true }); await new Promise(ok => serveur.listen(8123, ok));
  const n = await chromium.launch(), ctx = await n.newContext({ ...devices["iPhone 13"], locale: "fr-CA", timezoneId: "America/Toronto" }), p = await ctx.newPage(), erreurs = [], dehors = [];
  p.on("console", m => m.type() === "error" && erreurs.push(m.text())); p.on("pageerror", e => erreurs.push(String(e))); ctx.on("request", q => /^(http:\/\/localhost:8123\/app|blob:|data:)/.test(q.url()) || dehors.push(q.url()));
  let i = 0; const cap = async nom => { const large = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(large <= 0, "déborde : " + nom); await p.screenshot({ path: `${sortie}/${String(++i).padStart(2, "0")}-${nom}.png` }); };
  const a = (x, v) => p.locator(`[data-a="${x}"]${v !== undefined ? `[data-v="${v}"]` : ""}`).first(), tape = async (x, v) => a(x, v).tap(), lit = s => p.locator(s).innerText(), etape = t => console.log("✓", t);
  const pdfB = async () => { await p.evaluate(() => { document.getElementById("f-pdf").value = ""; }); await p.setInputFiles("#f-pdf", F + "/faux-master-B.pdf"); }; // l'app vide le champ au toucher
  const pdfA = async () => { await p.evaluate(() => { document.getElementById("f-pdf").value = ""; }); await p.setInputFiles("#f-pdf", F + "/faux-master-A.pdf"); };
  const pave = async t => { for (const c of t) await tape("touche", c); };

  const rep = JSON.parse(fs.readFileSync(F + "/reponses-B.json")), [j, m, an] = rep.jour.split("-"), horloge = (d, h) => p.clock.setFixedTime(new Date(+an, m - 1, +j + d, h)); await horloge(0, 10);
  await p.goto("http://localhost:8123/app/"); await cap("bienvenue"); await tape("musee", "Biodôme"); await p.getByText("Prête à fonctionner sans internet").waitFor({ timeout: 60000 }); await cap("debut"); etape("ouverture, préparation hors ligne");
  await p.setInputFiles("#f-pdf", { name: "autre.pdf", mimeType: "application/pdf", buffer: Buffer.from("pas un pdf") }); await p.getByText("Ce PDF ne s’ouvre pas").waitFor(); await cap("pdf-abime"); etape("PDF abîmé refusé");
  await p.setInputFiles("#f-pdf", F + "/faux-master-B.pdf"); await a("installer").waitFor({ timeout: 30000 }); await cap("relecture");
  const ici = rep.groupes.filter(g => g.activites.some(x => x.site === "Biodôme" && x.date === rep.jour)); assert.equal(await p.locator(".rl").count(), ici.length); await tape("installer");
  assert.equal(await p.locator(".gr").count(), ici.length); await cap("liste"); await tape("tri", "c"); await cap("liste-categories"); await tape("tri", "h"); etape(`Master B en PDF : ${ici.length} groupes au Biodôme`);

  // un scolaire, au doigt
  const ecole = ici.find(g => /^école/i.test(g.nom)); await p.fill("#q", ecole.no); assert.equal(await p.locator(".gr").count(), 1); await tape("groupe", "n" + ecole.no); await cap("ecole"); await tape("etape", "Commencer");
  await pave("50"); await tape("touche", "Suivant"); await pave("3"); await tape("touche", "Suivant"); await cap("pave"); await pave("1"); await tape("touche", "Fermer"); assert.match(await lit(".res"), /2\s*gratuités[\s\S]*2\s*adultes[\s\S]*50\s*payants/); await cap("ecole-resultat");
  await p.locator('[data-v="types"]').tap(); await tape("type", "to"); assert.match(await lit("#vue"), /3\s*professeurs : maintenant comptés[\s\S]*53\s*personnes/); assert.match(await lit(".res"), /51\s*payants/); await cap("ecole-tour"); await p.locator('[data-v="types"]').tap(); await tape("type", "sc"); await tape("effacer");
  await p.locator('[data-v="dictee"]').tap(); await p.fill("#dit", "2 classes, 25 élèves chacune"); assert.ok(await p.locator("#remplir").isDisabled()); await cap("dictee-piege"); await p.fill("#dit", "50 élèves, 3 professeurs, 1 classe"); await tape("remplir"); assert.match(await lit(".res"), /2\s*gratuités/);
  await tape("etape", "Comparer"); await tape("ecart"); await cap("comparer"); await tape("pareil"); await tape("etape", "Terminer"); assert.match(await lit("#haut"), /53\s*personnes/); await tape("filtre", "ok"); assert.equal(await p.locator(".gr.ok").count(), 1); await cap("passes"); etape("scolaire au doigt, 2 gratuités, 53 personnes");
  await p.reload(); assert.match(await lit("#haut"), /53\s*personnes/); etape("rechargé, rien de perdu");

  // imprévu, à la voix
  await tape("nouveau"); await p.fill('[data-i="xnom"]', "Club <b>& Cie"); await cap("imprevu"); await tape("type", "st"); await p.locator('[data-v="dictee"]').tap(); await p.fill("#dit", "10 adultes, 15 enfants, 2 seniors, 4 moniteurs"); await cap("dictee");
  await tape("remplir"); assert.match(await lit(".res"), /1\s*gratuité[\s\S]*26\s*payants/); await cap("dictee-remplie"); assert.match(await lit("#haut h1"), /Club <b>& Cie/);
  await p.locator('[data-v="musees"]').tap(); await tape("vis", "Planétarium|avant"); await tape("divise"); await cap("musees"); await tape("fermer"); await cap("xtra"); await tape("etape", "Comparer"); await cap("comparer-xtra"); await tape("pareil"); await tape("etape", "Terminer"); etape("imprévu à la dictée, XTRA, divisé");
  await p.locator('[data-v="bilan"]').tap(); await cap("bilan"); await tape("cloturer"); assert.match(await lit("#flt"), /^0\s*Attendus/); await tape("annuler"); assert.doesNotMatch(await lit("#flt"), /^0\s*Attendus/);
  await tape("nouveau"); await p.fill('[data-i="xno"]', ecole.no); await cap("numero-double"); await p.fill('[data-i="xnom"]', "Erreur"); await tape("liste"); await tape("filtre", "tous"); await p.locator(".gr", { hasText: "Erreur" }).locator(".tk").tap(); await p.locator('[data-v^="enlever|"]').tap(); assert.equal(await p.locator(".gr", { hasText: "Erreur" }).count(), 0);
  const autre = ici.find(g => g !== ecole); await p.locator(`[data-v="etat|n${autre.no}"]`).tap(); await cap("etat"); await tape("vers", `np|n${autre.no}`); await tape("annuler"); await p.locator('[data-v="musee"]').tap(); await tape("musee", "Planétarium"); assert.match(await lit("#haut"), /0\s*personne/); await p.locator('[data-v="musee"]').tap(); await tape("musee", "Biodôme"); assert.match(await lit("#haut"), /80\s*personnes/); etape("états, annulation, changement de musée");

  // photos
  if (photos.length) { await tape("debut"); const t = Date.now(); await p.setInputFiles("#f-photos", photos); await p.waitForTimeout(800); await cap("photos-lecture"); await p.waitForFunction(() => { const x = document.querySelector('[data-a="relire"]'); return x && !x.disabled; }, null, { timeout: 180000 }); await cap("photos-lues"); console.log("  photos :", photos.length, "en", Math.round((Date.now() - t) / 1000), "s"); await tape("relire"); await cap("photos-relecture"); console.log((await p.locator(".rl > button").allInnerTexts()).map(x => "  " + x.replace(/\s+/g, " ")).join("\n")); await tape("installer"); await cap("photos-liste"); assert.match(await lit("#haut"), /80\s*personnes/); etape("photos lues, passages gardés"); }
  const mem = await p.evaluate(() => JSON.stringify(localStorage)); assert.doesNotMatch(mem, /@|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/); etape("aucun courriel ni téléphone enregistré");

  // nouvelle version proposée, jamais imposée
  ajout = "essai2"; await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await a("maj").waitFor({ timeout: 20000 }); await cap("mise-a-jour"); await Promise.all([p.waitForEvent("load"), tape("maj")]); await p.locator("#haut h1").waitFor(); assert.match(await lit("#haut"), /80\s*personnes/); await p.waitForFunction(async () => (await caches.keys()).filter(k => k.startsWith("risonatore-app-")).join() === "risonatore-app-essai2"); etape("mise à jour, données gardées");

  // plus de serveur du tout
  await new Promise(ok => { serveur.close(ok); serveur.closeAllConnections(); }); await p.reload(); assert.match(await lit("#haut"), /80\s*personnes/); await tape("debut");
  await p.setInputFiles("#f-pdf", F + "/faux-master-A.pdf"); await a("installer").waitFor({ timeout: 30000 }); await tape("pages"); await tape("quitter-import"); await tape("abandonner"); etape("serveur coupé : app et PDF marchent");
  if (photos.length) { await tape("debut"); await p.setInputFiles("#f-cam", photos[0]); await p.waitForFunction(() => { const x = document.querySelector('[data-a="relire"]'); return x && !x.disabled; }, null, { timeout: 90000 }); etape("serveur coupé : photo lue"); }
  if (photos.length) { await tape("quitter-import"); await tape("abandonner"); }
  await horloge(1, 9); await p.reload(); await cap("lendemain"); await tape("debut"); await pdfB(); await a("installer").waitFor(); await cap("autre-jour"); await tape("meme-jour"); assert.match(await lit("#haut"), /80\s*personnes/); await tape("debut"); await pdfB(); await tape("installer"); assert.match(await lit("#haut"), /0\s*personne/); await tape("annuler"); assert.match(await lit("#haut"), /80\s*personnes/); await tape("debut"); await pdfB(); await tape("installer"); assert.match(await lit("#haut"), /0\s*personne/); etape("lendemain : nouvelle journée à neuf");
  // premier essai de Saheb : Master A, un groupe commencé, puis Master B d'une autre date ; un seul geste mène à la caisse
  await horloge(-40, 16); await tape("debut"); await pdfA(); await tape("installer"); await tape("groupe"); if (await a("type").count()) await tape("type", "st"); await tape("plus"); await tape("liste"); await tape("debut"); await pdfB(); await tape("pages"); await cap("pages"); await tape("relire"); await cap("remplacer"); await tape("installer");
  assert.equal(await p.locator(".gr").count(), ici.length); await cap("liste-remplacee"); await tape("groupe"); assert.ok(await p.locator('[data-a="etape"],[data-a="type"]').count()); await tape("liste"); etape("Master A, puis Master B : la liste et le calcul s'ouvrent");
  await tape("groupe"); await p.setViewportSize({ width: 320, height: 568 }); await cap("petit-ecran"); await p.locator('[data-v="dictee"]').tap(); await p.evaluate(() => document.documentElement.style.setProperty("--vv", "300px")); await p.fill("#dit", "10 adultes, 15 enfants, 4 moniteurs"); const boites = await p.evaluate(() => [".note", "#remplir"].map(s => document.querySelector("dialog " + s).getBoundingClientRect()).map(r => [r.top, r.bottom])); assert.ok(boites[0][1] <= boites[1][0] && boites[1][1] <= 300, "avis visible au-dessus du clavier : " + JSON.stringify(boites)); await cap("petit-dictee"); await tape("fermer"); await p.emulateMedia({ colorScheme: "dark" }); await cap("sombre");
  assert.deepEqual(erreurs.filter(e => !/ERR_CONNECTION|Failed to load resource/.test(e)), []); assert.deepEqual(dehors, []); etape("aucune erreur, aucune requête vers l'extérieur"); await n.close();
})().catch(e => { console.error("✗", e); process.exit(1); });
