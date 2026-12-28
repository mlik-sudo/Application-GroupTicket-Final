/* node essais/safari.js [dossier de l'app] : le chemin Master A, calcul, Master B, calcul, dans le moteur de Safari (WebKit). */
const { webkit, devices } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const R = path.resolve(process.argv[2] || path.join(__dirname, "../risonatore")), F = path.join(__dirname, "fictif");
const TYPES = { html: "text/html", mjs: "text/javascript", js: "text/javascript", css: "text/css", webmanifest: "application/manifest+json", png: "image/png", woff2: "font/woff2", wasm: "application/wasm" };
const serveur = http.createServer((q, r) => { const f = decodeURIComponent(new URL(q.url, "http://x").pathname), p = path.join(R, f === "/" ? "index.html" : f);
  if (!p.startsWith(R) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[p.split(".").pop()] || "application/octet-stream" }); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(ok => serveur.listen(8124, ok)); fs.mkdirSync("captures", { recursive: true });
  const n = await webkit.launch(), p = await (await n.newContext({ ...devices["iPhone 13"], locale: "fr-CA", timezoneId: "America/Toronto" })).newPage(), erreurs = [];
  p.on("pageerror", e => { erreurs.push(String(e)); console.log("ERREUR", e.stack || e); }); p.on("console", m => m.type() === "error" && console.log("console :", m.text()));
  const a = (x, v) => p.locator(`[data-a="${x}"]${v !== undefined ? `[data-v="${v}"]` : ""}`).first(), tape = (x, v) => a(x, v).tap({ timeout: 15000 }), ecran = async t => { console.log(t, "|", (await p.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 330)); await p.screenshot({ path: `captures/${t}.png` }); };
  try {
    const pdf = async x => { await p.evaluate(() => { document.getElementById("f-pdf").value = ""; }); await p.setInputFiles("#f-pdf", `${F}/faux-master-${x}.pdf`); await a("installer").waitFor({ timeout: 60000 }); };
    const calcul = async () => { await tape("groupe"); if (await a("type").count()) await tape("type", "st"); await tape("etape", "Commencer"); for (const c of "42") await tape("touche", c); await tape("touche", "Fermer"); };
    await p.goto("http://localhost:8124/"); await tape("musee", "Biodôme"); await pdf("A"); await tape("installer"); await ecran("1-liste-A"); await calcul(); await ecran("2-calcul-A"); await tape("liste");
    await tape("onglet", "master"); await pdf("B"); await ecran("3-relecture-B"); await tape("installer"); await p.waitForTimeout(800); await ecran("4-apres-appui");
    assert.ok(await p.locator(".gr").count(), "la liste ne s'ouvre pas"); await calcul(); await ecran("5-calcul-B"); await tape("etape", "Comparer"); await ecran("6-comparer"); await tape("pareil"); await tape("etape", "Terminer"); await ecran("7-termine"); assert.match(await p.locator(".fini").innerText(), /c’est passé[\s\S]*42\s*personnes/); await tape("exigeant");
    await tape("suivant"); await p.fill("#q", "aca no"); await ecran("7b-recherche"); assert.match(await p.locator(".gr").first().innerText(), /Notre-Dame-du-Givre/); await p.fill("#q", ""); await tape("nouveau"); await tape("type", "sc"); await p.locator('[data-v="dictee"]').tap(); await p.fill("#dit", "50 élèves, 3 professeurs, 1 classe"); await ecran("8-dictee"); await tape("remplir");
    await tape("refaire"); assert.equal(await p.inputValue("#dit"), ""); await p.fill("#dit", "99 élèves"); await p.locator("#aide [data-a=refaire]").tap(); assert.equal(await p.inputValue("#dit"), ""); await p.fill("#dit", "50 élèves, 3 professeurs, 1 classe"); await ecran("8b-refaire"); await tape("remplir");
    await tape("liste"); await ecran("9-a-terminer"); assert.match(await p.locator(".encours").innerText(), /2\s*gratuités/); 
    await p.locator('[data-v="bilan"]').tap(); await ecran("9b-bilan"); assert.match(await p.locator("#feuille").innerText(), /1\s*Passages exigeants/); await p.evaluate(() => { window.partages = []; Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true }); Object.defineProperty(navigator, "share", { value: async x => { window.partages.push([x.files[0].name, x.files[0].type, navigator.userActivation?.isActive ?? true]); }, configurable: true }); }); await tape("durees"); await tape("imprimer"); await tape("telecharger"); await p.waitForFunction(() => window.partages.length === 2);
    { const [i, t] = await p.evaluate(() => window.partages); assert.doesNotMatch(i[0], /personnelle/); assert.match(t[0], /copie personnelle\.pdf$/); assert.deepEqual([i[1], t[1], i[2], t[2]], ["application/pdf", "application/pdf", true, true]); } await tape("fermer");
    await tape("onglet", "master"); await ecran("10-master"); assert.deepEqual(erreurs, []); console.log("✓ Safari simulé : tout le chemin passe");
  } catch (e) { await ecran("echec"); console.error("✗", e.message); process.exitCode = 1; }
  await n.close(); serveur.close();
})();
