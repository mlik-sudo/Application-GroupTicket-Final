/* node essais/ordinateur.js : dans une fenêtre d'ordinateur, les onglets restent visibles et le bassin prend tout l'écran ; au format iPhone, rien ne change. */
const { chromium, devices } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const R = path.join(__dirname, "../risonatore"), T = { html: "text/html", mjs: "text/javascript", js: "text/javascript", css: "text/css", json: "application/json", wasm: "application/wasm" };
const s = http.createServer((q, r) => { const p = path.join(R, decodeURIComponent(new URL(q.url, "http://x").pathname.slice(1)) || "index.html"); if (!p.startsWith(R) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": T[p.split(".").pop()] || "application/octet-stream" }); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(ok => s.listen(8124, ok)); const n = await chromium.launch();
  for (const [nom, opt] of [["1440 x 560", { viewport: { width: 1440, height: 560 } }], ["900 x 420", { viewport: { width: 900, height: 420 } }], ["iPhone", devices["iPhone 13"]]]) {
    const c = await n.newContext({ ...opt, locale: "fr-CA" }), p = await c.newPage(), ici = nom === "iPhone"; await p.goto("http://localhost:8124/"); await p.locator('[data-a="musee"]').first().waitFor();
    const vus = () => p.evaluate(() => { const r = document.getElementById("onglets").getBoundingClientRect(); return r.height > 20 && r.top >= 0 && r.bottom <= innerHeight; }), tape = q => p.locator(q).first().evaluate(x => x.click());
    assert.equal(await vus(), !ici, nom + " : avant le musée"); if (!ici) { await tape('#onglets [data-v="calc"]'); assert.match(await p.locator("#vue").innerText(), /Choisis d’abord ton musée/); }
    await tape('[data-a="musee"]'); assert.ok(await vus()); await tape('#onglets [data-v="calc"]'); await tape('[data-a="nouveau"]'); assert.equal(await vus(), !ici, nom + " : groupe ouvert"); if (ici) await tape('[data-a="liste"]'); else { await tape('#onglets [data-v="calc"]'); assert.ok(await p.locator('[data-a="nouveau"]').isVisible(), "Calculatrice ramène à la liste"); }
    await tape('#onglets [data-v="bassin"]'); await p.locator('#commandes [data-a="plein"]').waitFor(); if (!ici) { const b = await p.locator('#commandes [data-a="plein"]').boundingBox(); await p.mouse.click(b.x + 20, b.y + 20); await p.waitForFunction(() => document.fullscreenElement && document.querySelector("#app.plein"));
      await p.evaluate(() => document.exitFullscreen()); await p.waitForFunction(() => !document.fullscreenElement && !document.querySelector("#app.plein")); assert.ok(await vus()); }
    else { await tape('#commandes [data-a="plein"]'); assert.equal(await p.evaluate(() => !!document.fullscreenElement), false); }
    console.log("✓ " + nom); await c.close(); }
  await n.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
