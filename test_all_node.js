#!/usr/bin/env node
// Portage Node multi-plateforme de la validation cscript (_test_all.js).
// Usage : node test_all_node.js
// Sections :
//   0. Assemblage de automatismes.html (%%ENGINE%%)
//   1. Chargement moteur + invariant ASCII
//   2. 3000 questions aleatoires (options uniques, correction, enonce)
//   3. Robustesse par chapitre (2nde + 1ere, modes qcm et open)
//   4. Rotation de graine (deux jours consecutifs != chapitres de depart)
//   5. Mode reponse courte : reponse attendue partout
//   6. SVG des options : aucun caractere XML invalide
//   7. Verifications statiques de l UI (ids, placeholder, boutons)
// Sortie : "VALIDATION COMPLETE: OK" + exit 0, ou premier defaut + exit 1.
"use strict";
var fs = require("fs");
var vm = require("vm");

function fail(msg) {
  console.log("ECHEC : " + msg);
  process.exit(1);
}

// ---------- 0. Assemblage ----------
var tpl = fs.readFileSync("_ui_template.html", "utf8");
var eng = fs.readFileSync("_engine_only.js", "utf8");
if (tpl.split("%%ENGINE%%").length !== 2) fail("placeholder %%ENGINE%% absent ou multiple dans _ui_template.html");
var out = tpl.split("%%ENGINE%%").join(eng);
fs.writeFileSync("automatismes.html", out);
console.log("0. HTML assemble : " + out.length + " caracteres");

// ---------- 1. Chargement moteur + ASCII (hors commentaires) ----------
var engCode = eng.split(/\r?\n/).filter(function (l) { return !/^\s*\/\//.test(l); }).join("\n");
var noASCII = engCode.match(/[àâçéèêëîïôùûûüœÀÂÇÉÈÊËÎÏÔÙÛÜŒ]/);
if (noASCII) fail("caractere accentue dans le code moteur (contrainte cscript ASCII) : " + JSON.stringify(noASCII[0]));
var sandbox = { console: console, Math: Math, Date: Date, RegExp: RegExp, parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN, String: String, Number: Number, Array: Array, Object: Object, JSON: JSON };
vm.createContext(sandbox);
vm.runInContext(eng + "\n;__export = { T: T, buildCatalog: buildCatalog, genSession: genSession, genCourse: genCourse, chaptersForLevel: chaptersForLevel, themesForChapters: themesForChapters, themesForLevel: themesForLevel, openOkMap: openOkMap, makeRng: makeRng, subtypeFamilies: subtypeFamilies };", sandbox);
var E = sandbox.__export;
if (!E.T || E.T.length < 100) fail("moteur non charge ou T trop petit");
console.log("1. Moteur charge : " + E.T.length + " templates, moteur ASCII pur");

// ---------- 2. 3000 questions aleatoires ----------
var nGen = 0, nOpen = 0;
for (var i = 0; i < 3000; i++) {
  var ti = (i * 7919 + 13) % E.T.length;
  var rng = E.makeRng(1000 + i * 31);
  var q = E.T[ti](rng);
  if (!q) continue;
  nGen++;
  if (!q.statement || !q.correction) fail("template " + ti + " : enonce ou correction vide");
  if (!q.options || q.options.length !== 4) fail("template " + ti + " : options != 4");
  if (q.correctIndex < 0 || q.correctIndex > 3) fail("template " + ti + " : correctIndex invalide");
  var seen = {};
  for (var k = 0; k < 4; k++) {
    if (seen[q.options[k]]) fail("template " + ti + " : options en doublon (" + q.options[k] + ")");
    seen[q.options[k]] = true;
  }
  if (q.niveau !== "2nde" && q.niveau !== "1ere") fail("template " + ti + " : niveau invalide " + q.niveau);
  if (!q.theme || !q.subtype) fail("template " + ti + " : theme ou subtype manquant");
}
if (nGen < 2500) fail("trop de generations nulles : " + nGen + "/3000");
console.log("2. " + nGen + " questions generees : options uniques, corrections presentes");

// ---------- 3. Robustesse par chapitre ----------
var levels = ["2nde", "1ere"];
for (var L = 0; L < levels.length; L++) {
  var niv = levels[L];
  var chs = E.chaptersForLevel(niv);
  for (var ci = 0; ci < chs.length; ci++) {
    var themes = E.themesForChapters(niv, [chs[ci].titre]);
    for (var m = 0; m < 2; m++) {
      var mode = m === 0 ? "qcm" : "open";
      var qs = E.genSession(niv, themes, 4000 + ci * 17 + m * 3, null, mode, 4);
      if (!qs || qs.length === 0) fail(niv + " chapitre " + chs[ci].titre + " (" + mode + ") : aucune question");
    }
  }
  console.log("3. Robustesse " + niv + " : " + chs.length + " chapitres, 2 modes, OK");
}

// ---------- 4. Rotation de graine ----------
function firstThemes(niv, seed) {
  var cat = E.buildCatalog();
  var qs = E.genSession(niv, E.themesForLevel(cat, niv), seed, null, "qcm", 6);
  var th = [];
  for (var x = 0; x < qs.length; x++) if (th.indexOf(qs[x].theme) < 0) th.push(qs[x].theme);
  return th;
}
var tA = firstThemes("1ere", 20261001);
var tB = firstThemes("1ere", 20261002);
if (tA[0] === tB[0]) fail("rotation de graine : deux jours consecutifs commencent par le meme theme");
console.log("4. Rotation de graine OK (" + tA[0] + " vs " + tB[0] + ")");

// ---------- 4b. Course reproductible ----------
var cA = E.genCourse("2nde", 20260704, 10);
var cB = E.genCourse("2nde", 20260704, 10);
var cC = E.genCourse("2nde", 20260705, 10);
if (cA.length === 0) fail("course : aucune question generee");
if (cA.length !== cB.length) fail("course : meme graine, nombre de questions different");
for (var c1 = 0; c1 < cA.length; c1++) {
  if (cA[c1].statement !== cB[c1].statement) fail("course : meme graine, question " + (c1 + 1) + " differente");
}
var diffC = 0;
for (var c2 = 0; c2 < Math.min(cA.length, cC.length); c2++) {
  if (cA[c2].statement !== cC[c2].statement) diffC++;
}
if (diffC === 0) fail("course : graines differentes, questions identiques");
console.log("4b. Course reproductible : meme graine = memes questions (" + cA.length + " questions)");

// ---------- 5. Mode reponse courte ----------
var okm = E.openOkMap();
var excluded = 0;
for (var t = 0; t < E.T.length; t++) if (okm[t] === false) excluded++;
for (var o2 = 0; o2 < 300; o2++) {
  var q2 = E.T[(o2 * 104729 + 7) % E.T.length](E.makeRng(7000 + o2 * 37));
  if (!q2 || okm[(o2 * 104729 + 7) % E.T.length] === false) continue;
  var seed = 9000 + o2;
  var themeOnly = {};
  themeOnly[q2.theme] = true;
  var qs3 = E.genSession(q2.niveau, [q2.theme], seed, null, "open", 2);
  for (var z = 0; qs3 && z < qs3.length; z++) {
    if (!qs3[z].answer || qs3[z].answer === "") fail("mode open : reponse attendue vide (theme " + qs3[z].theme + ")");
  }
}
console.log("5. Mode reponse courte : reponse attendue partout (" + excluded + " templates exclus)");

// ---------- 6. SVG des options ----------
for (var s = 0; s < E.T.length; s++) {
  for (var a = 0; a < 60; a++) {
    var q3 = E.T[s](E.makeRng(5000 + s * 11 + a * 97));
    if (!q3) continue;
    for (var op = 0; op < 4; op++) {
      if (q3.options[op].indexOf("<svg") !== -1 && q3.options[op].replace(/&#\d+;|&\w+;/g, "").indexOf("&") !== -1) {
        fail("template " + s + " : & brut dans une option SVG (XML invalide)");
      }
    }
    break;
  }
}
console.log("6. SVG des options : aucun caractere XML invalide");

// ---------- 7. Verifications statiques de l UI ----------
var ids = ["exportBtn", "printBtn", "printCorrBtn", "shareBtn", "themeBtn", "revealBtn", "quizGrid", "bilanPanel", "printRoot"];
for (var ii = 0; ii < ids.length; ii++) {
  if (out.indexOf('id="' + ids[ii] + '"') === -1) fail("id UI manquant dans le HTML assemble : " + ids[ii]);
}
if (out.indexOf("%%ENGINE%%") !== -1) fail("placeholder restant dans automatismes.html");
if (out.indexOf("@media print") === -1) fail("CSS d impression absent");
if (out.indexOf("printBtn\").addEventListener") === -1) fail("bouton d impression sujet non branche");
if (out.indexOf("printCorrBtn\").addEventListener") === -1) fail("bouton d impression corrige non branche");
if (out.indexOf("shareBtn\").addEventListener") === -1) fail("bouton de partage non branche");
if (out.indexOf("body.light") === -1) fail("theme clair absent du CSS");
if (out.indexOf("URL_CFG") === -1) fail("lecture des parametres d URL absente");
console.log("7. UI statique : ids, CSS print, theme clair, partage URL, OK");

// ---------- 8. Non-regression des graines ----------
// Les sessions de reference sont figees dans test_seeds_ref.json.
// Si le generateur change VOLONTAIREMENT, regenerer via :
//   node tools/make_seeds_ref.js
function dumpSession(code) {
  var qs = vm.runInContext(code, sandbox);
  var lines = [];
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    lines.push((q.statement || "").replace(/\s+/g, " ") + " :: " + (q.answer !== undefined ? q.answer : q.options[q.correctIndex]));
  }
  return lines;
}
var ref = JSON.parse(fs.readFileSync("test_seeds_ref.json", "utf8"));
var cases = [
  ["s1", 'genSession("2nde", [], 7777, null, "qcm", 4)'],
  ["s2", 'genSession("1ere", [], 4242, null, "open", 4)'],
  ["s3", 'genSession("1ere", ["Proportions","Fractions"], 2026, null, "qcm", 6)']
];
for (var c = 0; c < cases.length; c++) {
  var got = dumpSession(cases[c][1]);
  var want = ref[cases[c][0]];
  if (!want || want.length !== got.length) fail("non-regression " + cases[c][0] + " : longueur " + got.length + " != " + (want ? want.length : "absente") + " (regenerer test_seeds_ref.js si le changement est volontaire)");
  for (var g = 0; g < got.length; g++) {
    if (got[g] !== want[g]) fail("non-regression " + cases[c][0] + " ligne " + (g + 1) + " :\n  attendu : " + want[g] + "\n  obtenu : " + got[g] + "\n(regenerer via node tools/make_seeds_ref.js si le changement est volontaire)");
  }
}
console.log("8. Non-regression des graines : 3 sessions de reference identiques");

// ---------- 9. Equilibrage des domaines ----------
function domainsOf(qs) {
  var seenD = {}, nD = 0;
  for (var z = 0; z < qs.length; z++) {
    var dd = vm.runInContext("themeDomain(" + JSON.stringify(qs[z].theme) + ")", sandbox);
    if (!seenD[dd]) { seenD[dd] = true; nD++; }
  }
  return nD;
}
for (var s9 = 0; s9 < 10; s9++) {
  var q6 = vm.runInContext('genSession("1ere", [], ' + (20261001 + s9) + ', null, "qcm", 6)', sandbox);
  if (domainsOf(q6) < 5) fail("equilibrage : 6 questions couvrent moins de 5 domaines (graine " + (20261001 + s9) + ")");
  var q4 = vm.runInContext('genSession("2nde", [], ' + (20261001 + s9) + ', null, "qcm", 4)', sandbox);
  if (domainsOf(q4) < 4) fail("equilibrage : 4 questions couvrent moins de 4 domaines (graine " + (20261001 + s9) + ")");
}
console.log("9. Equilibrage des domaines : 10 graines x 2 niveaux, diversite garantee");

console.log("VALIDATION COMPLETE: OK");
process.exit(0);
