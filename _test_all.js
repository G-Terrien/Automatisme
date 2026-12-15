// ============================================================
// VALIDATION COMPLETE - projet automatismes
// Usage : cscript //nologo _test_all.js
// Assemble automatismes.html puis teste TOUT :
//   1. Moteur (3000 questions, options uniques, niveau correct ; + mode reponse courte)
//   2. Robustesse par chapitre (2nde + 1re, 6 questions a chaque fois)
//   3. Generation multi-themes + rotation par graine (jours consecutifs)
//   4. Audit qualite (LaTeX supporte, decimaux francais, doublons, enonces fixes)
//   5. HTML : CSS critique + JS extrait evalue avec stubs DOM (en memoire)
//   6. IDs references par $("...") presents dans le HTML
//   7. Restauration des accents fr()
//   8. Flux UI simules (clics : graine du jour, generation, correction, projection, refresh)
//   9. Exports PNG (validite XML par template, entites securisees, bilan texte ; variantes reponse courte)
// Sortie : "VALIDATION COMPLETE: OK" + exit 0, sinon ECHEC + exit 1.
// Artefact genere : _audit_dump.txt (revue manuelle des enonces).
// ============================================================
function readUtf8(path) {
  var s = new ActiveXObject("ADODB.Stream");
  s.Type = 2; s.Charset = "utf-8"; s.Open(); s.LoadFromFile(path);
  var t = s.ReadText(); s.Close(); return t;
}
var G = 0; // compteur global d echecs

// --- Etape 0 : assemblage (garantit un HTML frais) ---
eval(readUtf8("_assemble.js"));
WScript.Echo("");

// --- Etape 1 : moteur ---
eval(readUtf8("_engine_only.js"));
// Premiere instance d un template (40 essais) ; seedOf(att) donne la graine de chaque essai
function firstInst(ti, seedOf) {
  var q = null;
  for (var att = 0; att < 40 && !q; att++) q = T[ti](makeRng(seedOf(att)));
  return q;
}
function runTests() {
  WScript.Echo("=== TESTS MOTEUR ===");
  WScript.Echo("Nombre de templates: " + T.length);
  var cat = buildCatalog();
  WScript.Echo("Themes 2nde: " + themesForLevel(cat, "2nde").join(", "));
  WScript.Echo("Themes 1ere: " + themesForLevel(cat, "1ere").join(", "));

  var errors = 0, total = 0;
  var levels = ["2nde", "1ere"];
  for (var L = 0; L < 2; L++) {
    var nv = levels[L];
    for (var s = 0; s < 250; s++) {
      var qs = genSession(nv, [], s * 37 + 1);
      if (qs.length !== 6) { errors++; continue; }
      for (var qi = 0; qi < qs.length; qi++) {
        total++;
        var q = qs[qi];
        if (!q.options || q.options.length !== 4) { errors++; continue; }
        if (q.correctIndex < 0 || q.correctIndex > 3) { errors++; continue; }
        if (!q.statement) { errors++; continue; }
        if (!q.correction) { errors++; continue; }
        var seen = {}, bad = false;
        for (var k = 0; k < 4; k++) {
          if (seen[q.options[k]]) { bad = true; break; }
          seen[q.options[k]] = true;
        }
        if (bad) errors++;
        if (q.niveau !== nv) errors++;
      }
    }
  }
  WScript.Echo("Questions generees: " + total);
  WScript.Echo("Erreurs: " + errors);
G += errors;
  WScript.Echo(total > 0 && errors === 0 ? "RESULTAT: OK" : "RESULTAT: ECHEC");

  // Mode reponse courte : reponse attendue sur chaque question, templates exclus absents
  var openErr = 0, openTotal = 0;
  for (var Lo = 0; Lo < 2; Lo++) {
    var nvo = levels[Lo];
    for (var so = 0; so < 60; so++) {
      var qso = genSession(nvo, [], so * 41 + 7, undefined, "open");
      if (qso.length !== 6) { openErr++; WScript.Echo("SESSION OPEN INCOMPLETE " + nvo + " seed " + so + " : " + qso.length); continue; }
      for (var qio = 0; qio < qso.length; qio++) {
        openTotal++;
        var qoo = qso[qio];
        if (!qoo.answer) { openErr++; WScript.Echo("PAS DE REPONSE ATTENDUE : " + nvo + " / " + qoo.subtype); }
        if (qoo.openOk === false) { openErr++; WScript.Echo("TEMPLATE EXCLU EN MODE OUVERT : " + qoo.subtype); }
        if (!qoo.statement || !qoo.correction) { openErr++; WScript.Echo("CHAMPS MANQUANTS (OUVERT) : " + qoo.subtype); }
        if (qoo.answerAlt) { for (var aao = 0; aao < qoo.answerAlt.length; aao++) { if (typeof qoo.answerAlt[aao] !== "string") openErr++; } }
      }
    }
  }
  // reproductibilite du mode ouvert
  var r1o = genSession("2nde", [], 4242, undefined, "open");
  var r2o = genSession("2nde", [], 4242, undefined, "open");
  var repro = r1o.length === r2o.length && r1o.length === 6;
  for (var ro = 0; ro < r1o.length; ro++) { if (r1o[ro].statement !== r2o[ro].statement || r1o[ro].answer !== r2o[ro].answer) repro = false; }
  if (!repro) openErr++;
  WScript.Echo("Questions ouvertes generees: " + openTotal);
  WScript.Echo(openErr === 0 ? "MODE REPONSE COURTE: OK (reponse attendue partout, reproductible)" : "MODE REPONSE COURTE: " + openErr + " ECHECS");
  G += openErr;

  // nombre de questions parametrable (2 a 6, defaut 6)
  var cntErr = 0;
  for (var nc = 2; nc <= 6; nc++) {
    var qsC = genSession("2nde", [], 4242 + nc, undefined, "qcm", nc);
    if (qsC.length !== nc) { cntErr++; WScript.Echo("COMPTE " + nc + " ATTENDU, TROUVE : " + qsC.length); }
  }
  if (genSession("2nde", [], 7777).length !== 6) { cntErr++; WScript.Echo("DEFAUT : pas 6 questions sans parametre"); }
  WScript.Echo(cntErr === 0 ? "NOMBRE DE QUESTIONS: OK (2 a 6, defaut 6)" : "NOMBRE DE QUESTIONS: " + cntErr + " ECHECS");
  G += cntErr;

  // audit : template distance - aucune option ne doit etre mathematiquement egale a la bonne reponse
  var tiDist = -1;
  for (var tiD = 0; tiD < T.length && tiDist < 0; tiD++) {
    for (var attP = 0; attP < 10; attP++) {
      var prD = T[tiD](makeRng(attP * 7 + 1));
      if (prD && prD.subtype === "Distance entre deux points") { tiDist = tiD; break; }
    }
  }
  var distBad = 0;
  if (tiDist >= 0) {
    for (var attD = 0; attD < 40; attD++) {
      var qD = T[tiDist](makeRng(3000 + attD * 71));
      if (!qD) continue;
      var dD = parseInt(qD.options[qD.correctIndex], 10);
      for (var oiD = 0; oiD < 4; oiD++) {
        var mD = /^\\$\\sqrt\\{(\\d+)\\}\\$$/.exec(qD.options[oiD]);
        if (mD && Math.sqrt(parseInt(mD[1], 10)) === dD) { distBad++; WScript.Echo("DISTANCE : option " + qD.options[oiD] + " egale a la bonne reponse " + dD); }
      }
    }
  } else { distBad++; WScript.Echo("DISTANCE : template introuvable"); }
  WScript.Echo(distBad === 0 ? "AUDIT DISTANCE: OK (aucune option egale a la bonne reponse)" : "AUDIT DISTANCE: " + distBad + " ECHECS");
  G += distBad;

  // audit : corrections des tableaux variations/signes (lecture graphique) = vrai tableau SVG, pas une phrase seule
  var tblBad = 0, tblFound = 0;
  for (var tiT = 0; tiT < T.length; tiT++) {
    var subT = null;
    for (var attT = 0; attT < 20; attT++) {
      var prT = T[tiT](makeRng(attT * 11 + 3));
      if (prT) { subT = prT.subtype; break; }
    }
    if (subT !== "Tableau de variations (lecture graphique)" && subT !== "Tableau de signes (lecture graphique)") continue;
    tblFound++;
    var okT = false;
    for (var attT2 = 0; attT2 < 40 && !okT; attT2++) {
      var qT = T[tiT](makeRng(7000 + attT2 * 37));
      if (!qT) continue;
      if (qT.correction.indexOf("<svg") < 0) { tblBad++; WScript.Echo("TABLEAU SANS SVG EN CORRECTION : " + subT); }
      okT = true;
    }
  }
  if (tblFound !== 2) { tblBad++; WScript.Echo("TABLEAU : " + tblFound + " templates trouves (2 attendus)"); }
  WScript.Echo(tblBad === 0 ? "AUDIT TABLEAUX: OK (correction = tableau SVG + phrase)" : "AUDIT TABLEAUX: " + tblBad + " ECHECS");
  G += tblBad;

  // audit qualite manuel : aucune emphase en capitales dans les corriges (le gras HTML remplace)
  var capsBad = 0;
  for (var tiC = 0; tiC < T.length; tiC++) {
    for (var attC = 0; attC < 8; attC++) {
      var qC = T[tiC](makeRng(attC * 97 + tiC * 13));
      if (!qC) continue;
      var tC = ("" + qC.correction).replace(/\\[a-zA-Z]+/g, "");
      tC = tC.split("EUR").join("").split("CM").join("").split("FCC").join("").split("Q1").join("").split("Q3").join("");
      if (/[A-Z]{4,}/.test(tC)) { capsBad++; WScript.Echo("EMPHASE CAPITALES : [" + qC.subtype + "] " + qC.correction.substring(0, 90)); }
      break;
    }
  }
  WScript.Echo(capsBad === 0 ? "AUDIT EMPHESES: OK (aucune capitale d emphase dans les corriges)" : "AUDIT EMPHESES: " + capsBad + " ECHECS");
  G += capsBad;

  // separateurs : aucun nombre de 5 chiffres et plus sans espace insecable (fmtNb central dans genOne)
  var fmtBad = 0;
  for (var Lf = 0; Lf < 2; Lf++) {
    var nvf = levels[Lf];
    for (var sf = 0; sf < 12; sf++) {
      var qsf = genSession(nvf, [], sf * 91 + 3);
      for (var qf = 0; qf < qsf.length; qf++) {
        var strs = [qsf[qf].statement, qsf[qf].correction];
        for (var of = 0; of < qsf[qf].options.length; of++) strs.push(qsf[qf].options[of]);
        for (var sf2 = 0; sf2 < strs.length; sf2++) {
          if (/\d{5,}/.test(strs[sf2].replace(/#[0-9a-fA-F]{6}/g, ""))) { WScript.Echo("NOMBRE NON GROUPE : " + strs[sf2].substring(0, 90)); fmtBad++; }
        }
      }
    }
  }
  WScript.Echo(fmtBad === 0 ? "PAQUETS DE 3: OK (tout nombre de 5 chiffres et plus est separe)" : "PAQUETS DE 3: " + fmtBad + " ECHECS");
  G += fmtBad;

  WScript.Echo("\n--- EXEMPLE 2nde (seed=1) ---");
  var ex = genSession("2nde", [], 1);
  for (var e = 0; e < ex.length; e++) {
    WScript.Echo("\nQ" + (e + 1) + " [" + ex[e].theme + " / " + ex[e].subtype + "]");
    WScript.Echo("  " + ex[e].statement);
    for (var oo = 0; oo < ex[e].options.length; oo++) {
      WScript.Echo("  " + "ABCD".charAt(oo) + ") " + ex[e].options[oo] + (oo === ex[e].correctIndex ? "  <== BONNE" : ""));
    }
  }
}

runTests();

// --- Etape 2 : robustesse par chapitre ---
var cat = buildCatalog();
var levels = ["2nde", "1ere"];
var fails = 0, total = 0;
for (var L = 0; L < 2; L++) {
  var nv = levels[L];
  var chs = chaptersForLevel(nv);
  WScript.Echo("Niveau " + nv + " : " + chs.length + " chapitres");
  for (var c = 0; c < chs.length; c++) {
    var ths = themesForChapters(nv, [chs[c].titre]);
    for (var seed = 1; seed <= 3; seed++) {
      total++;
      var qs = genSession(nv, ths, seed * 101 + c);
      if (qs.length !== 6) {
        fails++;
        WScript.Echo("ECHEC: " + nv + " / " + chs[c].titre + " (seed " + seed + ") : " + qs.length + " questions");
      }
      for (var q = 0; q < qs.length; q++) {
        var ok = false;
        for (var w = 0; w < ths.length; w++) { if (qs[q].theme === ths[w]) { ok = true; break; } }
        if (!ok) { fails++; WScript.Echo("MAUVAIS THEME: " + nv + " / " + chs[c].titre + " -> " + qs[q].theme); }
      }
    }
  }
  // test tous chapitres selectionnes
  var allChaps = [];
  for (var c2 = 0; c2 < chs.length; c2++) allChaps.push(chs[c2].titre);
  var qs2 = genSession(nv, themesForChapters(nv, allChaps), 42);
  if (qs2.length !== 6) { fails++; WScript.Echo("ECHEC: " + nv + " tous chapitres : " + qs2.length); }
  total++;
}
WScript.Echo("Sessions testees: " + total);
WScript.Echo("Echecs: " + fails);
WScript.Echo(fails === 0 ? "ROBUSTESSE: OK" : "ROBUSTESSE: ECHEC");
G += fails;

// --- Etape 2bis : coherence cahiers (tout theme produit doit etre rattache a un chapitre du niveau) ---
var catC = buildCatalog();
var cohFails = 0;
var levelsC = ["2nde", "1ere"];
for (var Lc = 0; Lc < 2; Lc++) {
  var nvC = levelsC[Lc];
  var chsC = chaptersForLevel(nvC);
  var inChapC = {};
  for (var cc = 0; cc < chsC.length; cc++) {
    for (var tc = 0; tc < chsC[cc].themes.length; tc++) inChapC[chsC[cc].themes[tc]] = 1;
  }
  for (var thC in catC[nvC]) {
    if (catC[nvC].hasOwnProperty(thC) && !inChapC[thC]) {
      WScript.Echo("INCOHERENCE CAHIERS : theme [" + thC + "] produit en " + nvC + " mais absent des chapitres de ce niveau");
      cohFails++;
    }
  }
}
WScript.Echo(cohFails === 0 ? "COHERENCE CAHIERS: OK (tout theme produit est rattache a un chapitre du niveau)" : "COHERENCE CAHIERS: " + cohFails + " ECHECS");
G += cohFails;

// --- Etape 2ter : verrou chapitrage (titres, ordre et rattachements des chapitres figes) ---
function chapSnapshot() {
  var out = [], nivs = ["2nde", "1ere"], n, c;
  for (n = 0; n < 2; n++) {
    var niv = nivs[n];
    out.push(niv);
    var chs = CHAPTERS[niv];
    for (c = 0; c < chs.length; c++) out.push(chs[c].titre + " :: " + chs[c].themes.join("|"));
  }
  return out;
}
var CHAP_SNAPSHOT = ["2nde","1. Calculer avec des proportions :: Proportions","2. Calculer avec des pourcentages :: Pourcentages","3. Passer du pourcentage au coefficient (et inversement) :: Taux d evolution","4. Comparer deux nombres :: Comparer deux nombres","5. Effectuer des operations entre des fractions simples :: Fractions","6. Effectuer des operations sur les puissances :: Puissances","7. Passer d une ecriture d un nombre a une autre :: Nombres et ecritures","8. Estimer un ordre de grandeur :: Ordre de grandeur","9. Effectuer des conversions d unites :: Conversions d unites","10. Effectuer un calcul litteral elementaire :: Calcul litteral","11. Developper, factoriser :: Developper et factoriser","12. Resoudre une equation :: Equations","13. Resoudre une inequation :: Inequations et signe","14. Isoler une variable et calculer :: Isoler une variable","15. Resoudre un probleme :: Resoudre un probleme","16. Determiner des images et des antecedents :: Images et antecedents|Lecture graphique","17. Exploiter une equation de courbe :: Equation de courbe","18. Travailler avec les fonctions affines :: Fonctions affines|Lecture graphique droites","19. Calculer et interpreter des indicateurs statistiques :: Indicateurs statistiques","20. Representer et lire des donnees statistiques :: Lire des donnees","21. Calculer des probabilites :: Probabilites","22. Se reperer dans un plan ou sur une droite :: Reperage","23. Calculer des perimetres, des aires, des volumes :: Perimetres aires et volumes","24. Calculer avec Pythagore, Thales et la trigonometrie :: Pythagore Thales trigonometrie","1ere","1. Calculer avec des proportions :: Proportions","2. Calculer avec des pourcentages :: Pourcentages","3. Calculer et utiliser un taux d evolution :: Taux d evolution","4. Determiner un taux global d evolution :: Taux global d evolution","5. Determiner une evolution reciproque :: Evolution reciproque","6. Comparer deux nombres :: Comparer deux nombres","7. Effectuer des operations entre des fractions simples :: Fractions","8. Effectuer des operations sur les puissances :: Puissances","9. Passer d une ecriture d un nombre a une autre :: Nombres et ecritures","10. Estimer un ordre de grandeur :: Ordre de grandeur","11. Effectuer des conversions d unites :: Conversions d unites","12. Effectuer un calcul litteral elementaire :: Calcul litteral","13. Developper, factoriser :: Developper et factoriser","14. Resoudre une equation :: Equations","15. Resoudre une inequation : signe d une expression :: Inequations et signe","16. Isoler une variable et calculer :: Isoler une variable","17. Resoudre un probleme :: Resoudre un probleme","18. Determiner des images et des antecedents :: Images et antecedents|Lecture graphique","19. Exploiter une equation de courbe :: Equation de courbe","20. Travailler avec les fonctions affines :: Fonctions affines|Lecture graphique droites","21. Resoudre et etudier graphiquement :: Etude graphique","22. Calculer et interpreter des indicateurs statistiques :: Indicateurs statistiques","23. Representer et lire des donnees statistiques :: Lire des donnees","24. Calculer des probabilites :: Probabilites","25. Calculer avec des probabilites conditionnelles :: Probabilites conditionnelles","26. Reperer dans un plan ou sur une droite :: Reperage","27. Calculer des perimetres, des aires, des volumes :: Perimetres aires et volumes","28. Calculer avec Pythagore, Thales et la trigonometrie :: Pythagore Thales trigonometrie"];
var snapNow = chapSnapshot();
var snapOk = snapNow.length === CHAP_SNAPSHOT.length;
if (snapOk) {
  for (var ss = 0; ss < snapNow.length; ss++) { if (snapNow[ss] !== CHAP_SNAPSHOT[ss]) { snapOk = false; WScript.Echo("CHAPITRAGE MODIFIE ligne " + (ss + 1) + " : [" + CHAP_SNAPSHOT[ss] + "] attendu, [" + snapNow[ss] + "] trouve"); break; } }
} else {
  WScript.Echo("CHAPITRAGE MODIFIE : " + snapNow.length + " lignes au lieu de " + CHAP_SNAPSHOT.length);
}
if (!snapOk) { WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
WScript.Echo("CHAPITRAGE INTACT : OK (24 chap. 2nde / 28 chap. 1re, titres, ordre et rattachements inchanges)");

// --- Etape 3 : generation multi-themes + rotation ---
var themes1 = ["Suites"];
var themes2 = ["Fractions", "Calcul litteral"];
WScript.Echo("=== Test 1 theme (Suites) ===");
var gq1 = genSession("1ere", themes1, 42);
for (var gi = 0; gi < gq1.length; gi++) WScript.Echo("Q" + (gi + 1) + ": " + gq1[gi].subtype);
WScript.Echo("");
WScript.Echo("=== Test 2 themes ===");
var gq2 = genSession("2nde", themes2, 42);
for (var gj = 0; gj < gq2.length; gj++) WScript.Echo("Q" + (gj + 1) + ": " + gq2[gj].theme + " / " + gq2[gj].subtype);
WScript.Echo("");
WScript.Echo("=== Test 5 themes ===");
var gq3 = genSession("1ere", ["Evolutions", "Probabilites", "Suites", "Second degre", "Derivation"], 42);
for (var gk = 0; gk < gq3.length; gk++) WScript.Echo("Q" + (gk + 1) + ": " + gq3[gk].theme + " / " + gq3[gk].subtype);
WScript.Echo("");
// Rotation par graine : deux jours consecutifs explorent des chapitres differents
var seq1 = [], seq2 = [];
var s1 = genSession("2nde", [], 20260925);
var s2 = genSession("2nde", [], 20260926);
for (var i1 = 0; i1 < s1.length; i1++) seq1.push(s1[i1].theme);
for (var i2 = 0; i2 < s2.length; i2++) seq2.push(s2[i2].theme);
WScript.Echo("Jour 1 : " + seq1.join(" | "));
WScript.Echo("Jour 2 : " + seq2.join(" | "));
var diff = 0;
for (var i3 = 0; i3 < seq1.length; i3++) { if (seq1[i3] !== seq2[i3]) diff++; }
WScript.Echo(diff >= 3 ? "ROTATION: OK (" + diff + "/6 themes differs)" : "ROTATION: ECHEC (trop de repetition)");
G += (diff >= 3 ? 0 : 1);
WScript.Echo("");

// --- Etape 4 : audit qualite ---
var SUPPORTED = { dfrac:1, frac:1, sqrt:1, vec:1, overline:1, circ:1, times:1, cdot:1, div:1, le:1, ge:1, ne:1, cup:1, cap:1, infty:1, approx:1, cdots:1, Delta:1, alpha:1, beta:1, pi:1, text:1, Rightarrow:1, sin:1, cos:1, tan:1, left:1, right:1, mathbb:1, "in":1 };

function checkString(s, label, issues) {
  s = "" + s;
  // commandes LaTeX non supportees (hors segments math ? non : partout)
  var re = /\\([a-zA-Z]+)/g, m;
  while ((m = re.exec(s)) !== null) {
    if (!SUPPORTED[m[1]]) issues.push(label + ": commande non supportee \\" + m[1]);
  }
  // delimiters $ impairs
  var cnt = 0;
  for (var i = 0; i < s.length; i++) { if (s.charAt(i) === "$") cnt++; }
  if (cnt % 2 !== 0) issues.push(label + ": nombre impair de $");
  // valeurs invalides
  if (s.indexOf("NaN") >= 0) issues.push(label + ": NaN");
  if (s.indexOf("undefined") >= 0) issues.push(label + ": undefined");
  if (s.indexOf("Infinity") >= 0) issues.push(label + ": Infinity");
  // decimaux a point (hors LaTeX)
  var plain = s.split("$").join("");
  if (/\d\.\d/.test(plain)) issues.push(label + ": decimal avec point [" + (/\d\.\d/.exec(plain) + "") + "]");
  // double espace
  if (s.indexOf("  ") >= 0) issues.push(label + ": double espace");
  // espace avant ponctuation
  if (s.indexOf(" ,") >= 0 || s.indexOf(" .") >= 0) issues.push(label + ": espace avant ponctuation");
}

var totalIssues = 0;
var dump = [];
for (var ti = 0; ti < T.length; ti++) {
  var issues = [];
  var instances = 0;
  var stmts = {};
  var first = null;
  for (var att = 0; att < 40 && instances < 10; att++) {
    var rng = makeRng(20250925 + ti * 313 + att * 7919);
    var q = T[ti](rng);
    if (!q) continue;
    instances++;
    if (!first) first = q;
    if (!stmts[q.statement]) stmts[q.statement] = 1;
    checkString(q.statement, "T" + (ti + 1) + " enonce", issues);
    for (var o = 0; o < q.options.length; o++) {
      checkString(q.options[o], "T" + (ti + 1) + " opt" + o, issues);
      if (/^\s|\s+$/.test(q.options[o])) issues.push("T" + (ti + 1) + " opt" + o + ": espace parasite debut/fin [" + q.options[o] + "]");
    }
    if (q.options.length !== 4) issues.push("T" + (ti + 1) + ": " + q.options.length + " options");
    if (q.correctIndex < 0 || q.correctIndex > 3) issues.push("T" + (ti + 1) + ": correctIndex invalide");
    checkString(q.correction, "T" + (ti + 1) + " correction", issues);
    if (q.stmtOpen) checkString(q.stmtOpen, "T" + (ti + 1) + " enonce ouvert", issues);
    if (q.ansOpen) checkString(q.ansOpen, "T" + (ti + 1) + " reponse ouverte", issues);
    if (q.openAlt) { for (var oa = 0; oa < q.openAlt.length; oa++) checkString(q.openAlt[oa], "T" + (ti + 1) + " variante " + oa, issues); }
    // doublons d options
    var seen2 = {};
    for (var o2 = 0; o2 < q.options.length; o2++) {
      if (seen2[q.options[o2]]) issues.push("T" + (ti + 1) + ": option dupliquee [" + q.options[o2] + "]");
      seen2[q.options[o2]] = 1;
    }
  }
  if (instances === 0) {
    WScript.Echo("T" + (ti + 1) + " [" + "??" + "] : AUCUNE INSTANCE GENEREE");
    totalIssues++;
    continue;
  }
  // generique ? (au moins 2 enonces differents sur les instances, sinon a verifier)
  var nStmt = 0;
  for (var k in stmts) { if (stmts.hasOwnProperty(k)) nStmt++; }
  var genFlag = (nStmt < 2 && instances >= 3) ? "  << ENONCE FIXE" : "";
  // dump pour revue manuelle
  dump.push("T" + (ti + 1) + " [" + first.niveau + "/" + first.theme + "/" + first.subtype + "]" + genFlag);
  dump.push("  S: " + nz(first.statement).replace(/\u00A0/g, " "));
  var optsStr = [];
  for (var o3 = 0; o3 < first.options.length; o3++) {
    optsStr.push(nz(first.options[o3]).replace(/\u00A0/g, " ") + (o3 === first.correctIndex ? "*" : ""));
  }
  dump.push("  O: " + optsStr.join(" | "));
  dump.push("  C: " + nz(first.correction).replace(/\u00A0/g, " "));
  if (first.openOk === false) dump.push("  OPEN: exclu du mode reponse courte (donnees dans les propositions)");
  else if (first.stmtOpen) dump.push("  OPEN: " + nz(first.stmtOpen).replace(/\u00A0/g, " "));
  // dedup issues
  var dedup = {};
  var uniq = [];
  for (var u = 0; u < issues.length; u++) {
    if (!dedup[issues[u]]) { dedup[issues[u]] = 1; uniq.push(issues[u]); }
  }
  for (var u2 = 0; u2 < uniq.length; u2++) {
    WScript.Echo(uniq[u2]);
    totalIssues++;
  }
}
WScript.Echo("=== TOTAL PROBLEMES: " + totalIssues + " ===");
G += totalIssues;
// dump complet
var fso = new ActiveXObject("Scripting.FileSystemObject");
var f = fso.CreateTextFile("_audit_dump.txt", true, false);
for (var d = 0; d < dump.length; d++) f.WriteLine(dump[d]);
f.Close();
WScript.Echo("Dump: _audit_dump.txt (" + dump.length + " lignes)");

// --- Etape 5 : HTML assemble (CSS critique + extraction JS + stubs + eval) ---
var html = readUtf8("automatismes.html");
var cssFails = 0;
function cssCheck(cond, label) {
  if (cond) { WScript.Echo("CSS OK: " + label); } else { WScript.Echo("CSS ECHEC: " + label); cssFails++; }
}
cssCheck(html.indexOf("display: none; flex-direction: column;") >= 0, ".overlay doit avoir display:none (sinon l ecran de projection reste plaque)");
cssCheck(html.indexOf(".overlay.show") >= 0, ".overlay.show doit exister");
cssCheck(html.indexOf(".grid6") >= 0, ".grid6 doit exister");
cssCheck(html.indexOf(".ovgrid") >= 0, ".ovgrid doit exister");
cssCheck(/\.overlay-body\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto/.test(html), "projection scrollable : .overlay-body doit avoir min-height:0 et overflow-y:auto");
cssCheck(html.indexOf("flex: 1 0 auto; margin: auto 0;") >= 0, "projection : .ovgrid garde sa hauteur de contenu (flex: 1 0 auto)");
cssCheck(html.indexOf('id="quizGrid"') >= 0, "#quizGrid doit exister");
cssCheck(html.indexOf('id="bilanPanel"') >= 0, "#bilanPanel doit exister");
cssCheck(html.indexOf('id="ovToggle"') >= 0, "#ovToggle doit exister");
cssCheck(html.indexOf(".ovcard .ovq svg { max-height: 14vh; }") >= 0, "projection : figures cappees en hauteur (svg max-height 14vh)");
cssCheck(html.indexOf(".ovcard .ovq svg.sq { max-height: 16vh; }") >= 0, "projection : figures carrees cappees a 16vh");
cssCheck(html.indexOf("class='sq' viewBox") >= 0, "figures carrees marquees class sq (svgGraph, svgBars)");
WScript.Echo(cssFails === 0 ? "VERIFICATION CSS: OK" : "VERIFICATION CSS: ECHEC (" + cssFails + ")");
G += cssFails;

var idx1 = html.indexOf("<script>");
var idx2 = html.indexOf("</script>");
if (idx1 < 0 || idx2 < 0) { WScript.Echo("ERREUR: balises script non trouvees"); WScript.Quit(1); }
var js = html.substring(idx1 + 8, idx2);
WScript.Echo("JS extrait du HTML: " + js.length + " chars");
// --- Stubs DOM realistes : elements caches par id, ecouteurs enregistres, click simulable ---
var stub = "";
stub += "if (!Array.prototype.indexOf) Array.prototype.indexOf = function (v) { for (var i = 0; i < this.length; i++) { if (this[i] === v) return i; } return -1; };\n";
stub += "if (!Array.prototype.filter) Array.prototype.filter = function (fn) { var r = []; for (var i = 0; i < this.length; i++) { if (fn(this[i])) r.push(this[i]); } return r; };\n";
stub += "var __els = {};\n";
stub += "function __elsCount() { var n = 0; for (var k in __els) { if (__els.hasOwnProperty(k)) n++; } return n; }\n";
stub += "function __el(id) {\n";
stub += "  if (!__els[id]) {\n";
stub += "    __els[id] = {\n";
stub += "      id: id, value: '', innerHTML: '', textContent: '', className: '', style: {}, _listeners: {}, scrollHeight: 400,\n";
stub += "      addEventListener: function (ev, fn) { this._listeners[ev] = fn; },\n";
stub += "      click: function () { if (this._listeners.click) this._listeners.click(); },\n";
stub += "      classList: { _c: {}, add: function (x) { this._c[x] = 1; }, remove: function (x) { delete this._c[x]; }, contains: function (x) { return !!this._c[x]; } },\n";
stub += "      setAttribute: function () {}, getAttribute: function () { return 0; },\n";
stub += "      appendChild: function () {}, removeChild: function () {}, focus: function () {}, select: function () {},\n";
stub += "      getElementsByClassName: function () { return []; }\n";
stub += "    };\n";
stub += "  }\n";
stub += "  return __els[id];\n";
stub += "}\n";
stub += "var document = { getElementById: function (id) { return __el(id); }, createElement: function () { return __el('_el' + __elsCount() + '_' + Math.floor(Math.random() * 1e9)); }, getElementsByClassName: function () { return []; }, addEventListener: function () {}, documentElement: {}, body: __el('body') };\n";
stub += "document.__els = __els;\n";
stub += "var window = { scrollTo: function () {}, alert: function () {} };\n";
stub += "var __intervalFn = null;\n";
stub += "function setInterval(fn, ms) { __intervalFn = fn; return 1; }\n";
stub += "function clearInterval(id) { __intervalFn = null; }\n";
stub += "var alert = function () {};\n";

eval(stub + js);
WScript.Echo("JS du HTML evalue avec les stubs DOM (en memoire).");

// --- 5bis : comparaison des reponses courtes (sameAnswer) ---
var saCases = [
  ["3/4", "$\\dfrac{3}{4}$", null, true],
  ["12", "$x=12$", null, true],
  ["x = 12", "$x=12$", null, true],
  ["16,46", "16,46 m", null, true],
  ["50%", "50 %", null, true],
  ["75", "$75^{\\circ}$", null, true],
  ["4rac(2)", "$4\\sqrt{2}$ cm", null, true],
  ["4racine(2)", "$4\\sqrt{2}$", null, true],
  ["2*10^7", "$2\\times 10^{7}$", null, true],
  ["]-2;6[", "$]-2 ; 6[$", null, true],
  ["0,95", "0,95", null, true],
  ["14/82", "$\\dfrac{7}{41}$", null, true],
  ["13", "$\\dfrac{7}{41}$", null, false],
  ["negatif", "Negatif", null, true],
  ["b", "La classe B", ["B"], true],
  ["c", "La classe B", ["B"], false],
  ["x=-8 ou x=8", "$x=-8$ ou $x=8$", null, true],
  ["-8 et 8", "$x=-8$ ou $x=8$", null, true],
  ["5 et -3", "5 et -3", null, true],
  ["-3 et 5", "5 et -3", null, true],
  ["(d)", "La droite $(d)$", ["(d)", "d"], true],
  ["(d')", "La droite $(d)$", ["(d)", "d"], false],
  ["infini", "Une infinite", ["infini", "infinite"], true],
  ["30", "30 min", null, true],
  ["22,8", "22,8 EUR", null, true],
  ["16pi", "$16\\pi$ cm$^2$", null, true],
  ["p(l inter e)", "$P(L\\cap E)$", null, true],
  ["une hausse de 50 %", "Une hausse de 50 %", null, true],
  ["50 %", "Une hausse de 50 %", ["50 %"], true],
  ["3,5", "3,5", null, true],
  ["3,6", "3,5", null, false],
  ["", "5", null, false]
];
var saFails = 0;
for (var sa = 0; sa < saCases.length; sa++) {
  var csa = saCases[sa];
  var got = sameAnswer(csa[0], csa[1], csa[2]);
  if (got !== csa[3]) {
    WScript.Echo("ECHEC sameAnswer : [" + csa[0] + "] vs [" + csa[1] + "] => " + got + " (attendu " + csa[3] + ")");
    saFails++;
  }
}
WScript.Echo(saFails === 0 ? "SAME ANSWER: OK (" + saCases.length + " cas)" : "SAME ANSWER: " + saFails + " ECHECS");
G += saFails;

// typographie des ensembles N, R, Z (double-barre)
var setChecks = [
  ["$\\mathbb{N}$", "&#8469;"],
  ["$\\mathbb{R}$", "&#8477;"],
  ["$\\mathbb{Z}$", "&#8484;"]
];
var setFails = 0;
for (var sc = 0; sc < setChecks.length; sc++) {
  if (renderMath(setChecks[sc][0]).indexOf(setChecks[sc][1]) < 0) {
    WScript.Echo("ECHEC typographie ensemble : " + setChecks[sc][0]);
    setFails++;
  }
}
WScript.Echo(setFails === 0 ? "ENSEMBLES N R Z: OK (typographie double-barre)" : "ENSEMBLES N R Z: " + setFails + " ECHECS");
G += setFails;
WScript.Echo("");
// --- Etape 5bis : rendu mathematique sans LaTeX residuel ---
var renderFails = 0;
for (var rt = 0; rt < T.length; rt++) {
  var gotR = firstInst(rt, function (a) { return 444 + rt * 61 + a * 977; });
  if (!gotR) continue;
  var strsR = [gotR.statement, gotR.correction];
  for (var orR = 0; orR < gotR.options.length; orR++) strsR.push(gotR.options[orR]);
  for (var sr = 0; sr < strsR.length; sr++) {
    var outR = renderMath(strsR[sr]);
    var reR = /\\[a-zA-Z%]+/g, mR;
    while ((mR = reR.exec(outR)) !== null) {
      WScript.Echo("LATEX RESIDUEL T" + (rt + 1) + " [" + mR[0] + "] : " + outR.substring(0, 120));
      renderFails++;
    }
  }
}
WScript.Echo(renderFails === 0 ? "RENDU MATH: OK (aucun LaTeX residuel sur les " + T.length + " templates)" : "RENDU MATH: " + renderFails + " ECHECS");
G += renderFails;
WScript.Echo("");

// --- Etape 6 : ids references par le code UI ---
var tplHtml = readUtf8("_ui_template.html");
var ijs = tplHtml.substring(tplHtml.indexOf("<script>"));
var ids = {};
var reIds = /\$\("([^"]+)"\)/g;
var mIds;
while ((mIds = reIds.exec(ijs)) !== null) { ids[mIds[1]] = 1; }
var missing = [];
for (var k in ids) {
  if (ids.hasOwnProperty(k)) {
    if (tplHtml.indexOf('id="' + k + '"') < 0) missing.push(k);
  }
}
if (missing.length) {
  WScript.Echo("IDS MANQUANTS DANS LE HTML :");
  for (var j = 0; j < missing.length; j++) WScript.Echo("  - " + missing[j]);
} else {
  var nIds = 0;
  for (var k2 in ids) { if (ids.hasOwnProperty(k2)) nIds++; }
  WScript.Echo("Tous les " + nIds + " ids references existent dans le HTML : OK");
}
G += missing.length;
WScript.Echo("");

// --- Etape 7 : restauration des accents ---
var samples = [
  "Denominateur commun 18 : on additionne les exposants.",
  "L inverse de $\\dfrac{4}{7}$ est :",
  "Resoudre : $-5x-9>-34$",
  "Un carre de cote 7 cm et un rectangle de 9 cm sur 5 cm :",
  "Ecrire $0,95$ sous forme de fraction irreductible :",
  "La droite $y=2x+p$ passe par le point $(2 ; 0)$. Alors $p=$",
  "Une valeur passe de 100 a 120. Quel est son taux d evolution ?",
  "Le point $M$ est situe a 5 unites a droite de l axe des ordonnees",
  "Calculer avec Pythagore, Thales, la trigonometrie",
  "Les $\\dfrac{4}{5}$ d un gateau pesent 1200 g. Le gateau entier pese :",
  "7. Passer d une ecriture d un nombre a une autre",
  "Une serie statistique compte 51 valeurs. Apres tri, la mediane est la valeur de rang :",
  "On lance deux des a six faces. La probabilite que la somme des deux des vaille 2 est :",
  "Le cote oppose a l angle $\\alpha$ mesure 5 et le cote adjacent 12",
  "Un article coute 40 EUR. Son prix augmente de 10 %.",
  "3. Passer du pourcentage au coefficient (et inversement)",
  "Effectuer des operations entre des fractions simples",
  "l hypotenuse vaut : (cotes de l angle droit 2 et racine de 5)",
  "Pour tout x, f(x) est inferieur ou egal a 5 (maximum)",
  "N ont pas le meme perimetre"
];
for (var i = 0; i < samples.length; i++) {
  WScript.Echo("IN : " + samples[i]);
  WScript.Echo("OUT: " + fr(samples[i]));
  WScript.Echo("");
}
// verifications automatiques (comparaisons en \uXXXX : independantes de l encodage console)
var checks = [
  [fr("Reponse fausse"), "R\u00E9ponse fausse"],
  [fr("Perimetres aires et volumes"), "P\u00E9rim\u00E8tres aires et volumes"],
  [fr("4/5 d un gateau"), "4/5 d'un g\u00E2teau"],
  [fr("de 100 a 120"), "de 100 \u00E0 120"],
  [fr("Thales"), "Thal\u00E8s"],
  [fr("40 EUR"), "40 \u20AC"],
  [fr("l ordonnee a l origine"), "l'ordonn\u00E9e \u00E0 l'origine"],
  [fr("deux des a six faces"), "deux d\u00E9s \u00E0 six faces"],
  [fr("La droite d equation"), "La droite d'\u00E9quation"],
  [fr("Le point M est situe a 5 unites a droite"), "Le point M est situ\u00E9 \u00E0 5 unit\u00E9s \u00E0 droite"],
  [fr("Un carre n est jamais negatif"), "Un carr\u00E9 n'est jamais n\u00E9gatif"],
  [fr("il s agit d une hausse"), "il s'agit d'une hausse"],
  [fr("fraction inferieure a 1"), "fraction inf\u00E9rieure \u00E0 1"],
  [fr("cote oppose a l angle"), "c\u00F4t\u00E9 oppos\u00E9 \u00E0 l'angle"],
  [fr("N ont pas le meme perimetre"), "N'ont pas le m\u00EAme p\u00E9rim\u00E8tre"],
  [fr("Un eleve affirme"), "Un \u00E9l\u00E8ve affirme"],
  [fr("Unite adaptee"), "Unit\u00E9 adapt\u00E9e"],
  [fr("avec un de a six faces"), "avec un d\u00E9 \u00E0 six faces"],
  [fr("est tracee en pointilles"), "est trac\u00E9e en pointill\u00E9s"],
  [fr("une bouteille d eau"), "une bouteille d'eau"],
  [fr("10 litres d essence"), "10 litres d'essence"],
  [fr("combien de kilometres"), "combien de kilom\u00E8tres"],
  [fr("Une fonction affine w verifie"), "Une fonction affine w v\u00E9rifie"],
  [fr("impossible a determiner"), "impossible \u00E0 d\u00E9terminer"],
  [fr("son frere"), "son fr\u00E8re"],
  [fr("au prix de 1,5 EUR chacun"), "au prix de 1,5 \u20AC chacun"],
  [fr("tours de manege"), "tours de man\u00E8ge"],
  [fr("Double distributivite"), "Double distributivit\u00E9"],
  [fr("les coordonnees du point marque"), "les coordonn\u00E9es du point marqu\u00E9"],
  [fr("Decomposer sous la forme de la somme d un entier"), "D\u00E9composer sous la forme de la somme d'un entier"],
  [fr("Inequations (lecture graphique)"), "In\u00E9quations (lecture graphique)"],
  [fr("Parabole tournee vers le haut"), "Parabole tourn\u00E9e vers le haut"],
  [fr("Donner l ecriture decimale"), "Donner l'\u00E9criture d\u00E9cimale"]
];
var err = 0;
for (var j = 0; j < checks.length; j++) {
  if (checks[j][0] !== checks[j][1]) { WScript.Echo("ECHEC: [" + checks[j][0] + "] != [" + checks[j][1] + "]"); err++; }
}
WScript.Echo(err === 0 ? "FR: OK (" + checks.length + " verifications)" : "FR: " + err + " ECHECS");
G += err;

// --- Etape 8 : flux UI simules ---
var els = document.__els;
var fails = 0;
function check(cond, label) {
  if (cond) { WScript.Echo("OK: " + label); } else { WScript.Echo("ECHEC: " + label); fails++; }
}
function todayStr() {
  var d = new Date();
  return "" + (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
}

// --- a l ouverture : la graine proposee est celle du jour ---
check(("" + els.seed.value) === todayStr(), "a l ouverture, le champ graine vaut la date du jour (" + todayStr() + "), trouve : " + els.seed.value);

// --- clic Aujourd hui : remplit ET genere ---
els.todaySeed.click();
check(("" + els.seed.value) === todayStr(), "apres clic Aujourd'hui, graine = date du jour");
check(state.questions.length === 6, "apres clic Aujourd'hui, 6 questions generees (trouve : " + state.questions.length + ")");
check(els.quizPanel.style.display === "", "panneau seance affiche");

// --- generation reproductible : meme graine, memes questions ---
var q1 = [];
for (var i = 0; i < state.questions.length; i++) q1.push(state.questions[i].statement);
els.generateBtn.click();
var same = true;
for (var j = 0; j < q1.length; j++) { if (state.questions[j].statement !== q1[j]) same = false; }
check(same, "regenerer avec la meme graine donne les memes questions");

// --- corriger : bilan affiche avec score ---
els.revealBtn.click();
check(state.revealed === true, "correction activee");
check(els.bilanPanel.style.display === "", "panneau bilan affiche");
check(els.bilanScore.textContent.indexOf("Score") === 0, "score affiche : " + els.bilanScore.textContent);
check(els.bilanList.innerHTML.length > 200, "contenu du bilan non vide");

// --- projection : ouvre, bascule correction, ferme ---
els.zoomBtn.click();
check(els.overlay.classList.contains("show") === true, "projection ouverte");
check(els.ovGrid.innerHTML.indexOf("ovcard") >= 0, "grille des 6 questions remplie");
els.ovToggle.click();
check(els.ovGrid.innerHTML.indexOf("ovgood") >= 0, "bascule correction : bonnes reponses affichees");
els.ovToggle.click();
check(els.ovGrid.innerHTML.indexOf("ovopt") >= 0, "retour aux questions");
els.ovClose.click();
check(els.overlay.classList.contains("show") === false, "projection fermee");

// --- changement de niveau : purge la selection, affiche les chapitres de 1re ---
els.niveau._listeners.change({ target: { value: "1ere" } });
check(state.niveau === "1ere", "niveau passe en 1re");
check(state.chapters.length === 0, "selection de chapitres purgee au changement de niveau");
els.allThemesBtn.click();
check(state.chapters.length === 28, "tout cocher en 1re : 28 chapitres (trouve : " + state.chapters.length + ")");
els.allThemesBtn.click();
check(state.chapters.length === 0, "tout decocher");

// --- retour 2nde et regeneration ---
els.niveau._listeners.change({ target: { value: "2nde" } });
els.todaySeed.click();
check(state.questions.length === 6 && state.niveau === "2nde", "seance du jour en 2nde apres retour au niveau");

// --- effacer les reponses ---
els.resetAnswersBtn.click();
check(state.revealed === false, "effacer les reponses desactive la correction");
check(els.bilanPanel.style.display === "none", "bilan masque apres effacement");


// --- Refresh : le hasard change les questions, toujours calculables ---
els.todaySeed.click();
var before = [];
for (var r1 = 0; r1 < state.questions.length; r1++) before.push(state.questions[r1].statement);
var seedBefore = state.seed;
els.refreshBtn.click();
check(state.seed !== seedBefore, "refresh : la graine change (hasard)");
check(state.questions.length === 6, "refresh : 6 nouvelles questions");
var changed = false;
for (var r2 = 0; r2 < 6; r2++) { if (state.questions[r2].statement !== before[r2]) changed = true; }
check(changed, "refresh : au moins une question differe");
var valid = true;
for (var r3 = 0; r3 < state.questions.length; r3++) {
  var qq = state.questions[r3];
  if (!qq.options || qq.options.length !== 4) valid = false;
  if (qq.correctIndex < 0 || qq.correctIndex > 3) valid = false;
  if (!qq.correction) valid = false;
}
check(valid, "refresh : chaque question reste structuree et calculable (4 choix, correction)");
els.rerollBtn.click();
check(state.questions.length === 6, "refresh (config) : 6 questions");

// --- nombre de questions : selecteur a cote du mode de reponse (2 a 6, defaut 6) ---
els.qCount._listeners.change({ target: { value: "4" } });
check(state.count === 4, "selecteur Questions : state.count = 4");
check(("" + els.generateBtn.textContent).indexOf("4 questions") >= 0, "libelle du bouton mis a jour : " + els.generateBtn.textContent);
els.generateBtn.click();
check(state.questions.length === 4, "generation de 4 questions (trouve : " + state.questions.length + ")");
check(("" + els.quizGrid.className).indexOf("g2") >= 0, "grille seance 4 questions : 2 colonnes (g2)");
els.zoomBtn.click();
check(("" + els.ovGrid.className).indexOf("g4") >= 0, "projection 4 questions : grille 2x2 (g4)");
els.ovClose.click();
els.qCount._listeners.change({ target: { value: "2" } });
els.generateBtn.click();
check(state.questions.length === 2, "generation de 2 questions (trouve : " + state.questions.length + ")");
els.qCount._listeners.change({ target: { value: "6" } });
els.generateBtn.click();
check(state.questions.length === 6, "retour au defaut : 6 questions");

// --- choix du type de question (optionnel) ---
var chp5 = chaptersForLevel("2nde")[4];
state.chapters = [chp5.titre];
state.chapSubtypes = {};
state.expandedChaps = {};
toggleSubtype(chp5.titre, "Somme de fractions");
doGenerate(false);
var allSomme = true;
for (var ts = 0; ts < state.questions.length; ts++) { if (state.questions[ts].subtype !== "Somme de fractions") allSomme = false; }
check(state.questions.length === 6 && allSomme, "type choisi : 6 questions de Somme de fractions uniquement");
toggleSubtype(chp5.titre, "Somme de fractions");
doGenerate(false);
var mixedSub = false;
for (var ts2 = 0; ts2 < state.questions.length; ts2++) { if (state.questions[ts2].subtype !== "Somme de fractions") mixedSub = true; }
check(mixedSub, "sans type impose : sous-types varies");
state.chapters = [];
state.chapSubtypes = {};
state.expandedChaps = {};
// --- selection des types : delegation, auto-selection, 2e generation ---
function fakeTarget(attrs, cls) {
  return { getAttribute: function (n) { return attrs[n] !== undefined ? attrs[n] : null; }, className: cls || "" };
}
function lastChips(n) {
  var arr = [];
  for (var k in document.__els) { if (document.__els.hasOwnProperty(k) && k.substring(0, 3) === "_el") arr.push(k); }
  arr.sort(function (a, b) { return parseInt(a.substring(3), 10) - parseInt(b.substring(3), 10); });
  var out = [], sl = arr.slice(-n);
  for (var li = 0; li < sl.length; li++) out.push(document.__els[sl[li]]);
  return out;
}
var chSel = "5. Effectuer des operations entre des fractions simples";
state.chapters = []; state.chapSubtypes = {}; state.expandedChaps = {};
renderChapters();
var selChips = lastChips(24);
selChips[4].onclick({ target: fakeTarget({ "data-act": "x" }) });
check(!!state.expandedChaps[chSel], "delegation : clic fleche etend le chapitre");
var selChips2 = lastChips(24);
selChips2[4].onclick({ target: fakeTarget({ "data-sub": "Somme de fractions" }, "subchip") });
check(state.chapters.length === 1 && state.chapters[0] === chSel, "cocher un type selectionne le chapitre automatiquement");
var selChips3 = lastChips(24);
doGenerate(false);
var selOk1 = state.questions.length === 6;
for (var sq1 = 0; sq1 < state.questions.length; sq1++) { if (state.questions[sq1].subtype !== "Somme de fractions") selOk1 = false; }
check(selOk1, "types choisis (via clics) : 6 questions filtres");
doGenerate(false);
var selOk2 = state.questions.length === 6;
for (var sq2 = 0; sq2 < state.questions.length; sq2++) { if (state.questions[sq2].subtype !== "Somme de fractions") selOk2 = false; }
check(selOk2, "2e generation : filtre toujours actif");
var selBefore = state.chapters.length;
selChips3[4].onclick({ target: fakeTarget({}, "subrow") });
check(state.chapters.length === selBefore && !!state.chapSubtypes[chSel]["Somme de fractions"], "clic dans la zone de types : rien ne change");
state.chapters = []; state.chapSubtypes = {}; state.expandedChaps = {};

// --- mode reponse courte : generation, saisie, correction, bilan, projection, exports ---
els.propMode._listeners.change({ target: { checked: false } });
check(state.mode === "open", "case a cocher : mode reponse courte actif");
check(els.modeHint.textContent.indexOf("r\u00E9ponse courte") >= 0, "aide du mode mise a jour");
doGenerate(false);
check(state.questions.length === 6, "6 questions generees en mode reponse courte");
var openAll = true;
for (var om = 0; om < state.questions.length; om++) {
  if (!state.questions[om].answer) openAll = false;
  if (state.questions[om].openOk === false) openAll = false;
}
check(openAll, "mode reponse courte : reponse attendue sur chaque question");
check(els.quizGrid.innerHTML.indexOf("ans-in") >= 0, "champs de saisie affiches");
check(els.quizGrid.innerHTML.indexOf("class='opt'") < 0, "aucune proposition affichee");
state.answers[0] = state.questions[0].answer;
state.answers[1] = "reponse volontairement fausse";
els.revealBtn.click();
check(state.revealed === true, "correction activee en mode reponse courte");
check(els.bilanList.innerHTML.indexOf("attendue") >= 0, "bilan : reponse attendue affichee");
check(sessionScore() === 1, "score du mode ouvert : exactement 1/6 (trouve : " + sessionScore() + ")");
var txtOpen = buildBilanText();
check(txtOpen.indexOf("attendue") >= 0, "bilan texte : reponse attendue");
var expOpen = buildExportInner(true);
check(expOpen.indexOf("exp-ans") >= 0, "export PNG corrige : reponse attendue");
check(expOpen.indexOf("exp-opt") < 0, "export PNG corrige : aucune proposition");
var expOpenNC = buildExportInner(false);
check(expOpenNC.indexOf("exp-ans") < 0 && expOpenNC.indexOf("exp-opt") < 0, "export PNG exercice : ni reponse ni proposition");
els.zoomBtn.click();
check(els.ovGrid.innerHTML.indexOf("ovblank") >= 0, "projection : emplacement de reponse vide");
els.ovToggle.click();
check(els.ovGrid.innerHTML.indexOf("R\u00E9ponse :") >= 0, "projection : reponse attendue affichee");
els.ovClose.click();
els.resetAnswersBtn.click();
check(state.revealed === false, "effacer les reponses desactive la correction (mode ouvert)");
els.propMode._listeners.change({ target: { checked: true } });
check(state.mode === "qcm", "retour au mode propositions");

// --- course aux nombres : generation, chrono, correction automatique, purge ---
els.courseBtn._listeners.click();
check(state.questions.length === 10, "course : 10 questions generees");
check(state.mode === "open", "course : mode reponse courte force");
check(__intervalFn !== null, "course : chronometre actif");
check(state.course !== null, "course : etat course present");
state.answers[0] = state.questions[0].answer;
state.course.endsAt = new Date().getTime() - 1;
__intervalFn();
check(state.revealed === true, "course : expiration du chrono corrige la seance");
check(__intervalFn === null, "course : chronometre arrete apres correction");
var courseScore = 0;
for (var csi = 0; csi < state.questions.length; csi++) { if (sameAnswer(state.answers[csi], state.questions[csi].answer, state.questions[csi].answerAlt)) courseScore++; }
check(courseScore === 1, "course : score 1/10 apres correction");
els.propMode._listeners.change({ target: { checked: true } });
doGenerate(false);
check(state.course === null && state.questions.length === 6, "course : une generation normale purge la course");

WScript.Echo(fails === 0 ? "UI: OK (tous les flux)" : "UI: " + fails + " ECHECS");
G += fails;

// --- Etape 9 : exports PNG (XML valide par template) ---
// questions reelles
state.niveau = "2nde";
state.chapters = [];
state.questions = genSession("2nde", [], 4242);
state.seed = 4242;
WScript.Echo("Questions: " + state.questions.length);

// test xmlEnt
var bad = xmlEnt("a&times;b&le;c&amp;d&lt;e&xyz;f");
if (bad !== "a\u00D7b\u2264c&amp;d&lt;e&xyz;f") WScript.Echo("ERREUR xmlEnt");

function svgWrap(content) {
  return "<svg xmlns='http://www.w3.org/2000/svg' width='1240' height='900'>"
    + "<foreignObject x='0' y='0' width='1240' height='900'>"
    + "<div xmlns='http://www.w3.org/1999/xhtml' class='exp-root' style='width:100%'>"
    + "<style type='text/css'>" + EXP_CSS + "</style>" + content
    + "</div></foreignObject></svg>";
}
function checkXml(name, content) {
  var x = new ActiveXObject("Msxml2.DOMDocument.6.0");
  x.async = false;
  var ok = x.loadXML(svgWrap(content));
  if (!ok || x.parseError.errorCode !== 0) {
    WScript.Echo(name + " INVALIDE: " + x.parseError.reason + " (ligne " + x.parseError.line + ")");
    return false;
  }
  WScript.Echo(name + " VALIDE");
  return true;
}

// variante 1 : avec corrections
var inner = buildExportInner(true);
WScript.Echo("Taille inner (avec corrections): " + inner.length);
if (inner.indexOf("Correction :") < 0) { WScript.Echo("ERREUR: corrections absentes de la variante corrige"); WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }

// variante 2 : sans corrections (exercice)
var innerNC = buildExportInner(false);
WScript.Echo("Taille inner (sans corrections): " + innerNC.length);
if (innerNC.indexOf("Correction :") >= 0) { WScript.Echo("ERREUR: corrections presentes dans la variante exercice"); WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }


// --- Validation XML par template : chaque question (y compris SVG graphiques) doit donner un XML valide ---
var xmlBad = 0;
for (var ti2 = 0; ti2 < T.length; ti2++) {
  var got2 = firstInst(ti2, function (a) { return 888 + ti2 * 53 + a * 911; });
  if (!got2) continue;
  var content = "<div class='exp-q'><div class='exp-qs'>" + xmlEnt(renderMath(got2.statement)) + "</div>";
  for (var oo3 = 0; oo3 < got2.options.length; oo3++) {
    content += "<div class='exp-opt'>" + xmlEnt(renderMath(got2.options[oo3])) + "</div>";
  }
  content += "<div class='exp-corr'>" + xmlEnt(renderMath(got2.correction)) + "</div></div>";
  var xw = new ActiveXObject("Msxml2.DOMDocument.6.0");
  xw.async = false;
  var okw = xw.loadXML(svgWrap(content));
  if (!okw || xw.parseError.errorCode !== 0) {
    WScript.Echo("XML INVALIDE pour T" + (ti2 + 1) + " : " + xw.parseError.reason);
    xmlBad++;
  }
}
// variante reponse courte : enonce + reponse attendue + corrige par template ouvert
var okm9 = openOkMap();
var xmlBadO = 0;
for (var ti3 = 0; ti3 < T.length; ti3++) {
  if (okm9[ti3] === false) continue;
  var got3 = firstInst(ti3, function (a) { return 1234 + ti3 * 71 + a * 811; });
  if (!got3) continue;
  var contentO = "<div class='exp-q'><div class='exp-qs'>" + xmlEnt(renderMath(got3.stmtOpen ? got3.stmtOpen : got3.statement)) + "</div>";
  contentO += "<div class='exp-ans'>R\u00E9ponse : " + xmlEnt(renderMath(got3.ansOpen ? got3.ansOpen : got3.options[got3.correctIndex])) + "</div>";
  contentO += "<div class='exp-corr'>" + xmlEnt(renderMath(got3.correction)) + "</div></div>";
  var xo = new ActiveXObject("Msxml2.DOMDocument.6.0");
  xo.async = false;
  var oko = xo.loadXML(svgWrap(contentO));
  if (!oko || xo.parseError.errorCode !== 0) {
    WScript.Echo("XML OUVERT INVALIDE pour T" + (ti3 + 1) + " : " + xo.parseError.reason);
    xmlBadO++;
  }
}
if (xmlBadO > 0) { WScript.Echo("VALIDATION PAR TEMPLATE (OUVERT): " + xmlBadO + " ECHECS"); WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
WScript.Echo("XML valide en mode reponse courte pour chacun des templates ouverts : OK");
if (xmlBad > 0) { WScript.Echo("VALIDATION PAR TEMPLATE: " + xmlBad + " ECHECS"); WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
WScript.Echo("XML valide pour chacun des " + T.length + " templates : OK");
var okA = checkXml("XML seance (avec corrections)", inner);
var okB = checkXml("XML seance (sans corrections)", innerNC);
if (!okA || !okB) { WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }

// entites nommees interdites en XML ?
var re = /&(\w+);/g;
var m2, badEnt = [];
while ((m2 = re.exec(inner)) !== null) {
  if (m2[1] !== "amp" && m2[1] !== "lt" && m2[1] !== "gt" && m2[1] !== "quot" && m2[1] !== "apos") {
    badEnt.push(m2[1]);
  }
}
if (badEnt.length) { WScript.Echo("ENTITES INVALIDES: " + badEnt.join(",")); WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
WScript.Echo("Entites: OK");

// niveau 1ere avec chapitres selectionnes + bilan
state.niveau = "1ere";
var chs = chaptersForLevel("1ere");
state.chapters = [chs[2].titre, chs[24].titre];
state.questions = genSession("1ere", themesForChapters("1ere", state.chapters), 777);
var inner2 = buildExportInner(true);
var okC = checkXml("XML 1ere (chapitres selectionnes)", inner2);
if (!okC) { WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }

// seance complete en mode reponse courte (export corrige)
state.mode = "open";
state.questions = genSession("2nde", [], 4242, undefined, "open");
state.answers = [];
for (var ao2 = 0; ao2 < state.questions.length; ao2++) state.answers.push("");
state.revealed = true;
var innerO9 = buildExportInner(true);
var okO9 = checkXml("XML seance reponse courte (avec corrections)", innerO9);
if (!okO9) { WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
state.mode = "qcm";
state.questions = genSession("1ere", themesForChapters("1ere", state.chapters), 777);


// --- Securite entites : TOUT template doit produire un XML-safe apres xmlEnt(renderMath(...)) ---
var badEnt2 = {};
for (var ti = 0; ti < T.length; ti++) {
  var got = firstInst(ti, function (a) { return 555 + ti * 31 + a * 977; });
  if (!got) continue;
  var strs = [got.statement, got.correction];
  for (var oi2 = 0; oi2 < got.options.length; oi2++) strs.push(got.options[oi2]);
  for (var si = 0; si < strs.length; si++) {
    var out2 = xmlEnt(renderMath(strs[si]));
    var re2 = /&(\w+);/g, m3;
    while ((m3 = re2.exec(out2)) !== null) {
      var nm = m3[1];
      if (nm !== "amp" && nm !== "lt" && nm !== "gt" && nm !== "quot" && nm !== "apos") {
        if (!badEnt2[nm]) badEnt2[nm] = "T" + (ti + 1);
      }
    }
  }
}
var nBad = 0;
for (var k2 in badEnt2) { if (badEnt2.hasOwnProperty(k2)) { WScript.Echo("ENTITE NON CONVERTIE: &" + k2 + "; (premiere occurrence " + badEnt2[k2] + ")"); nBad++; } }
if (nBad > 0) { WScript.Echo("RESULTAT: ECHEC"); WScript.Quit(1); }
WScript.Echo("Entites securisees sur les " + T.length + " templates : OK");
state.answers = [];
for (var a2 = 0; a2 < state.questions.length; a2++) state.answers.push(a2 % 4);
state.revealed = true;
var inner3 = buildBilanInner();
var okD = checkXml("XML bilan", inner3);
var txt = buildBilanText();
WScript.Echo("--- APERCU TEXTE BILAN ---");
WScript.Echo(txt);
WScript.Echo("--- FIN APERCU ---");
WScript.Echo(okD ? "RESULTAT: OK" : "RESULTAT: ECHEC");
G += (okD ? 0 : 1);

// --- Bilan global ---
WScript.Echo("");
WScript.Echo("============================================================");
WScript.Echo(G === 0 ? "VALIDATION COMPLETE: OK" : "VALIDATION COMPLETE: ECHEC (" + G + " problemes)");
WScript.Echo("============================================================");
WScript.Quit(G === 0 ? 0 : 1);
