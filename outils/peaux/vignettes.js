// Les petites images des koïs dans la liste du Bassin : les vrais poissons en 3D, de profil.  node outils/peaux/vignettes.js
const { chromium } = require("playwright"), fs = require("fs"), http = require("http"), path = require("path"), R = path.join(__dirname, "../../risonatore");
const TYPES = { ".mjs": "text/javascript", ".js": "text/javascript", ".webp": "image/webp", ".html": "text/html" };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split("?")[0])); if (q.url === "/v") { r.setHeader("content-type", "text/html"); return r.end("<body>"); } if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", TYPES[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(r); }).listen(0);
  const n = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await n.newPage(); p.on("pageerror", e => console.log(e.message));
  await p.goto(`http://localhost:${s.address().port}/v`);
  for (const f of ["koi-kohaku", "koi-sanke", "koi-asagi"]) {
    const u = await p.evaluate(async f => { const T = await import("/bassin/lib/three.module.min.js"), { fabriquerPoisson, ALLURES } = await import("/bassin/poissons.mjs");
      const c = document.createElement("canvas"), g = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); g.setSize(576, 360, false);
      const S = new T.Scene(), { geo } = fabriquerPoisson(f, true, 1.14), A = ALLURES[f], F = geo.attributes._fin, col = []; const peau = await new T.TextureLoader().loadAsync(`/bassin/modeles/${f}-peau.webp`); peau.colorSpace = T.SRGBColorSpace;
      for (let i = 0; i < F.count; i++) { const k = Math.round(F.getX(i)); col.push(...(k === 0 ? [1, 1, 1] : k >= 6 ? [.02, .02, .03] : (k === 1 ? A.h : A.b).map(v => Math.min(1, v * 1.25))), k === 0 ? 1 : 0); }
      geo.setAttribute("color", new T.Float32BufferAttribute(col, 4));
      const m = new T.MeshStandardMaterial({ map: peau, roughness: .42, side: T.DoubleSide }); m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 color;varying vec4 vC;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvC=color;"); q.fragmentShader = q.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vC;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb=mix(vC.rgb,diffuseColor.rgb,step(.5,vC.a));"); };
      const o = new T.Mesh(geo, m); S.add(o, new T.HemisphereLight(0xffffff, 0x8fa5b0, 2.2)); const l = new T.DirectionalLight(0xffffff, 2); l.position.set(.4, 1.2, 1); S.add(l); o.rotation.x = .28;
      const k = new T.OrthographicCamera(-.66, .66, .4125, -.4125, .1, 10); k.position.set(0, 0, 3); g.render(S, k); const d = document.createElement("canvas"); d.width = 192; d.height = 120; const x = d.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, 192, 120); return d.toDataURL("image/webp", .9); }, f);
    fs.writeFileSync(path.join(R, `bassin/vignettes/${f}.webp`), Buffer.from(u.split(",")[1], "base64")); }
  await n.close(); s.close();
})();
