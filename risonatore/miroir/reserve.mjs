/* Les œuvres gardées : sur ce téléphone seulement, dans une réserve à part de la caisse. */
const ouvrir = () => new Promise((ok, non) => { const d = indexedDB.open("risonatore-miroir", 1); d.onupgradeneeded = () => d.result.createObjectStore("oeuvres", { keyPath: "id" }); d.onsuccess = () => ok(d.result); d.onerror = () => non(d.error); });
async function faire(mode, f) { const d = await ouvrir(); try { return await new Promise((ok, non) => { const t = d.transaction("oeuvres", mode), r = f(t.objectStore("oeuvres")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); } finally { d.close(); } }
export const garder = o => faire("readwrite", s => s.put(o));
export const toutes = async () => (await faire("readonly", s => s.getAll())).sort((a, b) => b.id - a.id);
export const enlever = id => faire("readwrite", s => s.delete(id));
