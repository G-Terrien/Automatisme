# AGENTS.md — Automatismes

## Genese du projet
Application web de **generation automatisee d automatismes mathematiques** (mode propositions ou reponse courte) pour le lycee (Seconde & Premiere), concue comme un "rituel debut d'heure". Un seul fichier HTML autonome, sans dependance, deployable en double-cliquant dans un navigateur.

- **Auteur** : enseignant de mathematiques
- **Objectif** : preparation a l **epreuve anticipee de mathematiques de Premiere** (sans calculatrice, partie automatismes)
- **Referentiels** : cahiers d'automatismes Mathalea (Seconde, 24 chapitres ; Premiere, 28 chapitres) alignes sur les BO 2026 — PDF sources `cahier_automatismes_2nde.pdf` et `cahier_automatismes_1re.pdf`
- **Contrainte technique majeure** : ES5 pur, testable avec `cscript` (Windows Script Host / JScript)
  - Aucune fonction flechee, `let`/`const`, litteraux template, `Math.imul`, `Array.prototype.indexOf/filter` (JScript = ES3 ; polyfills fournis uniquement dans les stubs DOM de `_test_all.js`)
  - Cordes en guillemets doubles uniquement
  - **ASCII pur dans le code moteur** (pas d accents, pas de caracteres speciaux) : cscript lit les .js en ANSI ; les symboles mathematiques passent par le mini-LaTeX (`\pi`, `\circ`, `\le`...)
- **Toutes les questions sont generiques, parametrees et calculables de tete** (valeurs petites et propres, resultats entiers ou fractions simples)

---

## Architecture

```
_ui_template.html   +   _engine_only.js
 (HTML + CSS + UI JS)   (moteur de calcul pur)
        |                      |
        |  %%ENGINE%%         |
        v                      v
      _assemble.js  ------>  automatismes.html  (artefact final)
       (cscript)                (fichier unique deployable)

  _test_all.js     = validation COMPLETE en un seul fichier (cscript) :
                     etape 0 assemble le HTML, puis teste moteur (3000 questions,
                     options uniques), robustesse par chapitre (2nde+1re),
                     generation multi-themes + rotation de graine, mode reponse courte (reponse attendue partout, comparaison sameAnswer, XML ouvert), audit qualite
                     (LaTeX, decimaux, doublons ; dump _audit_dump.txt pour revue
                     manuelle), CSS critique, ids, accents fr(), flux UI (stubs DOM
                     en memoire, eval du JS extrait), validite XML des exports PNG
                     par template. Sortie : "VALIDATION COMPLETE: OK" + exit 0.

  LISEZMOI.txt     = documentation de reference utilisateur (graine, modes,
                     contenu, limites) ; a maintenir lors des evolutions.
```

### Pipeline de build

```bash
node test_all_node.js     # TOUT en un, multiplateforme : assemblage + 7 sections de validation
                           # (doit finir sur "VALIDATION COMPLETE: OK", exit 0)
cscript //nologo _test_all.js   # variante Windows historique (meme seuil de validation)
```

---

## Chapitrage et selection

L UI propose la selection **par chapitres, avec la numerotation exacte des cahiers Mathalea** :

- **Seconde : 24 chapitres** (cahier 2nde, numerotation exacte)
- **Premiere : 28 chapitres** (cahier 1re, numerotation exacte)

Chaque chapitre liste un ou plusieurs themes fins (structure `CHAPTERS` du moteur) ; cocher un chapitre selectionne ses themes (`themesForChapters`). La **differenciation 2nde/1re** est assure par :

- des listes de chapitres differentes (le chapitrage des deux cahiers differe, ex. ch 3 : « Passer du pourcentage au coefficient » en 2nde vs « Calculer et utiliser un taux d evolution » en 1re ; les evolutions successives/reciproques n existent qu en 1re, ch 4-5) ;
- des themes reserves a la 1re (Probabilites conditionnelles, Etude graphique, Taux global d evolution, Evolution reciproque) ;
- des templates specifiques 1re (expressions composees, factorisation puis produit nul, signe depuis deux valeurs...) ;
- le changement de niveau purge la selection (les titres de chapitres different).

## Contenu moteur (251 templates, 30 themes fins)

Themes fins par chapitre (2nde / 1re selon le cahier) :

| Chapitre (extrait) | Themes fins |
|---|---|
| Proportions | Proportions |
| Pourcentages | Pourcentages |
| Taux d evolution (2nde : CM ; 1re : ch 3-5) | Taux d evolution, Taux global d evolution, Evolution reciproque |
| Comparer deux nombres | Comparer deux nombres |
| Ordre de grandeur | Ordre de grandeur |
| Fractions / Puissances / Ecritures / Conversions | Fractions, Puissances, Nombres et ecritures, Conversions d unites |
| Calcul litteral / Developper factoriser | Calcul litteral, Developper et factoriser |
| Equations / Inequations / Isoler / Problemes | Equations, Inequations et signe, Isoler une variable, Resoudre un probleme |
| Fonctions | Images et antecedents, Equation de courbe, Fonctions affines, Lecture graphique droites, Etude graphique (1re) |
| Stats et probas | Indicateurs statistiques, Lire des donnees, Probabilites, Probabilites conditionnelles (1re) |
| Geometrie | Reperage, Perimetres aires et volumes, Pythagore Thales trigonometrie |
| Lecture graphique (SVG genere) | Lecture graphique : droites (image, antecedent, ordonnee a l origine, zero, signe, point marque), paraboles (sommet, nombre d antecedents, image, antecedents), hyperboles et racine carree (image, antecedent) ; Lecture graphique droites : coefficient directeur (lecture), comparaison de deux droites ; diagrammes en barres rattaches au theme Lire des donnees (chapitre stats) |

- Les notions communes aux deux cahiers sont disponibles aux deux niveaux ; `buildCatalog` enregistre chaque template sous tous les niveaux qu il peut produire (40 echantillons).
- **Lecture graphique** : les graphiques sont generes en SVG procedurural dans le moteur (grille a coordonnees entieres, droites, paraboles exactes via Bezier quadratique, diagrammes en barres) — chaque valeur est lisible sur le quadrillage et calculable de tete. Les tableaux de variations et de signes issus d une courbe sont dresses sur la seule fenetre d abscisses visible (bornes `xL`/`xR` passees a `svgVarTable`/`svgVarTableN`/`svgSignTable`/`svgSignTableN` ; defaut `-inf`/`+inf` pour les usages algebriques) ; pour les courbes a variations, les bornes sont les points de sortie des queues (`waveTail`, arrondies vers l interieur). La recherche d antecedents comporte des cas a plusieurs antecedents : parabole coupee par une droite en pointilles (2 antecedents par symetrie) et courbe coupeant l axe des abscisses (antecedents de 0). Les corrections des deux templates de tableaux (variations, signes) affichent le vrai tableau SVG suivi de la phrase d explication (pas seulement une description). Le theme est rattache aux chapitres 16 (2nde) et 18 (1re) ; le theme derive **Lecture graphique droites** (coefficient directeur, comparaison de deux droites) est rattache aux chapitres 18 (2nde) et 20 (1re). Le SVG passe dans les exports PNG (valide XML par template) et est remplace par [graphique] dans le bilan texte.
- Types purement graphiques (tracer, placer) et non mentaux (gros systemes, arrondis trigo) des cahiers : volontairement exclus.
- **Plages de tirage elargies** (2 vagues, 98 templates) : parametres sur des ranges larges (fractions jusqu au denominateur 12, conversions jusqu a 4 chiffres, pools etendus) tout en restant calculables de tete ; les templates a decimaux formatent TOUJOURS via `decT`/`dec` (jamais `.toString()` brut - artefacts flottants JS)
- Les templates a decimaux formatent TOUJOURS les valeurs via `decT`/`dec` (jamais `.toString()` brut : artefacts flottants JS type `0,7999999999999999`).
- **Revue cahiers (10/2026)** : 12 templates ajoutes (volume cone, prisme, aire demi-disque ; inequation x^2 exterieure ; factorisation carre parfait ; substitution entiere et fractionnaire ; fonctions de reference ; inequation racine carree ; somme de puissances ; relation d evolution ; hypotenuse remarquable ; double Pythagore) et extensions (secteur semi-circulaire dans « Angle d un secteur », repere non canonique (L ; I, J) dans « Coordonnees d un point », `svgPie` respecte total=180) ; correctifs : etiquette Thales emboitee = AB (etait lue MB), entree fr() « velo » retiree (affichait « Develo-pper »), fr() complete (cone, adherents, annee, designe, reference, evaluer, controler, decimaux, etapes...)
- **Version 0.8** : robustesse des graines — `normSeed(v)` (cote UI) ramene toute graine saisie dans ]0 ; 2^31-1[ par modulo 2147483647 (Mulberry32 tronque a 32 bits signes, evite les collisions silencieuses) ; derivation genCourse alignee sur genSession (`seed*31 + qi*1013`) ; la course aux nombres devient reproductible (elle utilise la graine du champ au lieu d un tirage aleatoire) ; nouveau test 4b dans test_all_node.js (course : meme graine = memes questions, graine differente = questions differentes)
- **Version 0.9** : equilibrage des domaines dans genSession (THEME_DOMAINS, 7 domaines ; une seance melangee evite deux questions du meme domaine tant qu'un domaine inutilise reste disponible, deterministe par graine) ; seance partageable par URL (params niv/mode/n/graine/ch=numeros de chapitres, appliques a l ouverture + bouton "Copier le lien"/sessionUrl) ; impression sujet et corrige SEPARES (printBtn/printCorrBtn, printBuildDoc(mode)) ; theme clair (body.light, bouton themeBtn, localStorage) ; non-regression des graines (section 8 de test_all_node.js + test_seeds_ref.json regenere via tools/make_seeds_ref.js, UNIQUEMENT si changement volontaire) ; section 9 d equilibrage ; README.md avec badge CI
- **Version 0.7** : questions en deux temps "Verifier que ... puis en deduire ..." (2 templates : racine de trinome puis produit nul ; ecriture (a-b)(a+b) puis identite remarquable) ; impression A4 (bouton printBtn, #printRoot, CSS @media print : sujet avec espace de reponse puis corrige sur page separee) ; test_all_node.js (portage multiplateforme de _test_all.js : assemblage, 3000 questions, robustesse par chapitre, rotation de graine, reponses ouvertes, XML des SVG, checks statiques UI) ; workflow GitHub Actions deploy-pages.yml (push main -> assemblage + validation Node -> publication automatique de index.html sur gh-pages ; pull_request vers main -> assemblage + validation seulement, sans deploiement)
(Version 0.8 : equilibrage des domaines, lien partageable, impression separee, theme clair, non-regression des graines, README)
- **Audit BO n.24 du 12/06/2025 + sujets zero / bac blancs (version 0.6)** : conformite verifiee contre l annexe "Automatismes evaluables" (session 2027) ; ajouts de 2 templates (Coefficient directeur (deux points), Identifier la droite (equation), ce dernier openOk: false) et extension 2nde de 2 templates existants (Equation reduite d une droite (lecture), Inequations (lecture graphique)) ; fusion ergonomique des familles de sous-types (2 a 4 familles par chapitre : Pourcentages, Evolution reciproque, Fractions, Nombres et ecritures, Calcul litteral, Indicateurs statistiques, Probabilites) ; "Unites informatiques" conserve (presente dans les cahiers) malgre son absence de la liste BO
- **Audit BO (10/2026)** : conformite verifiee item par item contre les sections « Automatismes » des 3 programmes officiels (seconde GT, 1re generale, 1re technologique - listes 1re identiques) ; 4 manques comblees par les templates 257-260 (Lire un histogramme avec `svgHist`, Lire un nuage de points, Perimetre d un triangle, Aire d un rectangle), tous aux deux niveaux ; familles mises a jour (« Diagrammes en barres et histogrammes », nouvelle famille « Nuages de points », Perimetres/Aires) ; hors perimetre assumes : tracer une droite, placer un point (taches graphiques pures, exclues aussi des cahiers)

### Generation

- PRNG Mulberry32 avec `mul32` maison (pas de `Math.imul`)
- Graine = date du jour (reproductible jour par jour)
- **Nombre de questions (2 a 6, defaut 4)** : selecteur a cote du mode de reponse ; `genSession(niveau, themes, seed, subtypes, mode, count)` borne `count` dans [2 ; 6] (defaut 4 si absent). Grille seance 3 colonnes (2 colonnes pour 2 ou 4 questions, classe `g2`) ; projection adaptee (classes `g2`/`g3`/`g4` sur `.ovgrid`)
- en mode propositions : 4 choix dont 1 correct + 3 distracteurs plausibles (erreurs frequentes eleves)
- **Aucun doublon garanti** (3 couches) : `genOne` rejette toute question dont les 4 options se repetent (retry x40) ; `genSession` maintient un `seenStmt` des enonces deja sortis — deux questions de meme enonce ne peuvent jamais coexister dans une seance ; la rotation par graine (decalage `seed*7`) fait explorer des chapitres differents d un jour a l autre (verifie par `_test_all.js` : 6/6 themes distincts sur deux jours consecutifs)
- Filtre par chapitres (coche/decoche, tout cocher)
- **Mode de reponse (propositions / reponse courte)** : case a cocher entre le niveau et la graine. Cochee : 4 propositions par question. Decochee : aucune proposition, l eleve redige une reponse courte ; `genSession(niveau, themes, seed, subtypes, mode)` filtre via `openOkMap()` les 18 templates `openOk: false` (donnees ou reponse dans les propositions) ; chaque question ouverte porte `answer` (reponse attendue) et `answerAlt` (variantes acceptees) ; 8 enonces dependant des propositions portent une reformulation `stmtOpen` ; la comparaison tolerant `sameAnswer` (cote UI : accents, LaTeX, unites, fractions equivalentes, ordre des solutions) alimente score, bilan et exports
- **Choix du type de question (optionnel)** : bouton (v) sur chaque chapitre -> familles de sous-types (2 a 5 par chapitre, `SUBTYPE_FAMILIES` cote moteur + `subtypeFamilies(theme)`, calquees sur les rubriques des cahiers ; famille « Autres » de secours pour tout sous-type non mappe) ; cocher une famille la selectionne en bloc, ▸ la deploie en sous-types individuels ; cocher des sous-types ne garde que ceux-la lors de la generation (`genSession(niveau, themes, seed, subtypes)` + `subtypeMap()` cote moteur ; deselectionner un chapitre oublie ses types)
- **Course aux nombres** : bouton du panneau de configuration ; `genCourse(niveau, seed, count)` (moteur) tire 10 questions ouvertes dans un pool transversal de sous-types mentaux (`COURSE_SUBS`, 22 entrees) ; chrono 3 min (`setInterval`, stubbe dans `_test_all.js`), correction automatique a l expiration, purge par toute generation normale ; le mode passe en reponse courte le temps de la course
- **Refresh** (hasard) : bouton « Refresh : nouvelles donnees » (config) et « Refresh » (barre de la seance) — regenere la seance avec une graine aleatoire, memes chapitres ; toutes les valeurs restent calcuables de tete par construction (contraintes mentales des templates + retry du moteur)
- Mode projection : plein ecran natif (API Fullscreen a l ouverture), **les questions en grille occupant tout l ecran** (3 colonnes x 2 lignes par defaut, adaptee au nombre de questions ; cartes etirees, polices en clamp/vh) ; si le contenu depasse l ecran (corriges longs, petit videoprojecteur), la zone defile verticalement (`.overlay-body` scrollable, `.ovgrid` dimensionnee par son contenu via `flex: 1 0 auto`) ; bouton « Voir la correction » (ou Espace) pour basculer sur la **correction sans les mauvaises reponses** (bonne reponse en vert + corrige commente) ; Echap pour fermer (et sortir du plein ecran)
- **Export PNG** (bouton « Exporter image ») : UN clic = UN PNG. Exporte la seance complete (questions + bonne reponse en vert + corrige commente) en fond clair, `automatismes_<niveau>_<graine>.png`, a tout moment (avant ou apres correction). Implementation sans dependance : rendu via SVG `foreignObject` (theme clair dedie `EXP_CSS`), rasterisation canvas x2, telechargement via `toDataURL`. Toutes les entites produites par `mathToHtml` (dont `&rArr;`, `&middot;`) sont converties par `xmlEnt` — verifie automatiquement sur les 251 templates par `_test_all.js` (MSXML).
- **Bilan de seance** (panneau « 3. Bilan ») : apparait apres « Corriger la seance » — score, les questions de la seance avec la bonne reponse, la reponse de l eleve et le corrige. Recuperation pour mise en ligne : « Copier le bilan (texte) » (presse-papiers, conversion LaTeX->texte brut par `mathToText`) et « Exporter le bilan (PNG) » (meme mecanisme SVG que l export, fichier `bilan_<niveau>_<graine>.png`).
- Helpers maison : `term(n)` ("+5"/"-5", "" si 0), `cx(a)` ("x"/"-x"/"3x"), `dec`/`decT` (decimaux francais, zeros trims)
- Plages elargies par 2 vagues de scripts one-shot (98 templates), depuis supprimes ; methode conservee : dumper les templates par index T.push puis remplacer avec check d occurrence unique par template
- UI partage collegues : bloc "Mode d'emploi" repliable dans le panneau de configuration, footer de version, grille de seance 1 colonne sous 640 px, chips de chapitres a badge numerote (46 px, touch-action)

---

## Conventions de code

- **ES5 strict** : `var`, `function`, pas de syntaxe moderne
- **Pas de `Array.prototype.indexOf/filter` dans le moteur** (JScript = ES3 : objets vus/deduplication via dictionnaires `seen{}`)
- **Pas de dependance externe** : pas de CDN, pas de librairie
- **Un seul fichier final** : tout inline dans `automatismes.html`
- **Mode reponse courte** : un template dont les propositions portent les donnees ou la reponse est marque `openOk: false` ; un enonce qui se refere aux propositions recoit une reformulation autonome `stmtOpen` ; les variantes acceptees vont dans `openAlt`, toujours parametrees par le cas tire (jamais de variante statique qui accepterait une reponse fausse)
- **Accents francais** : le moteur reste ASCII (contrainte cscript) ; la fonction `fr()` du template restaure l orthographe complete a l affichage (320+ correspondances : elisions, accents, prepositions) — testee par `_test_all.js`. L interface est accentuee directement. Les cles de `fr()` doivent etre ecrites dans leur forme POST-accents quand une entree de mots s applique avant (ex. `" d antécédents"`, pas `" d antecedents"`).
- **Mini render LaTeX** : regex-based (`\dfrac`, `\sqrt`, `\vec`, `\circ`, `\overline`, `\sin`, `\cos`, `\tan`, `\left`/`\right`, etc.) -> HTML/CSS ; `renderMath` traite aussi les options sans delimiteurs `$` qui contiennent du LaTeX. ATTENTION : `\left` contient `\le` — les remplacements `\left`/`\right` doivent precéder `\le` dans `mathToHtml`
- **Commentaires en anglais** dans le code, documentation en francais
- **Distraction obligatoire** : chaque template doit fournir 3 distracteurs distincts — utiliser la garde `if (hasDup(correct, e1, e2, e3)) return null;` pour les collisions ; le fallback de `buildChoices` perturbe le dernier chiffre (jamais de quasi-doublon invisible)
- **Qualite des enonces** (verifiee par la section audit de `_test_all.js`) : fractions irreductibles dans les enonces, decimaux francais partout (decT, jamais de point), pas de "1x"/"x^1" (helpers `cx`, exponents conditionnels), parentheses autour des valeurs negatives seulement, valeurs plausibles contextuellement (grammes d un gateau, effectifs d un groupe), arrondis flottants (Math.round(x*100)/100)
- **Denominateur commun = PPCM** : les sommes de fractions passent par le plus petit denominateur commun (jamais le produit brut des denominateurs) ; le corrige aboutit toujours a la forme exacte de la reponse affichee (simplification montree)
- **Separateurs de milliers** : tout nombre de 5 chiffres et plus passe par `fmtNb` (espace insecable `\u00A0`), enonces, options et corrections ; `fmtNb` groupe la partie entiere depuis la virgule vers la gauche et la partie decimale vers la droite, et est applique centralement par `genOne` (plus besoin de l appeler dans les templates)
- **Notation fraction uniforme** : `fracStr` emet toujours `\dfrac{a}{b}` (jamais de "a/b" brut) ; `nz()` (suppression des coefficients 1) s applique aux enonces, corriges ET options dans `genOne`
- **Identification visuelle sans couleur** : secteurs identifies par effectif ou lettre, droites par $(d)$ / $(d')$ (daltonisme, impression N&B) ; unites d angle en `^{\circ}`
- **Durees** : conversions au format "h min" (jamais d heures decimales) ; ecriture "x = ..." pour les solutions d equations
- **Options qualitatives** ("On ne peut pas savoir", "Ils sont egaux", "Les deux sont egales") : parfois la bonne reponse, sinon le pattern est devinable

---

## Etat actuel

### Fonctionnel
- Moteur complet (251 templates mathematiquement corrects, issus des cahiers Mathalea 2nde/1re ; les complements Vecteurs/Second degre/Suites/Derivation ont ete retires : absents des cahiers)
- Selection par chapitres numerotes comme les cahiers, avec compteurs de modeles par chapitre
- Pipeline de validation operationnel (`_test_all.js` : stubs DOM avec polyfills indexOf/filter, eval du JS extrait en memoire - plus de fichier intermediaire)
- UI complete (config, quiz, corrections, projection)
- Tests existants et passants (moteur, themes, robustesse par chapitre, check post-assemblage)

### Points de vigilance
- Certains templates retournent `null` si les valeurs generees ne sont pas propres (moyenne non entiere, etc.) — gere par retry (40 tentatives/question, 300 iterations/session)
- `_audit_dump.txt` est un artefact auto-genere (revue manuelle), pas a maintenir a la main
- Pas de persistance, pas d export, pas d impression

---

## Pistes d evolution envisagees

- Export PDF / impression
- Historique des scores
- ~~Accessibilite (ARIA, lecteurs d ecran)~~ realise 10/2026 : chaque figure SVG porte role=img + aria-label descriptif (moteur), propositions QCM navigables au clavier (tabindex, role=button, Entree/Espace), champs de reponse libelles, focus visible
- Support mobile ameliore
- Theming (clair/sombre)
- Templates supplementaires (nouvelles annees de cahiers)
