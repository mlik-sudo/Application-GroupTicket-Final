"""Fabrique des preuves de paiement ENTIÈREMENT INVENTÉES (mise en page ressemblante, sans logo).
python3 essais/outils/fabriquer_preuves.py            -> essais/fictif/preuves/preuves.pdf et reponses.json
python3 essais/outils/fabriquer_preuves.py photos DIR -> en plus, de fausses photos dans DIR (demande opencv et pypdfium2)"""
import json, os, sys
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../fictif/preuves/")
for n, f in (("N", "Regular"), ("B", "Bold")): pdfmetrics.registerFont(TTFont(n, f"/usr/share/fonts/truetype/crosextra/Carlito-{f}.ttf"))
V = {"Jardin botanique": "Visite du Jardin", "Biodôme": "Visite du Biodôme", "Planétarium": "Spectacle Planétarium", "Insectarium": "Visite de l'Insectarium"}
# (sorte, musée, heure, quantité, prix)
def P(musee, h, x="", t=" TP.BU", ad=0, ai=0, et=0, en=0, g=0, **k):
    pre = f"XTRA {musee}" if x else V[musee]
    l = [(f"{pre} {n}{t}", q, p) for n, q, p in (("Adulte", ad, 10 if x else 15), ("Aîné", ai, 8.5 if x else 13.25), ("Étudiant", et, 7 if x else 11), ("Enfant", en, 5 if x else 7)) if q]
    if g: l.insert(1, (f"{pre} Grat Groupe BU" if x else f"{pre} Gratuité Groupe BU", g, 0))
    l += [(f"{pre} {n}", q, 0) for n, q in (("Gratuité Guide", k.get("guide", 0)), ("Gratuité Enseignant BU", k.get("prof", 0))) if q]
    return [(n, musee, h, q, p) for n, q, p in l]
C = [("P2", "9902374", "01/22/2027", "Autocars Modèle Tours inc.", P("Jardin botanique", "10:45", ad=23, ai=12, en=3, g=1, guide=1)),
  ("P1", "9900683", "01/18/2027", "Tours Fictifs du Nord", P("Biodôme", "13:30", ad=31, ai=9, en=4, g=3, guide=1)),
  ("XTRA", "9901856", "01/21/2027", "Agence Voyages Test", P("Biodôme", "10:15", ad=30, ai=9, g=1, guide=1) + P("Planétarium", "13:00", ad=30, ai=9, g=1, guide=1)),
  ("CAT", "9901902", "01/21/2027", "Voyages Exemple Deux", P("Biodôme", "10:15", ad=19, et=22, g=2, guide=1) + P("Insectarium", "14:00", "x", " Rés. BU", ad=19, et=22, g=2, guide=1)),
  ("ECOLE", "9902519", "01/25/2027", "École des Exemples", P("Biodôme", "09:30", t=" Rés. BU", ad=2, en=48, g=1, prof=2)),
  ("CAMP", "9902733", "01/26/2027", "Camp de jour Fictif", [("Visite du Biodôme Camp Adulte BU", "Biodôme", "10:00", 4, 3), ("Visite du Biodôme Camp Enfant BU", "Biodôme", "10:00", 33, 3), ("Visite du Biodôme Gratuité Groupe BU", "Biodôme", "10:00", 3, 0)])]
def page(c, no, date, client, lignes):
    W, H = letter; y = lambda v: H - v; f = lambda x: f"{x:.2f}"
    c.setFont("B", 9); c.drawCentredString(W / 2, y(48), "DOCUMENT FICTIF, DONNÉES INVENTÉES")
    c.setFont("B", 19); c.drawCentredString(W / 2, y(84), "Preuve de paiement"); c.line(110, y(90), 500, y(90))
    c.setFont("N", 10); c.drawRightString(W / 2 + 8, y(106), "No de réservation :"); c.setFont("B", 13); c.drawString(W / 2 + 12, y(106), no)
    c.setFont("B", 9); c.drawCentredString(W / 2, y(119), f"Date de la visite : {date}"); c.line(105, y(145), 505, y(145))
    for i, t in enumerate([client, "1, rue de l’Exemple", "Ville-Inventée, QC CA", "H0H0H0", "Téléphone : 5145550100", "Courriel : personne@exemple.invalid"]): c.setFont("B" if not i else "N", 10); c.drawString(108, y(162 + 11 * i), t)
    c.line(105, y(245), 505, y(245)); c.setFont("B", 9); c.drawString(105, y(264), "Ce document n’est pas valide pour une admission."); c.line(100, y(278), 510, y(278))
    c.setFont("B", 10.5); c.drawString(105, y(290), "Produit"); [c.drawCentredString(x, y(290), t) for x, t in ((330, "Quantité"), (391, "Prix"), (468, "Total"))]
    v, tot = 303, 0
    for n, m, h, q, p in lignes:
        t = f"{n} {m} Visit {date} {h}".split(" "); a = ""; c.setFont("N", 10)
        while t and c.stringWidth(f"{a} {t[0]}", "N", 10) < 182: a = f"{a} {t.pop(0)}".strip()
        c.drawString(105, y(v), a); c.drawString(105, y(v + 10.5), " ".join(t)); c.drawCentredString(330, y(v), str(q)); c.drawRightString(418, y(v), f(p)); c.drawRightString(510, y(v), f(q * p)); tot += q * p; v += 21
    c.drawString(105, y(v), "TPV !"); c.drawRightString(510, y(v + 9), "-" + f(tot)); c.drawString(105, y(v + 23), "xxxxxx"); c.drawRightString(510, y(v + 32), f(tot)); v += 52
    for t, x in (("TPS", tot * .0435), ("TVQ", tot * .0866), (None, 0), ("Total", tot), ("Paiements", -tot), ("Montant dû", 0)):
        if t: c.setFont("B", 10); c.drawString(362, y(v), t); c.setFont("N", 10); c.drawRightString(510, y(v), f(x))
        v += 13
    c.setFont("N", 9); c.drawString(85, y(700), "Nom en lettres moulées ______________________"); c.drawString(320, y(700), "Signature ______________________"); c.drawString(85, y(715), "Tél. : 514 555-0100"); c.showPage()
if __name__ == "__main__":
    c = canvas.Canvas(D + "preuves.pdf", pagesize=letter, invariant=1); c.setTitle("Preuves inventées"); [page(c, *x[1:]) for x in C]; c.save()
    json.dump([dict(cas=k, no=no, date=f"{d[6:]}-{d[:2]}-{d[3:5]}", lignes=[dict(libelle=n, musee=m, heure=h, q=q, prix=p) for n, m, h, q, p in l]) for k, no, d, _, l in C], open(D + "reponses.json", "w"), ensure_ascii=False, indent=1)
    if len(sys.argv) > 2:
        import numpy as np, cv2, pypdfium2
        os.makedirs(sys.argv[2], exist_ok=True); d = pypdfium2.PdfDocument(D + "preuves.pdf"); W, H = 3024, 4032
        for cond, ang, per, part, ombre, flou, bruit in (("facile", 1.5, .01, .92, .1, .8, 3), ("ordinaire", 5, .05, .85, .3, 1.2, 6), ("difficile", 10, .09, .75, .5, 2, 10), ("envers", 183, .03, .85, .2, 1, 5)):
            rng = np.random.default_rng(7)
            for i in range(len(d)):
                g = d[i].render(scale=300 / 72, grayscale=True).to_numpy().squeeze(); h, w = g.shape; g = np.where(g < 215, g + 20, 215).astype(np.uint8)
                a = np.radians(ang if ang > 90 else rng.uniform(-1, 1) * ang); k = part * min(W / w, H / h); q = np.float32([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) * k * (1 - per * rng.uniform(0, 1, (4, 1)).astype(np.float32))
                q = (q @ np.float32([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]) + np.float32([W / 2, H / 2])).astype(np.float32)
                im = cv2.warpPerspective(g, cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), q), (W, H), flags=cv2.INTER_AREA, borderValue=95).astype(np.float32)
                X = np.linspace(-.5, .5, W); im *= 1 - ombre / (1 + np.exp(-(X - rng.uniform(-.1, .2)) * 25)); im = cv2.GaussianBlur(im, (0, 0), flou)[..., None] * np.float32([.9, .97, 1]) + rng.normal(0, bruit, (H, W, 1)); cv2.imwrite(f"{sys.argv[2]}/{cond}-{i + 1}.jpg", np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 82])
