/* Les petits outils d'écriture de l'écran, partagés par toutes les pages. */
export const NB = "\u00a0";
export const pl = (n, s) => n + NB + (n > 1 ? s.replace(/( |$)/, "s$1") : s);
export const esc = t => String(t ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
export const hm = m => m === null || m === undefined ? "?" : `${Math.floor(m / 60)}${NB}h${NB}${String(m % 60).padStart(2, "0")}`;
export const b = (a, txt, cl = "", v = "", plus = "") => `<button data-a="${a}" ${v !== "" ? `data-v="${esc(v)}"` : ""} class="${cl}" ${plus}>${txt}</button>`;
