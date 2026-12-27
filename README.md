# Deal Radar — version 1

PWA installable sur iPhone, avec tableau de bord, ajout manuel d'annonces, filtres, tri et estimation de marge.

## Lancer en local
Le service worker nécessite un serveur HTTP(S). Dans le dossier du projet :
```bash
python3 -m http.server 8000
```
Puis ouvrir `http://localhost:8000`.

## Installer sur iPhone
1. Héberger le dossier sur un site HTTPS (par exemple GitHub Pages ou un hébergement statique).
2. Ouvrir l'adresse dans Safari sur l'iPhone.
3. Appuyer sur Partager → Sur l'écran d'accueil → Ajouter.

## Limites
- Les annonces sont ajoutées manuellement : aucun accès direct ni scraping Vinted.
- Les données sont stockées dans le stockage local du navigateur. Effacer les données du site peut les supprimer.
- Les marges sont indicatives : vérifier les frais réels, la demande, l'état, l'authenticité et les règles de la plateforme.
- Ne pas utiliser pour contourner les conditions d'utilisation d'un service.
