# Application-GroupTicket-Final

- `index.html` : la première application GroupTicket (2025), inchangée.
- `risonatore/` : Risonatore, qui prend la suite. Une app web pour iPhone, utilisable sans internet.

## Risonatore, première version

1. Importer le Master du jour, en photos ou en PDF.
2. Suivre la liste des groupes attendus et passés.
3. Calculer les gratuités, avec les quantités entrées au doigt ou à la dictée du clavier.
4. Vérifier une preuve de paiement, en photo ou en PDF : gratuités, XTRA, catégorie, tarif.

Tout se passe sur le téléphone : aucune photo, aucun PDF, aucune coordonnée n'est gardé ni envoyé. Les règles pas encore confirmées sont affichées « à confirmer ».

| Dossier | Rôle |
|---|---|
| `risonatore/noyau/regles.mjs` | Les règles de gratuité. **À relire chaque janvier.** |
| `risonatore/noyau/dictee.mjs` | D'une phrase dictée aux quantités |
| `risonatore/noyau/verifier.mjs`, `risonatore/verif/` | Le calcul à l'envers : trouver les fautes d'une preuve de paiement |
| `risonatore/noyau/journee.mjs` | La journée : groupes, états, sauvegarde |
| `risonatore/lecture/` | Lecture du Master (moteur repris d'Astrolabe, licences dans `licences/`) |
| `risonatore/app.mjs`, `style.css` | L'écran |
| `essais/` | Les tests, avec des documents entièrement inventés |

Après un changement : `node outils/version.mjs`, puis `node --test` et `node essais/parcours.js`.
Essayer sur un ordinateur : `python3 -m http.server`, puis ouvrir `http://localhost:8000/risonatore/`.
