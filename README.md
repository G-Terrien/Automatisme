# Automatismes — Seconde & Première

Générateur de séances d'automatismes mathématiques, **calculables de tête, sans calculatrice**, pour les classes de Seconde et de Première. Préparation de la **partie automatismes de l'épreuve anticipée de mathématiques** (annexe « Automatismes évaluables », BO n° 24 du 12 juin 2025 — session 2027), alignée sur les cahiers d'automatismes Mathaléa (24 chapitres en 2nde, 28 en 1re).

[![Deploy GitHub Pages](https://github.com/G-Terrien/Automatisme/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/G-Terrien/Automatisme/actions/workflows/deploy-pages.yml)

## Utiliser l'application

**En ligne** : https://g-terrien.github.io/Automatisme/

**Hors ligne** : téléchargez [`automatismes.html`](automatismes.html) et ouvrez-le par double-clic dans un navigateur (Chrome, Edge ou Firefox). Aucune installation, aucune connexion, aucune dépendance.

## Fonctionnalités

- **251 modèles de questions paramétrés** : la banque est illimitée, deux séances successives sont différentes ;
- **Graine reproductible** : même configuration + même graine = mêmes questions, sur n'importe quelle machine (par défaut, la graine du jour) ;
- **Deux modes de réponse** : propositions (QCM avec distracteurs calqués sur les erreurs d'élèves) ou réponse courte avec comparaison tolérante ;
- **Séances équilibrées** : 2 à 6 questions couvrant des domaines variés (calcul, proportions, algèbre, fonctions, statistiques, probabilités, géométrie) ;
- **Séance partageable par lien** : « Copier le lien » reproduit exactement la séance chez un collègue ;
- **Vidéoprojection** plein écran (Espace = basculer sur la correction, Échap = fermer) ;
- **Course aux nombres** : 10 questions chronométrées (3 min) ;
- **Exports** : PNG de la séance, bilan en texte ou PNG, **impression A4** du sujet et du corrigé (feuilles séparées à distribuer) ;
- **Thème sombre/clair** (mémorisé).

## Architecture

| Fichier | Rôle |
|---|---|
| `automatismes.html` | Artefact final autonome (**assemblé, ne pas éditer à la main**) |
| `_ui_template.html` | Interface (HTML/CSS/JS), contient le marqueur `%%ENGINE%%` |
| `_engine_only.js` | Moteur de génération (ES5, ASCII, testable sous cscript) |
| `test_all_node.js` | Validation multiplateforme (`node test_all_node.js`) |
| `test_seeds_ref.json` | Sessions de référence pour la non-régression des graines |
| `tools/make_seeds_ref.js` | Régénération des références (uniquement si le générateur change volontairement) |
| `LISEZMOI.txt` | Documentation utilisateur de référence |
| `AGENTS.md` | Documentation technique (conventions, pipeline) |
| `cahier_automatismes_2nde.pdf` / `cahier_automatismes_1re.pdf` | Cahiers Mathaléa sources |

## Développement

```bash
node test_all_node.js        # assemblage + validation complète (doit finir sur « VALIDATION COMPLETE: OK »)
```

Chaque push sur `main` déclenche la validation puis le déploiement automatique du site (GitHub Actions → branche `gh-pages`).

## Licence & sources

Contenu pédagogique aligné sur les programmes officiels (BOEN) et les cahiers d'automatismes Mathaléa (PDF inclus pour référence). Projet d'enseignant, usage libre en classe.
