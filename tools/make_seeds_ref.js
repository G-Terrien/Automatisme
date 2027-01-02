#!/usr/bin/env node
// Regenerate les references de non-regression (test_seeds_ref.json).
// A executer UNIQUEMENT quand un changement du generateur est volontaire :
//   node tools/make_seeds_ref.js
"use strict";
var fs = require("fs");
var vm = require("vm");
var sb = { Math: Math, Date: Date, console: console };
vm.createContext(sb);
vm.runInContext(fs.readFileSync("_engine_only.js", "utf8"), sb);
function dump(code) {
  var qs = vm.runInContext(code, sb);
  var lines = [];
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    lines.push((q.statement || "").replace(/\s+/g, " ") + " :: " + (q.answer !== undefined ? q.answer : q.options[q.correctIndex]));
  }
  return lines;
}
var ref = {
  _comment: "References de non-regression. Regenerer via node tools/make_seeds_ref.js si le generateur change volontairement.",
  s1: dump('genSession("2nde", [], 7777, null, "qcm", 4)'),
  s2: dump('genSession("1ere", [], 4242, null, "open", 4)'),
  s3: dump('genSession("1ere", ["Proportions","Fractions"], 2026, null, "qcm", 6)')
};
fs.writeFileSync("test_seeds_ref.json", JSON.stringify(ref, null, 1) + "\n");
console.log("test_seeds_ref.json regenere : " + ref.s1.length + " + " + ref.s2.length + " + " + ref.s3.length + " lignes");
