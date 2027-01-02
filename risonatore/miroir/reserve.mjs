/* Les œuvres gardées : sur ce téléphone seulement, dans une réserve à part de la caisse. */
const ouvrir = () => new Promise((ok, non) => { const d = indexedDB.open("risonatore-miroir", 1); d.onupgradeneeded = () => d.result.createObjectStore("oeuvres", { keyPath: "id" }); d.onsuccess = () => ok(d.result); d.onerror = () => non(d.error); });
async function faire(mode, f) { const d = await ouvrir(); try { return await new Promise((ok, non) => { const t = d.transaction("oeuvres", mode), r = f(t.objectStore("oeuvres")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); } finally { d.close(); } }
// Les images sont rangées en octets, pas en « Blob » : Safari refuse parfois d'enregistrer un Blob
const octets = async b => b && { type: b.type, o: await b.arrayBuffer() }, blob = x => x?.o ? new Blob([x.o], { type: x.type }) : x;
export const garder = async o => { const p = { ...o, image: await octets(o.image), loupe: await octets(o.loupe) }; return faire("readwrite", s => s.put(p)); };
export const toutes = async () => (await faire("readonly", s => s.getAll())).map(o => ({ ...o, image: blob(o.image), loupe: blob(o.loupe) })).sort((a, b) => b.id - a.id);
export const enlever = id => faire("readwrite", s => s.delete(id));
