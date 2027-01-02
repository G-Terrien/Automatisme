// ============================================================
// MOTEUR AUTOMATISMES - ES5 pur, testable avec cscript
// REGLE: UNIQUEMENT des double-guillemets pour les chaines JS.
// ============================================================

// ---------- RNG Mulberry32 (sans Math.imul) ----------
function mul32(a, b) {
  var ahi = (a >>> 16) & 0xFFFF;
  var alo = a & 0xFFFF;
  var bhi = (b >>> 16) & 0xFFFF;
  var blo = b & 0xFFFF;
  return ((alo * blo) + (((alo * bhi + ahi * blo) & 0xFFFF) << 16)) | 0;
}
function makeRng(seed) {
  var a = seed | 0;
  return function () {
    a = a + 0x6D2B79F5 | 0;
    var t = mul32(a ^ (a >>> 15), 1 | a);
    t = (t + mul32(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Arithmetique ----------
function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { var t = a % b; a = b; b = t; }
  return a || 1;
}
function simplify(n, d) {
  if (d === 0) return [n, 1];
  if (d < 0) { n = -n; d = -d; }
  var g = gcd(n, d);
  return [n / g, d / g];
}
function fracStr(n, d) {
  var s = simplify(n, d);
  if (s[1] === 1) return "" + s[0];
  if (s[0] < 0) return "-\\dfrac{" + (-s[0]) + "}{" + s[1] + "}";
  return "\\dfrac{" + s[0] + "}{" + s[1] + "}";
}

// ---------- Tirages ----------
function ri(rng, lo, hi) { return Math.floor(rng() * (hi - lo + 1)) + lo; }
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function shuf(rng, arr) {
  var a = arr.slice(), i, j, t;
  for (i = a.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

// ---------- Construction des choix ----------
function buildChoices(rng, correct, d1, d2, d3) {
  var cs = "" + correct;
  var inits = [d1, d2, d3];
  var seen = {}; seen[cs] = true;
  var uniq = [correct];
  for (var i = 0; i < inits.length; i++) {
    var k = "" + inits[i];
    if (!seen[k]) { seen[k] = true; uniq.push(inits[i]); }
  }
  var guard = 0;
  while (uniq.length < 4 && guard < 100) {
    guard++;
    var num = Number(correct);
    if (!isNaN(num)) {
      var delta = pick(rng, [-5, -3, -2, -1, 1, 2, 3, 5, -10, 10]);
      var cand = "" + (num + delta);
      if (!seen[cand]) { seen[cand] = true; uniq.push("" + (num + delta)); }
    } else {
      // perturber le dernier chiffre : option visible et plausible (jamais de quasi-doublon)
      var mm = /(\d)(\D*)$/.exec(cs);
      if (mm) {
        var dg = parseInt(mm[1], 10) + (guard % 3) + 1;
        var cand2 = cs.substring(0, mm.index) + dg + mm[2];
        if (!seen[cand2]) { seen[cand2] = true; uniq.push(cand2); }
      } else {
        var cand3 = cs + " ?";
        if (!seen[cand3]) { seen[cand3] = true; uniq.push(cand3); }
      }
    }
  }
  var opts = shuf(rng, uniq);
  var ci = -1;
  for (var j = 0; j < opts.length; j++) { if ("" + opts[j] === cs) { ci = j; break; } }
  return { options: opts, correctIndex: ci };
}

// hasDup : vrai si deux des quatre choix sont identiques (le template doit regenerer)
function hasDup(a, b, c, d) {
  return a === b || a === c || a === d || b === c || b === d || c === d;
}
// term(n) : retourne "+5" ou "-5" (jamais de double signe)
function term(n) {
  if (n === 0) return "";
  if (n >= 0) return "+" + n;
  return "" + n; // le - est deja la
}
// cx(a) : coefficient de x sans "1x" disgracieux ("x", "-x", "3x")
function cx(a) {
  if (a === 1) return "x";
  if (a === -1) return "-x";
  return a + "x";
}

// pickNiv(rng) : niveau aleatoire (consomme exactement un tirage rng, au meme endroit)
function pickNiv(rng) { return rng() < 0.5 ? "2nde" : "1ere"; }

// ============================================================
// TEMPLATES
// ============================================================

var T = [];

// === 1. Somme de fractions (2nde) ===
T.push(function (rng) {
  var b = ri(rng, 2, 9), d = ri(rng, 2, 9);
  while (b === d) d = ri(rng, 2, 9);
  var a = ri(rng, 1, b - 1), c = ri(rng, 1, d - 1);
  while (gcd(a, b) !== 1) a = ri(rng, 1, b - 1);
  while (gcd(c, d) !== 1) c = ri(rng, 1, d - 1);
  var den = b * d / gcd(b, d); // PPCM : le plus petit denominateur commun
  var na = a * (den / b), nc = c * (den / d);
  var num = na + nc;
  var correct = fracStr(num, den);
  var e1 = fracStr(a + c, b + d);
  var e2 = fracStr(a * c, b * d);
  var e3 = fracStr(a + c, den);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Somme de fractions", mental: true,
    statement: "$\\dfrac{" + a + "}{" + b + "}+\\dfrac{" + c + "}{" + d + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Denominateur commun " + den + " : $\\dfrac{" + a + "}{" + b + "}+\\dfrac{" + c + "}{" + d + "}=\\dfrac{" + na + "+" + nc + "}{" + den + "}=" + fracStr(num, den) + "$."
  };
});

// === 2. Produit de fractions (2nde) ===
T.push(function (rng) {
  var b = ri(rng, 2, 12), d = ri(rng, 2, 12);
  var a = ri(rng, 1, b - 1), c = ri(rng, 1, d - 1);
  while (gcd(a, b) !== 1) a = ri(rng, 1, b - 1);
  while (gcd(c, d) !== 1) c = ri(rng, 1, d - 1);
  var num = a * c, den = b * d;
  var correct = fracStr(num, den);
  var e1 = fracStr(a * d + c * b, den);
  var e2 = fracStr(a + c, b + d);
  var e3 = fracStr(num, den + 1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var numTxt = a + "\\times" + c;
  var denTxt = b + "\\times" + d;
  return {
    niveau: niv, theme: "Fractions", subtype: "Produit de fractions", mental: true,
    statement: "$\\dfrac{" + a + "}{" + b + "}\\times\\dfrac{" + c + "}{" + d + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On multiplie : $\\dfrac{" + numTxt + "}{" + denTxt + "}=\\dfrac{" + num + "}{" + den + "}=" + fracStr(num, den) + "$."
  };
});

// === 3. Puissances de 10 : produit (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 1, 12), b = ri(rng, -12, 15);
  var correct = "$10^{" + (a + b) + "}$";
  var e1 = "$10^{" + (a * b) + "}$";
  var e2 = "$10^{" + (a + b + 1) + "}$";
  var e3 = "$10^{" + (a - b) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Produit de puissances de 10", mental: true,
    statement: "$10^{" + a + "}\\times 10^{" + b + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$10^{" + a + "}\\times 10^{" + b + "}=10^{" + a + (b < 0 ? "+(" + b + ")" : "+" + b) + "}=10^{" + (a + b) + "}$. On <b>additionne</b> les exposants."
  };
});

// === 4. Quotient de puissances de 10 (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 3, 18), b = ri(rng, 1, a - 1);
  var correct = "$10^{" + (a - b) + "}$";
  var e1 = "$10^{" + (a + b) + "}$";
  var e2 = "$10^{" + (a * b) + "}$";
  var e3 = "$10^{" + (b - a) + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Quotient de puissances de 10", mental: true,
    statement: "$\\dfrac{10^{" + a + "}}{10^{" + b + "}}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{10^{" + a + "}}{10^{" + b + "}}=10^{" + a + "-" + b + "}=10^{" + (a - b) + "}$. On <b>soustrait</b> les exposants."
  };
});

// === 5. Racine carree : produit (2nde) ===
T.push(function (rng) {
  var a = pick(rng, [2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20]), b = pick(rng, [2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20]);
  while (b === a) b = pick(rng, [2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 17, 18, 20]);
  var prod = a * b;
  var racine = Math.sqrt(prod);
  var isSquare = racine === Math.floor(racine);
  var correct = isSquare ? "" + racine : "\\sqrt{" + prod + "}";
  var e1 = "\\sqrt{" + (a + b) + "}";
  var e2 = "\\sqrt{" + a + "}+\\sqrt{" + b + "}";
  var e3 = "" + prod;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Produit de racines carrees", mental: true,
    statement: "$\\sqrt{" + a + "}\\times\\sqrt{" + b + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\sqrt{" + a + "}\\times\\sqrt{" + b + "}=\\sqrt{" + a + "\\times" + b + "}=\\sqrt{" + prod + "}" + (isSquare ? "=" + racine : "") + "$."
  };
});

// === 6. Reduction (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), b = ri(rng, -12, 12), c = ri(rng, 2, 12), d = ri(rng, -12, 12);
  var cx = a + c, cc = b + d;
  var correct = cx + "x" + term(cc);
  var e1 = (a + c) + "x" + term(b - d);
  var e2 = (a * c) + "x" + term(cc);
  var e3 = cx + "x" + term(b * d);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Reduction", mental: true,
    statement: "Reduire : $(" + a + "x" + term(b) + ")+(" + c + "x" + term(d) + ")=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Termes en $x$ : $" + a + "x+" + c + "x=" + cx + "x$. Constantes : $" + b + term(d) + "=" + cc + "$. Donc : $" + correct + "$."
  };
});

// === 7. Developper (x+p)(x+q) (2nde) ===
T.push(function (rng) {
  var p = ri(rng, 2, 12), q = ri(rng, 2, 12);
  var correct = "x^{2}" + term(p + q) + "x" + term(p * q);
  var e1 = "x^{2}" + term(p * q) + "x" + term(p + q);
  var e2 = "x^{2}" + term(p + q + 1) + "x" + term(p * q);
  var e3 = "x^{2}" + term(p + q) + "x";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Developper (x+p)(x+q)", mental: false,
    statement: p === q ? "Developper : $(x+" + p + ")^{2}=$" : "Developper : $(x+" + p + ")(x+" + q + ")=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: p === q ? "$(x+" + p + ")^{2}=x^{2}+2\\times " + p + "\\times x+" + (p * q) + "=x^{2}+" + (2 * p) + "x+" + (p * q) + "$." : "$(x+" + p + ")(x+" + q + ")=x^{2}+(" + p + "+" + q + ")x+" + p + "\\times" + q + "=x^{2}+" + (p + q) + "x+" + (p * q) + "$."
  };
});

// === 8. Developper (ax+b)(cx+d) (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 2, 8), b = ri(rng, 1, 9), c = ri(rng, 2, 8), d = ri(rng, 1, 9);
  var A = a * c, B = a * d + b * c, C = b * d;
  var correct = A + "x^{2}" + term(B) + "x" + term(C);
  var e1 = A + "x^{2}" + term(a * d - b * c) + "x" + term(C);
  var e2 = (a + c) + "x^{2}" + term(B) + "x" + term(C);
  var e3 = A + "x^{2}" + term(B) + "x" + term(b + d);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Double distributivite", mental: false,
    statement: "Developper : $(" + a + "x+" + b + ")(" + c + "x+" + d + ")=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "x\\times" + c + "x=" + A + "x^{2}$, $" + a + "x\\times" + d + "=" + (a * d) + "x$, $" + b + "\\times" + c + "x=" + (b * c) + "x$, $" + b + "\\times" + d + "=" + C + "$. Total : $" + A + "x^{2}+" + B + "x+" + C + "$."
  };
});

// === 9. Factoriser x^2-a^2 (2nde) ===
T.push(function (rng) {
  var withK = rng() < 0.5;
  var p = ri(rng, 2, 15);
  var correct, e1, e2, e3, stmt, corr;
  if (!withK) {
    stmt = "Factoriser : $x^{2}-" + (p * p) + "=$";
    correct = "(x-" + p + ")(x+" + p + ")";
    e1 = "(x-" + p + ")^{2}";
    e2 = "(x-" + p + ")(x-" + p + ")";
    e3 = "(x-" + (2 * p) + ")(x+" + (2 * p) + ")";
    corr = "$x^2-" + (p * p) + "=x^2-" + p + "^2=(x-" + p + ")(x+" + p + ")$.";
  } else {
    var k = ri(rng, 2, 5), b = ri(rng, 1, 9);
    stmt = "Factoriser : $" + (k * k) + "x^{2}-" + (b * b) + "=$";
    correct = "(" + k + "x-" + b + ")(" + k + "x+" + b + ")";
    e1 = "(" + k + "x-" + b + ")^{2}";
    e2 = "(x-" + b + ")(x+" + b + ")";
    e3 = "(" + (k + 1) + "x-" + b + ")(" + (k + 1) + "x+" + b + ")";
    corr = "$" + (k * k) + "x^{2}-" + (b * b) + "=(" + k + "x)^{2}-" + b + "^2=(" + k + "x-" + b + ")(" + k + "x+" + b + ")$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Factoriser (difference de carres)", mental: false,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 10. Factoriser facteur commun (2nde) ===
T.push(function (rng) {
  var k = ri(rng, 2, 9), a = ri(rng, 2, 9), b = ri(rng, 2, 9);
  var correct = k + "(" + a + "x+" + b + ")";
  var e1 = (k * a) + "x+" + (k * b);
  var e2 = k + "(" + (a + b) + "x)";
  var e3 = (k * a) + "(x+" + b + ")";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Factoriser (facteur commun)", mental: false,
    statement: "Factoriser : $" + (k * a) + "x+" + (k * b) + "=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Facteur commun $" + k + "$ : $" + (k * a) + "x+" + (k * b) + "=" + k + "(" + a + "x+" + b + ")$."
  };
});

// === 11. Equation premier degre (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), x0 = ri(rng, 2, 12), b = ri(rng, 1, 12);
  var rhs = a * x0 + b;
  var correct = "$x=" + x0 + "$";
  var e1 = "$x=" + (rhs - a) + "$";
  var e2 = "$x=" + Math.round(rhs / a) + "$";
  var e3 = "$x=" + (-x0) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Equation du premier degre", mental: true,
    statement: "Resoudre $" + a + "x+" + b + "=" + rhs + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "x+" + b + "=" + rhs + "\\Rightarrow " + a + "x=" + (rhs - b) + "\\Rightarrow x=" + x0 + "$."
  };
});

// === 12. Equation produit nul (2nde) ===
T.push(function (rng) {
  var p = ri(rng, 2, 15), q = ri(rng, 2, 15);
  var correct = p + " et -" + q;
  var e1 = p + " et " + q;
  var e2 = "-" + p + " et " + q;
  var e3 = "" + (p * q);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Equation produit nul", mental: true,
    statement: "Solutions de $(x-" + p + ")(x+" + q + ")=0$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Produit nul : $x-" + p + "=0$ ou $x+" + q + "=0$, soit $x=" + p + "$ ou $x=-" + q + "$."
  };
});

// === 13. Signe de ax+b (2nde) ===
T.push(function (rng) {
  var a = pick(rng, [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
  var b = ri(rng, -12, 12);
  var r = -b / a;
  if (r !== Math.floor(r)) return null;
  var correct = a > 0 ? "$x>" + r + "$" : "$x<" + r + "$";
  var e1 = a > 0 ? "$x<" + r + "$" : "$x>" + r + "$";
  var e2 = a > 0 ? "$x>" + (-r) + "$" : "$x<" + (-r) + "$";
  var e3 = "$x=" + r + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Inequations et signe", subtype: "Signe de ax+b", mental: false,
    statement: "Resoudre l inequation $" + a + "x" + term(b) + ">0$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "L expression s annule en $x=" + r + "$. Le coefficient $" + a + (a > 0 ? "$ est positif : l expression est positive apres son zero." : "$ est negatif : l expression est positive avant son zero.")
  };
});

// === 14. Pourcentage d une quantite (2nde) ===
T.push(function (rng) {
  var p = pick(rng, [2, 4, 5, 10, 15, 20, 25, 40, 50, 60, 75, 80, 90]);
  var N = pick(rng, [60, 80, 120, 150, 160, 200, 240, 300, 400, 500, 600, 800, 1000, 1200]);
  var val = N * p / 100;
  if (val !== Math.floor(val)) return null;
  var correct = "" + val;
  var e1 = "" + (N * p);
  var e2 = "" + (N * (100 - p) / 100);
  var e3 = decT(val / 100, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pourcentages", subtype: "Pourcentage d une quantite", mental: true,
    statement: p + " % de " + N + " =",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + p + "}{100}\\times " + N + " = " + val + "$."
  };
});

// === 15. Coefficient multiplicateur (2nde/1ere) ===
T.push(function (rng) {
  var t = pick(rng, [1, 2, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]) * pick(rng, [1, -1]);
  var cm = 1 + t / 100;
  var correct = cm.toFixed(2).replace(".", ",");
  var e1 = (cm + (t > 0 ? 1 : -1)).toFixed(2).replace(".", ",");
  var e2 = (Math.abs(t) / 100).toFixed(2).replace(".", ",");
  var e3 = (cm + (t > 0 ? -0.1 : 0.1)).toFixed(2).replace(".", ",");
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Taux d evolution", subtype: "Coefficient multiplicateur", mental: true,
    statement: "Le coefficient multiplicateur (CM) d une " + (t > 0 ? "hausse" : "baisse") + " de " + Math.abs(t) + " % :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: (t > 0 ? "Hausse" : "Baisse") + " de " + Math.abs(t) + " % : CM = 1 " + (t > 0 ? "+ " : "- ") + "\\dfrac{" + Math.abs(t) + "}{100} = " + correct + "."
  };
});

// === 16. Image par fonction affine (2nde) ===
T.push(function (rng) {
  var a = ri(rng, -8, 8); if (a === 0) a = 2;
  var b = ri(rng, -12, 12), x = ri(rng, -8, 8);
  var y = a * x + b;
  var correct = "" + y;
  var e1 = "" + (a + b * x);
  var e2 = "" + (a * x - b);
  var e3 = "" + (-y);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Image par une fonction affine", mental: true,
    statement: "$f(x)=" + cx(a) + term(b) + "$. Calculer $f(" + x + ")$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$f(" + x + ")=" + a + "\\times " + (x < 0 ? "(" + x + ")" : "" + x) + term(b) + "=" + (a * x) + term(b) + "=" + y + "$."
  };
});

// === 17. Antecedent par fonction affine (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, -9, 9), x0 = ri(rng, -7, 7);
  var y = a * x0 + b;
  var correct = "" + x0;
  var e1 = "" + y;
  var e2 = "" + (a * y + b);
  var e3 = "" + Math.round((y + b) / a);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Antecedent par une fonction affine", mental: true,
    statement: "$g(x)=" + a + "x" + term(b) + "$. Determiner l antecedent de " + y + " par $g$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "x" + term(b) + "=" + y + "\\Rightarrow " + a + "x=" + (y - b) + "\\Rightarrow x=" + x0 + "$."
  };
});

// === 18. Coefficient directeur (2nde) ===
T.push(function (rng) {
  var a = ri(rng, -8, 8); if (a === 0) a = 2;
  var xA = ri(rng, -8, 8), yA = ri(rng, -9, 9);
  var xB = xA + 2, yB = a * 2 + yA;
  var correct = "" + a;
  var e1 = "" + yA;
  var e2 = "" + (-a);
  var e3 = "" + (a + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var pA = xA < 0 ? "(" + xA + ")" : "" + xA;
  var pB = xB < 0 ? "(" + xB + ")" : "" + xB;
  var qA = yA < 0 ? "(" + yA + ")" : "" + yA;
  var qB = yB < 0 ? "(" + yB + ")" : "" + yB;
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Coefficient directeur", mental: false,
    statement: "La droite passant par $A(" + xA + " ; " + yA + ")$ et $B(" + xB + " ; " + yB + ")$ a pour coefficient directeur :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$a=\\dfrac{y_B-y_A}{x_B-x_A}=\\dfrac{" + qB + "-" + qA + "}{" + pB + "-" + pA + "}=" + a + "$."
  };
});

// === 19. Equation reduite de droite (2nde) ===
T.push(function (rng) {
  var a = ri(rng, -7, 7); if (a === 0) a = 2;
  var b = ri(rng, -9, 9);
  var correct = "y=" + cx(a) + term(b);
  var e1 = "y=" + cx(b) + term(a);
  var e2 = "y=" + cx(a) + term(-b);
  var e3 = "y=" + cx(a + b) + term(b);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Equation reduite de droite", mental: true,
    statement: "Droite de coefficient directeur " + a + " et ordonnee a l origine " + b + " :",
    stmtOpen: "Donner l equation reduite de la droite de coefficient directeur " + a + " et d ordonnee a l origine " + b + " :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$y=ax+b$ avec $a=" + a + "$ et $b=" + b + "$."
  };
});

// === 20. Moyenne (2nde) ===
T.push(function (rng) {
  var n = ri(rng, 4, 8);
  var vals = [], s = 0, i;
  for (i = 0; i < n; i++) { var v = ri(rng, 2, 25); vals.push(v); s += v; }
  var moy = s / n;
  if (moy !== Math.floor(moy)) return null;
  var correct = "" + moy;
  var e1 = "" + s;
  var e2 = "" + Math.round((vals[0] + vals[n - 1]) / 2);
  var e3 = "" + (moy + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Moyenne", mental: true,
    statement: "Moyenne de : " + vals.join(" ; "),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Moyenne $=\\dfrac{" + vals.join("+") + "}{" + n + "}=" + moy + "$."
  };
});

// === 21. Mediane (2nde/1ere) ===
// Deux presentations : liste de valeurs ou tableau d effectifs (fusion de
// l ancien sous-type "Mediane avec effectifs").
T.push(function (rng) {
  var byList = rng() < 0.5;
  var correct, e1, e2, e3, corr, stmt;
  if (byList) {
    var n = ri(rng, 5, 9);
    var vals = [], i;
    for (i = 0; i < n; i++) vals.push(ri(rng, 1, 30));
    vals.sort(function (x, y) { return x - y; });
    var med, medTxt;
    if (n % 2 === 1) {
      med = vals[(n - 1) / 2];
      medTxt = "" + med;
      corr = "Serie triee : la mediane est la " + ((n + 1) / 2) + "e valeur sur " + n + ", donc " + medTxt + ".";
    } else {
      med = (vals[n / 2 - 1] + vals[n / 2]) / 2;
      medTxt = med === Math.floor(med) ? "" + med : decT(med, 1);
      corr = "Serie triee : la mediane est la moyenne des " + (n / 2) + "e et " + (n / 2 + 1) + "e valeurs (sur " + n + ") : $(" + vals[n / 2 - 1] + "+" + vals[n / 2] + ")\\div 2=" + medTxt + "$.";
    }
    correct = medTxt;
    var sum = 0; for (i = 0; i < n; i++) sum += vals[i];
    e1 = "" + Math.round(sum / n);
    e2 = "" + vals[0];
    e3 = "" + vals[n - 1];
    stmt = "Mediane de : " + vals.join(" ; ");
  } else {
    var c1 = ri(rng, 1, 4), c2 = ri(rng, 2, 5), c3 = ri(rng, 1, 4);
    var tot = c1 + c2 + c3;
    if (tot % 2 === 0) c3++;
    tot = c1 + c2 + c3;
    var rank = (tot + 1) / 2;
    if (c1 >= rank || c1 + c2 < rank) return null;
    var v1 = ri(rng, 1, 10), v2 = v1 + ri(rng, 2, 8), v3 = v2 + ri(rng, 2, 8);
    correct = "" + v2;
    e1 = "" + v1;
    e2 = "" + v3;
    e3 = "" + (v2 + 1);
    stmt = "Une serie : la valeur " + v1 + " apparait " + c1 + " fois, la valeur " + v2 + " apparait " + c2 + " fois, la valeur " + v3 + " apparait " + c3 + " fois. La mediane est :";
    corr = "Effectif total " + tot + " : la mediane est la " + rank + "e valeur. La serie triee commence par " + c1 + (c1 > 1 ? " valeurs de " : " valeur de ") + v1 + ", puis par des " + v2 + " : la " + rank + "e valeur est $" + v2 + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Mediane", mental: false,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 22. Etendue (2nde) ===
T.push(function (rng) {
  var vals = [], n = 7, i;
  for (i = 0; i < n; i++) vals.push(ri(rng, 2, 50));
  vals.sort(function (x, y) { return x - y; });
  var et = vals[n - 1] - vals[0];
  var correct = "" + et;
  var e1 = "" + (vals[n - 1] + vals[0]);
  var e2 = "" + vals[n - 1];
  var e3 = "" + (et + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Etendue", mental: true,
    statement: "Etendue de la serie : " + vals.join(" ; "),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Etendue = Max - Min = " + vals[n - 1] + " - " + vals[0] + " = " + et + "."
  };
});

// === 23. Probabilite simple (2nde) ===
T.push(function (rng) {
  var tot = ri(rng, 8, 48);
  var fav = ri(rng, 2, Math.min(12, tot - 2));
  var correct = fracStr(fav, tot);
  var e1 = fracStr(tot - fav, tot);
  var e2 = fracStr(fav + 1, tot);
  var e3 = fracStr(fav, tot + 1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Probabilite simple", mental: true,
    statement: "Urne : " + fav + " boules gagnantes sur " + tot + ". $p(\\text{gain})=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$p=\\dfrac{" + fav + "}{" + tot + "}" + (gcd(fav, tot) > 1 ? "=\\dfrac{" + (fav / gcd(fav, tot)) + "}{" + (tot / gcd(fav, tot)) + "}" : "") + "$."
  };
});

// === 24. Evenement contraire (2nde/1ere) ===
T.push(function (rng) {
  var p = pick(rng, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95]);
  var pc = decT(p, 2);
  var comp = decT(1 - p, 2);
  var correct = comp;
  var e1 = decT(-p, 2);
  var e2 = decT(1 + p, 2);
  var e3 = decT(1 - p + 0.1, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Evenement contraire", mental: true,
    statement: "Si $p(A)=" + pc + "$, alors $p(\\overline{A})=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$p(\\overline{A})=1-p(A)=1-" + pc + "=" + comp + "$."
  };
});

// === 25. CM global evolutions successives (2nde/1ere) ===
T.push(function (rng) {
  var t1 = pick(rng, [5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
  var t2 = pick(rng, [5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
  var cm1 = 1 + t1 / 100, cm2 = 1 + t2 / 100, cmG = cm1 * cm2;
  var correct = decT(cmG, 4);
  var e1 = decT(1 + (t1 + t2) / 100, 4);
  var e2 = decT((cm1 + cm2) / 2, 4);
  var e3 = decT(1 + (t1 * t2) / 10000, 4);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = "1ere";
  return {
    niveau: niv, theme: "Taux global d evolution", subtype: "CM global (evolutions successives)", mental: false,
    statement: "Le coefficient multiplicateur (CM) global apres une hausse de " + t1 + " % puis une hausse de " + t2 + " % est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$CM = " + decT(cm1, 2) + "\\times " + decT(cm2, 2) + " = " + decT(cmG, 4) + "$. Les taux ne s additionnent pas."
  };
});

// === 26. Evolution reciproque (1ere) ===
T.push(function (rng) {
  var pool = [[25, true], [20, false], [50, false], [100, true], [60, true], [60, false], [75, false], [80, false]];
  var pa = pick(rng, pool);
  var t = pa[0], up = pa[1];
  var cm = up ? 1 + t / 100 : 1 - t / 100;
  var cmRec = 1 / cm;
  var correct = decT(cmRec, 4);
  var e1 = decT(up ? 1 - t / 100 : 1 + t / 100, 4);
  var e2 = decT(cm, 4);
  var e3 = decT(1 + 1 / cm, 4);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Evolution reciproque", subtype: "Evolution reciproque", mental: false,
    statement: (up ? "Hausse" : "Baisse") + " de " + t + " % ; coefficient multiplicateur reciproque (revient au depart) :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM reciproque $=\\dfrac{1}{" + decT(cm, 2) + "}=" + decT(cmRec, 4) + "$."
  };
});

// === 27. Union incompatibles (1ere) ===
T.push(function (rng) {
  var pa = pick(rng, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45]);
  var pb = pick(rng, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35]);
  var pu = Math.round((pa + pb) * 100) / 100;
  if (pu > 1) return null;
  var correct = decT(pu, 2);
  var e1 = decT(pa * pb, 4);
  var e2 = decT(1 - pa * pb, 4);
  var e3 = decT(pa, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Union (incompatibles)", mental: true,
    statement: "$A,B$ incompatibles, $p(A)=" + decT(pa, 2) + "$, $p(B)=" + decT(pb, 2) + "$. $p(A\\cup B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Incompatibles : $p(A\\cup B)=p(A)+p(B)=" + decT(pa, 2) + "+" + decT(pb, 2) + "=" + decT(pu, 2) + "$."
  };
});

// === 28. Intersection independance (1ere) ===
T.push(function (rng) {
  var pa = pick(rng, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 0.9]);
  var pb = pick(rng, [0.05, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]);
  var pi = pa * pb;
  var correct = decT(pi, 4);
  var e1 = decT(pa + pb, 2);
  var e2 = decT(1 - pi, 4);
  var e3 = decT(pa, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Intersection (independance)", mental: false,
    statement: "$A,B$ independants, $p(A)=" + decT(pa, 2) + "$, $p(B)=" + decT(pb, 2) + "$. $p(A\\cap B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Independants : $p(A\\cap B)=p(A)\\times p(B)=" + decT(pa, 2) + "\\times " + decT(pb, 2) + "=" + decT(pi, 2) + "$."
  };
});

// === 29. Probabilite conditionnelle (1ere) ===
T.push(function (rng) {
  var pa = pick(rng, [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]);
  var pbSa = pick(rng, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8]);
  var pinter = Math.round(pa * pbSa * 100) / 100;
  var correct = decT(pinter, 2);
  var e1 = decT(pa + pbSa, 2);
  var e2 = decT(pbSa, 2);
  var e3 = decT(pa, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Probabilite conditionnelle", mental: false,
    statement: "$p(A)=" + decT(pa, 2) + "$ et $p_A(B)=" + decT(pbSa, 2) + "$. $p(A\\cap B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$p(A\\cap B)=p(A)\\times p_A(B)=" + decT(pa, 2) + "\\times " + decT(pbSa, 2) + "=" + decT(pinter, 2) + "$."
  };
});


// ---------- Helpers supplementaires (decimaux francais) ----------
function dec(x, n) { return x.toFixed(n).replace(".", ","); }
function decT(x, n) {
  var s = x.toFixed(n).replace(".", ",");
  while (s.indexOf(",") >= 0 && s.charAt(s.length - 1) === "0") s = s.substring(0, s.length - 1);
  if (s.charAt(s.length - 1) === ",") s = s.substring(0, s.length - 1);
  return s;
}
// fmtNb : espace insecable (\u00A0) tous les 3 chiffres dans les nombres de 5 chiffres et plus.
// Partie entiere groupee depuis la virgule vers la gauche, partie decimale depuis la virgule
// vers la droite (convention : tranches de 3 a partir du separateur decimal).
// Les suites de chiffres precedees de "#" (couleurs hexadecimales des SVG) restent intactes.
function fmtNb(s) {
  s = "" + s;
  var re = /\d{5,}/g, m, out = "", last = 0;
  while ((m = re.exec(s)) !== null) {
    if (m.index > 0 && s.charAt(m.index - 1) === "#") continue;
    var g = m[0], r = "";
    if (m.index > 0 && s.charAt(m.index - 1) === ",") {
      while (g.length > 3) { r += g.substring(0, 3) + "\u00A0"; g = g.substring(3); }
      r += g;
    } else {
      while (g.length > 3) { r = "\u00A0" + g.substring(g.length - 3) + r; g = g.substring(0, g.length - 3); }
      r = g + r;
    }
    out += s.substring(last, m.index) + r;
    last = m.index + m[0].length;
  }
  return out + s.substring(last);
}

// ============================================================
// TEMPLATES ISSUS DES CAHIERS D AUTOMATISMES (MATHALEA 2nde/1re)
// ============================================================

// === 45. Inverse d une fraction (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), b = ri(rng, 2, 12);
  while (b === a || gcd(a, b) !== 1) b = ri(rng, 2, 12);
  var correct = "$\\dfrac{" + b + "}{" + a + "}$";
  var e1 = "$\\dfrac{" + a + "}{" + b + "}$";
  var e2 = "$-\\dfrac{" + b + "}{" + a + "}$";
  var e3 = "$\\dfrac{" + (a + b) + "}{" + (a * b) + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "2nde", theme: "Fractions", subtype: "Inverse d une fraction", mental: true,
    statement: "L inverse de $\\dfrac{" + a + "}{" + b + "}$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On echange numerateur et denominateur : l inverse de $\\dfrac{" + a + "}{" + b + "}$ est $\\dfrac{" + b + "}{" + a + "}$."
  };
});

// === 46. Simplifier une fraction (2nde) ===
T.push(function (rng) {
  var p = ri(rng, 2, 12), q = ri(rng, 2, 12);
  while (q === p || gcd(p, q) !== 1) q = ri(rng, 2, 12);
  var g = pick(rng, [2, 3, 4, 5, 6, 7, 8, 9]);
  var n = p * g, d = q * g;
  if (n > 120 || d > 120) return null;
  var correct = "$\\dfrac{" + p + "}{" + q + "}$";
  var e1 = "$\\dfrac{" + (p + 1) + "}{" + q + "}$";
  var e2 = "$\\dfrac{" + p + "}{" + (q + 1) + "}$";
  var e3 = "$\\dfrac{" + n + "}{" + q + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "2nde", theme: "Fractions", subtype: "Simplifier une fraction", mental: true,
    statement: "Simplifier au maximum : $\\dfrac{" + n + "}{" + d + "}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + n + "}{" + d + "}=\\dfrac{" + p + "\\times " + g + "}{" + q + "\\times " + g + "}=\\dfrac{" + p + "}{" + q + "}$."
  };
});

// === 47. Quotient de fractions (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 1, 7), b = ri(rng, 2, 9), c = ri(rng, 1, 7), d = ri(rng, 2, 9);
  while (b === a || gcd(a, b) !== 1) b = ri(rng, 2, 9);
  while (d === b || d === c || gcd(c, d) !== 1) d = ri(rng, 2, 9);
  if (a * d === b * c) return null;
  var correct = "$" + fracStr(a * d, b * c) + "$";
  var e1 = "$" + fracStr(a * c, b * d) + "$";
  var e2 = "$" + fracStr(b * c, a * d) + "$";
  var e3 = "$" + fracStr(d, c) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "2nde", theme: "Fractions", subtype: "Quotient de fractions", mental: true,
    statement: "$\\dfrac{" + a + "}{" + b + "}\\div\\dfrac{" + c + "}{" + d + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Diviser par une fraction : multiplier par son inverse. $\\dfrac{" + a + "}{" + b + "}\\times\\dfrac{" + d + "}{" + c + "}=" + fracStr(a * d, b * c) + "$."
  };
});

// === 48. Fraction d une quantite (2nde/1ere) ===
T.push(function (rng) {
  var b = pick(rng, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15]);
  var k = ri(rng, 2, 20), a = ri(rng, 2, b - 1);
  while (gcd(a, b) !== 1) a = ri(rng, 2, b - 1);
  var N = b * k, val = a * k;
  var correct = "" + val;
  var e1 = "" + (val + b);
  var e2 = "" + (val - b);
  var e3 = "" + k;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Fraction d une quantite", mental: true,
    statement: "Calculer les $\\dfrac{" + a + "}{" + b + "}$ de " + N + ".",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + a + "}{" + b + "}\\times " + N + "=\\dfrac{" + a + "}{" + b + "}\\times " + b + "\\times " + k + "=" + a + "\\times " + k + "=" + val + "$."
  };
});

// === 49. Comparer des fractions (2nde/1ere) ===
T.push(function (rng) {
  var variant = ri(rng, 0, 2);
  var s1, s2, correct, corr;
  if (variant === 0) {
    var a = ri(rng, 2, 15), b = ri(rng, 2, 15);
    while (b === a || gcd(a, b) !== 1) b = ri(rng, 2, 15);
    s1 = "$\\dfrac{" + a + "}{" + b + "}$";
    s2 = "$1$";
    correct = a > b ? s1 : s2;
    corr = (a > b ? "$" + a + ">" + b + "$ donc la fraction est plus grande que 1." : "$" + a + "<" + b + "$ donc la fraction est plus petite que 1.");
  } else if (variant === 1) {
    var n0 = ri(rng, 2, 12), d1 = ri(rng, 2, 12), d2 = ri(rng, 2, 12);
    while (gcd(n0, d1) !== 1) n0 = ri(rng, 2, 12);
    while (d2 === d1 || gcd(n0, d2) !== 1) d2 = ri(rng, 2, 12);
    s1 = "$\\dfrac{" + n0 + "}{" + d1 + "}$";
    s2 = "$\\dfrac{" + n0 + "}{" + d2 + "}$";
    correct = d1 < d2 ? s1 : s2;
    corr = "Meme numerateur : la plus grande est celle du plus petit denominateur.";
  } else {
    var dd = ri(rng, 3, 15), n1 = ri(rng, 1, dd - 1), n2 = ri(rng, 1, dd - 1);
    while (gcd(n1, dd) !== 1) n1 = ri(rng, 1, dd - 1);
    while (n2 === n1 || gcd(n2, dd) !== 1) n2 = ri(rng, 1, dd - 1);
    s1 = "$\\dfrac{" + n1 + "}{" + dd + "}$";
    s2 = "$\\dfrac{" + n2 + "}{" + dd + "}$";
    correct = n1 > n2 ? s1 : s2;
    corr = "Meme denominateur : on compare les numerateurs.";
  }
  var e1 = correct === s1 ? s2 : s1;
  var ch = buildChoices(rng, correct, e1, "Ils sont egaux", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Comparer deux nombres", subtype: "Comparer des fractions", mental: true,
    statement: "Quel est le plus grand nombre ?",
    stmtOpen: "Quel est le plus grand des deux nombres " + s1 + " et " + s2 + " ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 50. Comparaison sans calcul (2nde/1ere) ===
T.push(function (rng) {
  var variant = ri(rng, 0, 1);
  var s1, s2, correct, corr;
  if (variant === 0) {
    var a = ri(rng, 3, 15), b = ri(rng, 2, a - 1);
    s1 = "$(-" + a + ")^2$";
    s2 = "$(-" + b + ")^2$";
    correct = s1;
    corr = "Deux negatifs : le plus eloigne de zero a le carre le plus grand. $" + a + ">" + b + "$ donc $(-" + a + ")^2>(-" + b + ")^2$.";
  } else {
    var c = ri(rng, 2, 15), d = ri(rng, c + 1, 20);
    s1 = "$\\dfrac{1}{" + c + "}$";
    s2 = "$\\dfrac{1}{" + d + "}$";
    correct = s1;
    corr = "La fonction inverse est decroissante sur les positifs : $" + c + "<" + d + "$ donc $\\dfrac{1}{" + c + "}>\\dfrac{1}{" + d + "}$.";
  }
  var ch = buildChoices(rng, correct, correct === s1 ? s2 : s1, "Ils sont egaux", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Comparer deux nombres", subtype: "Comparaison sans calcul", mental: true,
    statement: "Sans les calculer, quel est le plus grand ?",
    stmtOpen: "Sans les calculer, quel est le plus grand des deux nombres " + s1 + " et " + s2 + " ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 52. Ordre de grandeur d un produit (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 11, 98), b = ri(rng, 2, 12);
  var A = Math.round(a / 10) * 10;
  var correct = "" + (A * b);
  var e1 = "" + (A * b * 10);
  var e2 = "" + Math.round(A * b / 10);
  var e3 = "" + (A * b + b);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Ordre de grandeur", subtype: "Ordre de grandeur d un produit", mental: true,
    statement: "Un ordre de grandeur de $" + a + "\\times " + b + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On arrondit : $" + a + "\\approx " + A + "$, donc l ordre de grandeur est $" + A + "\\times " + b + "=" + (A * b) + "$."
  };
});

// === 53. Unite plausible (2nde/1ere) ===
T.push(function (rng) {
  var items = [
    ["La masse d une pomme est d environ :", "200 g", "2 kg", "20 g", "2 t"],
    ["La hauteur d une table est d environ :", "80 cm", "8 cm", "8 m", "80 m"],
    ["La longueur d un terrain de football est d environ :", "100 m", "1 km", "10 m", "10 km"],
    ["Le volume d une bouteille d eau est d environ :", "1 L", "10 L", "100 L", "10 mL"],
    ["La duree d un film est d environ :", "2 h", "20 min", "2 jours", "20 s"],
    ["La masse d une voiture est d environ :", "1,3 t", "130 kg", "13 t", "13 kg"],
    ["La longueur d une feuille de papier A4 est d environ :", "30 cm", "3 cm", "3 m", "30 mm"],
    ["La masse d une lettre est d environ :", "50 g", "5 g", "500 g", "5 kg"],
    ["La hauteur d une porte est d environ :", "2 m", "20 cm", "12 m", "20 m"],
    ["La masse d un smartphone est d environ :", "150 g", "15 g", "1,5 kg", "15 kg"],
    ["La longueur d une voiture est d environ :", "4 m", "40 cm", "40 m", "4 km"],
    ["La duree d une chanson pop est d environ :", "3 min", "30 s", "3 h", "30 min"]
  ];
  var it = pick(rng, items);
  var ch = buildChoices(rng, it[1], it[2], it[3], it[4]);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Ordre de grandeur", subtype: "Unite adaptee", mental: true,
    statement: it[0],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Par retour sur des exemples de la vie courante, la reponse plausible est " + it[1] + "."
  };
});

// === 54. Estimer un pourcentage (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [305, 497, 512, 610, 798, 1003, 1996, 2004, 2998, 3021, 5002, 6989, 7993, 9999, 51200, 99998]);
  var p = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]);
  var len = ("" + N).length;
  var M = Math.round(N / Math.pow(10, len - 1)) * Math.pow(10, len - 1);
  var correct = "" + Math.round(p * M / 100);
  var e1 = "" + Math.round(p * M / 1000);
  var e2 = "" + (Math.round(p * M / 100) * 10);
  var e3 = "" + (Math.round(p * M / 100) * 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Ordre de grandeur", subtype: "Estimer un pourcentage", mental: true,
    statement: "Un ordre de grandeur de " + p + " % de " + N + " est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "" + N + " est proche de " + M + ". " + p + " % de " + M + " donnent environ " + correct + "."
  };
});

// === 55. Puissance de puissance (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 7), m = ri(rng, 2, 5), n = ri(rng, 2, 4);
  var correct = "$" + a + "^{" + (m * n) + "}$";
  var e1 = "$" + a + "^{" + (m + n) + "}$";
  var e2 = "$" + a + "^{" + m + "}$";
  var e3 = "$" + a + "^{" + Math.pow(m, n) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Puissance de puissance", mental: true,
    statement: "$(" + a + "^{" + m + "})^{" + n + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$(a^{" + m + "})^{" + n + "}=a^{" + m + "\\times" + n + "}=a^{" + (m * n) + "}$ : on <b>multiplie</b> les exposants."
  };
});

// === 56. Meme exposant (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), b = ri(rng, 2, 12), n = ri(rng, 2, 5);
  while (b === a) b = ri(rng, 2, 12);
  var correct = "$" + (a * b) + "^{" + n + "}$";
  var e1 = "$" + (a + b) + "^{" + n + "}$";
  var e2 = "$" + (a * b) + "^{" + (2 * n) + "}$";
  var e3 = "$" + (a * b) + "^{" + (n + 1) + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Produit meme exposant", mental: true,
    statement: "$" + a + "^{" + n + "}\\times " + b + "^{" + n + "}=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$a^{" + n + "}\\times b^{" + n + "}=(a\\times b)^{" + n + "}$ : on regroupe les bases."
  };
});

// === 57. Evaluer une puissance (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 3);
  var a = ri(rng, 2, 6), n = ri(rng, 2, 4);
  var statement, correct, e1, e2, e3, corr;
  if (v === 0) {
    var val = Math.pow(a, n) * (n % 2 === 0 ? 1 : -1);
    statement = "$(-" + a + ")^{" + n + "}=$";
    correct = "" + val;
    e1 = "" + (-val);
    e2 = "" + (Math.pow(a, n + 1) * ((n + 1) % 2 === 0 ? 1 : -1));
    e3 = "" + (a * n);
    corr = "$(-" + a + ")^{" + n + "}=" + (n % 2 === 0 ? a + "^{" + n + "}" : "-(" + a + "^{" + n + "})") + "=" + val + "$ (un nombre negatif puissance " + (n % 2 === 0 ? "paire est positif" : "impaire est negatif") + ").";
  } else if (v === 1) {
    statement = "$-" + a + "^{" + n + "}=$";
    correct = "" + (-Math.pow(a, n));
    e1 = "" + Math.pow(a, n);
    e2 = "" + (-Math.pow(a, n + 1));
    e3 = "" + (-a * n);
    corr = "SANS parentheses, la puissance est prioritaire : $-" + a + "^{" + n + "}=-(" + Math.pow(a, n) + ")=" + (-Math.pow(a, n)) + "$.";
  } else if (v === 2) {
    statement = "$" + a + "^{-" + n + "}=$";
    correct = "$\\dfrac{1}{" + Math.pow(a, n) + "}$";
    e1 = "$-\\dfrac{1}{" + Math.pow(a, n) + "}$";
    e2 = "" + Math.pow(a, n);
    e3 = "$\\dfrac{" + n + "}{" + a + "}$";
    corr = "$" + a + "^{-" + n + "}=\\dfrac{1}{" + a + "^{" + n + "}}=\\dfrac{1}{" + Math.pow(a, n) + "}$.";
  } else {
    statement = "$" + a + "^{0}=$";
    correct = "1";
    e1 = "0";
    e2 = "" + a;
    e3 = "" + (a - 1);
    corr = "Tout nombre non nul puissance 0 vaut 1.";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Evaluer une puissance", mental: true,
    statement: statement,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 58. Regrouper en une seule puissance (2nde/1ere) ===
T.push(function (rng) {
  var b = pick(rng, [2, 3, 5, 7]);
  var m = ri(rng, 2, 9), p = ri(rng, 2, 9);
  while (m === 2 && p === 2) p = ri(rng, 3, 9);
  var q = ri(rng, 1, m + p - 1);
  var correct = "" + (m + p - q);
  var e1 = "" + (m + p + q);
  var e2 = "" + (m * p - q);
  var e3 = "" + (m - p + q);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Regrouper les exposants", mental: true,
    statement: "$" + b + "^{" + m + "}\\times " + b + "^{" + p + "}\\div " + b + "^{" + q + "}$ s ecrit $" + b + "^{k}$ avec $k=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$k=" + m + "+" + p + "-" + q + "=" + (m + p - q) + "$ (on additionne les exposants, on soustrait celui du quotient)."
  };
});

// === 59. Encadrer par puissances de 10 (2nde/1ere) ===
T.push(function (rng) {
  var c = pick(rng, [1.1, 1.4, 1.8, 2.2, 2.6, 2.9, 3.3, 3.5, 4.4, 4.8, 5.2, 5.7, 6.3, 6.6, 7.4, 7.7, 8.1, 8.8, 9.1, 9.6]);
  var k = ri(rng, -6, 6);
  var x = c * Math.pow(10, k);
  var digits = k >= 0 ? (k === 0 ? 1 : 0) : (-k + 1);
  var xs = dec(x, digits);
  var correct = "$10^{" + k + "}$ et $10^{" + (k + 1) + "}$";
  var e1 = "$10^{" + (k - 1) + "}$ et $10^{" + k + "}$";
  var e2 = "$10^{" + (k + 1) + "}$ et $10^{" + (k + 2) + "}$";
  var e3 = "$10^{" + k + "}$ et $10^{" + (k + 2) + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Encadrer par puissances de 10", mental: true,
    statement: "Entre quelles puissances de 10 consecutives se trouve $" + fmtNb(xs) + "$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + fmtNb(xs) + "=" + decT(c, 1) + "\\times10^{" + k + "}$ avec $1\\le" + decT(c, 1) + "<10$, donc $10^{" + k + "}<" + fmtNb(xs) + "<10^{" + (k + 1) + "}$."
  };
});

// === 60. Notation scientifique (2nde/1ere) ===
T.push(function (rng) {
  var c = pick(rng, [1.1, 1.4, 1.8, 2.2, 2.6, 2.9, 3.3, 3.5, 4.4, 4.8, 5.2, 5.7, 6.3, 6.6, 7.4, 7.7, 8.1, 8.8, 9.1, 9.6]);
  var k = ri(rng, -6, 7);
  var x = c * Math.pow(10, k);
  var digits = k >= 0 ? (k === 0 ? 1 : 0) : (-k + 1);
  var xs = dec(x, digits);
  if (k === 0) return null;
  var correct = "$" + dec(c, 1) + "\\times 10^{" + k + "}$";
  var e1 = "$" + dec(c, 1) + "\\times 10^{" + (k + 1) + "}$";
  var e2 = "$" + dec(c * 10, 0) + "\\times 10^{" + (k - 1) + "}$";
  var e3 = "$" + dec(c, 1) + "\\times 10^{" + (-k) + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Notation scientifique", mental: true,
    statement: "La notation scientifique de $" + fmtNb(xs) + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On garde un chiffre non nul avant la virgule : $" + fmtNb(xs) + "=" + dec(c, 1) + "\\times 10^{" + k + "}$."
  };
});

// === 61. Scientifique vers decimal (2nde/1ere) ===
T.push(function (rng) {
  var c = pick(rng, [1.1, 1.4, 1.8, 2.2, 2.6, 2.9, 3.3, 3.5, 4.4, 4.8, 5.2, 5.7, 6.3, 6.6, 7.4, 7.7, 8.1, 8.8, 9.1, 9.6]);
  var k = ri(rng, 1, 6) * pick(rng, [1, -1]);
  var x = c * Math.pow(10, k);
  var digits = k > 0 ? 0 : (-k + 1);
  var correct = dec(x, digits);
  var e1 = dec(c * Math.pow(10, k + 1), Math.max(0, digits - 1));
  var e2 = decT(c * Math.pow(10, k - 1), digits + 1);
  var e3 = decT(c + Math.pow(10, k), digits + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Scientifique vers decimal", mental: true,
    statement: "$" + dec(c, 1) + "\\times 10^{" + k + "}=$ (ecriture decimale)",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On deplace la virgule de " + Math.abs(k) + " rang" + (Math.abs(k) > 1 ? "s" : "") + " vers " + (k > 0 ? "la droite" : "la gauche") + " : $" + dec(c, 1) + "\\times 10^{" + k + "}=" + correct + "$."
  };
});

// === 62. Decimal vers fraction irreductible (2nde/1ere) ===
T.push(function (rng) {
  var q = pick(rng, [10, 100]);
  var p = ri(rng, 1, q - 1);
  while (q === 100 && p % 10 === 0) p = ri(rng, 1, q - 1);
  var x = p / q;
  var xs = decT(x, 2);
  var sp = simplify(p, q);
  var val = p / q;
  var pool = shuf(rng, [[p + 1, q], [p, q + 1], [p + 1, q + 1], [sp[0] + 1, sp[1]], [sp[0], sp[1] + 1], [sp[0] + 1, sp[1] + 1], [p - 1, q], [p, q - 1]]);
  var seen = {}, picked = [];
  seen["" + val] = 1;
  for (var i = 0; i < pool.length && picked.length < 3; i++) {
    var nn = pool[i][0], dd = pool[i][1];
    if (nn < 1 || dd < 2) continue;
    var nv = nn / dd;
    if (!seen["" + nv]) { seen["" + nv] = 1; picked.push("$\\dfrac{" + nn + "}{" + dd + "}$"); }
  }
  if (picked.length < 3) return null;
  var correct = "$\\dfrac{" + sp[0] + "}{" + sp[1] + "}$";
  var ch = buildChoices(rng, correct, picked[0], picked[1], picked[2]);
  var niv = pickNiv(rng);
  var g0 = gcd(p, q);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Decimal vers fraction", mental: true,
    statement: "Ecrire $" + xs + "$ sous forme de fraction irreductible :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + xs + "=\\dfrac{" + p + "}{" + q + "}$" + (g0 > 1 ? ", puis on simplifie par " + g0 + " : $\\dfrac{" + sp[0] + "}{" + sp[1] + "}$." : " (deja irreductible).")
  };
});

// === 63. Pourcentages et ecritures (2nde/1ere) ===
T.push(function (rng) {
  var items = [
    ["0,018", "1,8 %", "18 %", "0,18 %", "0,018 %"],
    ["0,66", "66 %", "6,6 %", "660 %", "0,66 %"],
    ["\\dfrac{6}{5}", "120 %", "1,2 %", "12 %", "60 %"],
    ["\\dfrac{3}{4}", "75 %", "34 %", "7,5 %", "43 %"],
    ["0,007", "0,7 %", "7 %", "0,07 %", "0,007 %"],
    ["1,2", "120 %", "1,2 %", "12 %", "0,12 %"],
    ["\\dfrac{7}{20}", "35 %", "7 %", "72 %", "20 %"],
    ["0,45", "45 %", "4,5 %", "450 %", "0,45 %"],
    ["0,3", "30 %", "3 %", "300 %", "0,3 %"],
    ["\\dfrac{3}{5}", "60 %", "35 %", "6 %", "53 %"],
    ["0,09", "9 %", "0,9 %", "90 %", "0,09 %"],
    ["2,5", "250 %", "25 %", "2,5 %", "0,25 %"],
    ["\\dfrac{1}{4}", "25 %", "14 %", "2,5 %", "41 %"]
  ];
  var it = pick(rng, items);
  var ch = buildChoices(rng, it[1], it[2], it[3], it[4]);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Pourcentage et ecritures", mental: true,
    statement: "Ecrire $" + it[0] + "$ sous forme de pourcentage :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Multiplier par 100 : $" + it[0] + "=" + it[1].replace(" %", "\\%") + "$."
  };
});

// === 64. Conversions longueurs et masses (2nde/1ere) ===
T.push(function (rng) {
  var pairs = [
    ["mm", "m", -3], ["cm", "m", -2], ["dm", "m", -1], ["dam", "m", 1], ["hm", "m", 2], ["km", "m", 3],
    ["mg", "g", -3], ["cg", "g", -2], ["dg", "g", -1], ["hg", "g", 2], ["kg", "g", 3], ["t", "kg", 3]
  ];
  var pa = pick(rng, pairs);
  var u1 = pa[0], u2 = pa[1], p = pa[2];
  var n = ri(rng, 105, 9987);
  var correct = fmtNb(decT(n * Math.pow(10, p), p >= 0 ? 0 : -p)) + " " + u2;
  var e1 = fmtNb(decT(n * Math.pow(10, p + 1), (p + 1) >= 0 ? 0 : -(p + 1))) + " " + u2;
  var e2 = fmtNb(decT(n * Math.pow(10, p - 1), (p - 1) >= 0 ? 0 : -(p - 1))) + " " + u2;
  var e3 = fmtNb(decT(n * Math.pow(10, p - 2), (p - 2) >= 0 ? 0 : -(p - 2))) + " " + u2;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Longueurs et masses", mental: true,
    statement: "Convertir : " + n + " " + u1 + " = ? (en " + u2 + ")",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "De " + u1 + " vers " + u2 + ", on " + (p > 0 ? "multiplie" : "divise") + " par " + Math.pow(10, Math.abs(p)) + " : " + n + " " + u1 + " = " + correct + "."
  };
});

// === 65. Conversions d aires (2nde/1ere) ===
T.push(function (rng) {
  var pairs = [
    ["cm$^2$", "m$^2$", -4], ["dm$^2$", "m$^2$", -2], ["cm$^2$", "dm$^2$", -2],
    ["m$^2$", "cm$^2$", 4], ["m$^2$", "dm$^2$", 2], ["a", "m$^2$", 2], ["ha", "m$^2$", 4], ["a", "ha", -2]
  ];
  var pa = pick(rng, pairs);
  var u1 = pa[0], u2 = pa[1], p = pa[2];
  var n = ri(rng, 11, 987);
  var correct = fmtNb(dec(n * Math.pow(10, p), p >= 0 ? 0 : -p)) + " " + u2;
  var e1 = fmtNb(dec(n * Math.pow(10, p + 2), (p + 2) >= 0 ? 0 : -(p + 2))) + " " + u2;
  var e2 = fmtNb(dec(n * Math.pow(10, p - 2), (p - 2) >= 0 ? 0 : -(p - 2))) + " " + u2;
  var e3 = fmtNb(dec(n * Math.pow(10, p + 1), (p + 1) >= 0 ? 0 : -(p + 1))) + " " + u2;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Aires", mental: true,
    statement: "Convertir : " + n + " " + u1 + " = ? (en " + u2 + ")",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour les aires, chaque echelle vaut 100 ($10^{2}$) : " + n + " " + u1 + " = " + correct + "."
  };
});

// === 66. Conversions volumes et contenances (2nde/1ere) ===
T.push(function (rng) {
  var pairs = [
    ["m$^3$", "L", 3], ["L", "m$^3$", -3], ["cL", "L", -2], ["mL", "cL", -1], ["L", "cL", 2],
    ["hL", "L", 2], ["dm$^3$", "cm$^3$", 3], ["cm$^3$", "dm$^3$", -3], ["mL", "L", -3]
  ];
  var pa = pick(rng, pairs);
  var u1 = pa[0], u2 = pa[1], p = pa[2];
  var n = ri(rng, 105, 9987);
  var correct = fmtNb(decT(n * Math.pow(10, p), p >= 0 ? 0 : -p)) + " " + u2;
  var e1 = fmtNb(decT(n * Math.pow(10, p + 1), (p + 1) >= 0 ? 0 : -(p + 1))) + " " + u2;
  var e2 = fmtNb(decT(n * Math.pow(10, p - 1), (p - 1) >= 0 ? 0 : -(p - 1))) + " " + u2;
  var e3 = fmtNb(decT(n * Math.pow(10, p - 2), (p - 2) >= 0 ? 0 : -(p - 2))) + " " + u2;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Volumes et contenances", mental: true,
    statement: "Convertir : " + n + " " + u1 + " = ? (en " + u2 + " ; rappel : 1 L = 1 dm$^3$)",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "De " + u1 + " vers " + u2 + ", on " + (p > 0 ? "multiplie" : "divise") + " par " + Math.pow(10, Math.abs(p)) + " (et 1 L = 1 dm$^3$) : " + n + " " + u1 + " = " + correct + "."
  };
});

// === 67. Conversions de durees (2nde/1ere) ===
T.push(function (rng) {
  var variant = ri(rng, 0, 1);
  var k = ri(rng, 1, 9);
  var f = pick(rng, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95]);
  var M = Math.round(f * 60);
  if (variant === 0) {
    var correct = k + " h " + M + " min";
    var e1 = k + " h " + Math.round(f * 100) + " min";
    var e2 = k + " h " + (60 - M) + " min";
    var e3 = (k > 1 ? k - 1 : k + 1) + " h " + M + " min";
    var ch = buildChoices(rng, correct, e1, e2, e3);
    var niv0 = pickNiv(rng);
    return {
      niveau: niv0, theme: "Conversions d unites", subtype: "Durees", mental: true,
      statement: "Convertir : " + decT(k + f, 2) + " h = ? (en h et min)",
      options: ch.options, correctIndex: ch.correctIndex,
      correction: "La partie decimale " + decT(f, 2) + " represente " + decT(f, 2) + "\\times 60 = " + M + " min. Donc " + decT(k + f, 2) + " h = " + correct + "."
    };
  }
  var m = 60 * k + M;
  var correct2 = k + " h " + M + " min";
  var d1 = k + " h " + Math.round(f * 100) + " min";
  var d2 = k + " h " + (60 - M) + " min";
  var d3 = (k > 1 ? k - 1 : k + 1) + " h " + M + " min";
  if (hasDup(correct2, d1, d2, d3)) return null;
  var ch2 = buildChoices(rng, correct2, d1, d2, d3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Durees", mental: true,
    statement: "Convertir : " + m + " min = ? (en h et min)",
    options: ch2.options, correctIndex: ch2.correctIndex,
    correction: "Division euclidienne : $" + m + " = " + k + "\\times 60 + " + M + "$, donc " + m + " min = " + correct2 + "."
  };
});

// === 68. Conversions de vitesses (2nde/1ere) ===
T.push(function (rng) {
  var variant = ri(rng, 0, 1);
  if (variant === 0) {
    var v = pick(rng, [18, 36, 54, 72, 90, 108, 126, 144, 162, 180]);
    var ms = Math.round(v / 3.6);
    var correct = "" + ms + " m/s";
    var e1 = decT(v / 36, 2) + " m/s";
    var e2 = "" + (ms * 10) + " m/s";
    var e3 = "" + v + " m/s";
    var ch = buildChoices(rng, correct, e1, e2, e3);
    var niv0 = pickNiv(rng);
    return {
      niveau: niv0, theme: "Conversions d unites", subtype: "Vitesses", mental: true,
      statement: "Convertir : " + v + " km/h = ? (en m/s)",
      options: ch.options, correctIndex: ch.correctIndex,
      correction: "" + v + " km = " + (v * 1000) + " m et 1 h = 3600 s. $" + v + "\\times\\dfrac{1000}{3600}=" + ms + "$ m/s."
    };
  }
  var w = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
  var kmh = decT(w * 3.6, 1);
  var correct2 = kmh + " km/h";
  var e1b = decT(w * 3.6 / 10, 2) + " km/h";
  var e2b = "" + (w * 36) + " km/h";
  var e3b = "" + w + " km/h";
  var ch2 = buildChoices(rng, correct2, e1b, e2b, e3b);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Vitesses", mental: true,
    statement: "Convertir : " + w + " m/s = ? (en km/h)",
    options: ch2.options, correctIndex: ch2.correctIndex,
    correction: "" + w + " m/s $= " + w + "\\times 3,6$ km/h $= " + kmh + "$ km/h."
  };
});
// === 69. Quatrieme proportionnelle (2nde/1ere) ===
T.push(function (rng) {
  var ctx = pick(rng, [
    ["kg de pommes", "coutent", "EUR", "un", "kg de pommes", "coute"],
    ["places de cinema", "coutent", "EUR", "une", "place de cinema", "coute"],
    ["litres d essence", "coutent", "EUR", "un", "litre d essence", "coute"],
    ["tours de manege", "durent", "min", "un", "tour de manege", "dure"]
  ]);
  var a = ri(rng, 2, 12), u = ri(rng, 2, 12), c = ri(rng, 2, 15);
  while (c === a) c = ri(rng, 2, 15);
  var b = a * u, val = c * u;
  var correct = "" + val;
  var e1 = "" + (val + u);
  var e2 = "" + (val - u);
  var e3 = "" + (c * (u + 1));
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Quatrieme proportionnelle", mental: true,
    statement: "Si " + a + " " + ctx[0] + " " + ctx[1] + " " + b + " " + ctx[2] + ", combien " + ctx[1] + " " + c + " " + ctx[0] + " ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Passage a l unite : " + ctx[3] + " " + ctx[4] + " " + ctx[5] + " " + u + " " + ctx[2] + ". Donc " + c + " " + ctx[0] + " " + ctx[1] + " $" + c + "\\times " + u + "=" + val + "$ " + ctx[2] + "."
  };
});

// === 70. Calculer une proportion en pourcentage (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [20, 25, 40, 50, 80, 100, 125, 160, 200, 250, 400, 500, 640, 800, 1000]);
  var p = pick(rng, [2, 4, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]);
  var n = N * p / 100;
  if (n !== Math.floor(n)) return null;
  var correct = p + " %";
  var e1 = (100 - p) + " %";
  var e2 = (p * 2) + " %";
  var e3 = (p < 10 ? p + 10 : p - 5) + " %";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Proportion en pourcentage", mental: true,
    statement: "Sur " + N + " eleves, " + n + " pratiquent la natation. Quel pourcentage cela represente-t-il ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + n + "}{" + N + "}=\\dfrac{" + (n * 100 / N) + "}{100}=" + p + "\\%$."
  };
});

// === 71. Retrouver l effectif total (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [40, 60, 80, 100, 120, 125, 150, 160, 200, 240, 250, 300, 400, 500, 600, 800, 1000]);
  var p = pick(rng, [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 85, 90]);
  var n = N * p / 100;
  if (n !== Math.floor(n)) return null;
  var correct = "" + N;
  var e1 = "" + (n * p);
  var e2 = "" + (N + n);
  var e3 = "" + (N - n);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Retrouver le total", mental: true,
    statement: p + " % des membres d un club pratiquent le velo, soit " + n + " membres. Quel est l effectif total du club ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le total verifie : $total\\times\\dfrac{" + p + "}{100}=" + n + "$, donc $total=" + n + "\\times\\dfrac{100}{" + p + "}=" + N + "$."
  };
});

// === 72. Proportion d une proportion (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 2, 8), a = ri(rng, 1, b - 1);
  while (gcd(a, b) !== 1) a = ri(rng, 1, b - 1);
  var d = ri(rng, 2, 6), c = ri(rng, 1, d - 1);
  while (gcd(c, d) !== 1) c = ri(rng, 1, d - 1);
  var correct = "$" + fracStr(a * c, b * d) + "$";
  var e1 = "$" + fracStr(a + c, b + d) + "$";
  var e2 = "$" + fracStr(a * d, b * c) + "$";
  var e3 = "$" + fracStr(a * c + b * d, b * d) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Proportion d une proportion", mental: true,
    statement: "Les $\\dfrac{" + a + "}{" + b + "}$ des eleves sont demi-pensionnaires et les $\\dfrac{" + c + "}{" + d + "}$ des demi-pensionnaires sont des filles. Quelle proportion des eleves sont des filles demi-pensionnaires ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On multiplie les proportions : $\\dfrac{" + a + "}{" + b + "}\\times\\dfrac{" + c + "}{" + d + "}=\\dfrac{" + (a * c) + "}{" + (b * d) + "}" + (gcd(a * c, b * d) > 1 ? "=" + fracStr(a * c, b * d) : "") + "$."
  };
});

// === 73. Pourcentage du complement (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [40, 60, 80, 100, 120, 125, 150, 160, 200, 240, 250, 300, 400, 500, 600, 800, 1000, 1100]);
  var p = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]);
  var part = N * p / 100;
  if (part !== Math.floor(part)) return null;
  var val = N - part;
  var correct = "" + val;
  var e1 = "" + part;
  var e2 = "" + (N - p);
  var e3 = "" + (100 - p);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pourcentages", subtype: "Pourcentage du complement", mental: true,
    statement: "Dans une association de " + N + " membres, " + p + " % participent a la sortie. Combien de membres ne participent pas ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Il en reste " + (100 - p) + " % : $" + decT((100 - p) / 100, 2) + "\\times " + N + "=" + val + "$."
  };
});

// === 74. Retrouver le taux (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [20, 25, 40, 50, 80, 100, 125, 160, 200, 250, 320, 400, 500, 800]);
  var p = pick(rng, [2, 4, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]);
  var n = N * p / 100;
  if (n !== Math.floor(n)) return null;
  var correct = p + " %";
  var e1 = (100 - p) + " %";
  var e2 = (p * 2) + " %";
  var e3 = (p > 10 ? p - 5 : p + 10) + " %";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pourcentages", subtype: "Retrouver le taux", mental: true,
    statement: "" + n + " eleves sur " + N + " sont inscrits au club theatre. Quel est le pourcentage d inscrits ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + n + "}{" + N + "}=" + decT(n / N, 4) + "=" + p + "\\%$."
  };
});

// === 75. Pourcentage d un pourcentage (2nde/1ere) ===
T.push(function (rng) {
  var p1 = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]);
  var p2 = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]);
  var val = p1 * p2 / 100;
  var correct = decT(val, 2) + " %";
  var e1 = "" + (p1 + p2) + " %";
  var e2 = "" + (p1 * p2) + " %";
  var e3 = decT(val / 10, 3) + " %";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pourcentages", subtype: "Pourcentage d un pourcentage", mental: true,
    statement: "Dans une ville, " + p1 + " % des logements sont des maisons et " + p2 + " % des maisons ont un jardin. Quel pourcentage des logements sont des maisons avec jardin ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On prend " + p2 + " % de " + p1 + " % : $\\dfrac{" + p2 + "}{100}\\times\\dfrac{" + p1 + "}{100}=\\dfrac{" + (p1 * p2) + "}{10000}=" + decT(p1 * p2 / 10000, 4) + "=" + decT(val, 2) + "\\%$. Les pourcentages ne s additionnent pas."
  };
});

// === 76. Appliquer une evolution (2nde/1ere) ===
T.push(function (rng) {
  var k = ri(rng, 1, 10);
  var V = 20 * k;
  var p = pick(rng, [10, 20, 25, 50, 75]);
  var up = rng() < 0.5;
  var delta = V * p / 100;
  var val = up ? V + delta : V - delta;
  var correct = "" + val;
  var e1 = "" + (up ? V - delta : V + delta);
  var e2 = "" + delta;
  var e3 = "" + (val + (up ? -1 : 1) * k);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Taux d evolution", subtype: "Appliquer une evolution", mental: true,
    statement: "Un article coute " + V + " EUR. Son prix " + (up ? "augmente" : "diminue") + " de " + p + " %. Quel est son nouveau prix ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Variation : $" + decT(p / 100, 2) + "\\times " + V + "=" + delta + "$ EUR. Nouveau prix : $" + V + "\\times " + decT(up ? 1 + p / 100 : 1 - p / 100, 2) + "=" + val + "$ EUR."
  };
});

// === 77. Taux d evolution entre deux valeurs (2nde/1ere) ===
T.push(function (rng) {
  var V1 = pick(rng, [20, 25, 40, 50, 80, 100, 120, 150, 200, 250]);
  var kk = pick(rng, [10, 20, 25, 50, 100, -10, -20, -25, -50]);
  var V2 = V1 * (100 + kk) / 100;
  if (V2 !== Math.floor(V2)) return null;
  var correct = (kk > 0 ? "+" : "-") + Math.abs(kk) + " %";
  var e1 = (kk > 0 ? "-" : "+") + Math.abs(kk) + " %";
  var e2 = (kk > 0 ? "+" : "-") + Math.abs(kk) * 2 + " %";
  var e3 = (kk > 0 ? "+" : "-") + (Math.abs(kk) === 25 ? 75 : Math.abs(kk) / 2) + " %";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Taux d evolution", subtype: "Taux d evolution", mental: true,
    statement: "Une valeur passe de " + V1 + " a " + V2 + ". Quel est son taux d evolution ?",
    openAlt: [(kk > 0 ? "hausse de " : "baisse de ") + Math.abs(kk) + " %"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Variation : $" + (V2 - V1) + "$. Taux : $\\dfrac{" + (V2 - V1) + "}{" + V1 + "}=" + (kk > 0 ? "+" : "-") + Math.abs(kk) + "\\%$."
  };
});

// === 78. Coefficient multiplicateur vers taux (2nde/1ere) ===
T.push(function (rng) {
  var t = pick(rng, [5, 10, 20, 25, 30, 40, 50, 60, 75, 80]) * pick(rng, [1, -1]);
  var cm = 1 + t / 100;
  var correct = (t > 0 ? "Une hausse de " : "Une baisse de ") + Math.abs(t) + " %";
  var e1 = (t > 0 ? "Une baisse de " : "Une hausse de ") + Math.abs(t) + " %";
  var e2 = (t > 0 ? "Une hausse de " : "Une baisse de ") + (100 - Math.abs(t)) + " %";
  var e3 = (t > 0 ? "Une hausse de " : "Une baisse de ") + decT(Math.abs(t) / 10, 1) + " %";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Taux d evolution", subtype: "CM vers taux", mental: true,
    statement: "Un prix est multiplie par " + decT(cm, 2) + ". Il s agit de :",
    stmtOpen: "Un prix est multiplie par " + decT(cm, 2) + ". De quel pourcentage de " + (t > 0 ? "hausse" : "baisse") + " s agit-il ?",
    openAlt: [Math.abs(t) + " %", (t > 0 ? "+" : "-") + Math.abs(t) + " %"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$CM = 1 + \\dfrac{t}{100}$, donc $t = (" + decT(cm, 2) + " - 1)\\times 100 = " + (t > 0 ? "+" : "-") + Math.abs(t) + "$."
  };
});

// === 79. Hausse puis baisse de meme taux (2nde/1ere) ===
T.push(function (rng) {
  var p = pick(rng, [10, 20, 25, 30, 40, 50]);
  var up = rng() < 0.5;
  var correct = "inferieur au prix initial";
  var e1 = "superieur au prix initial";
  var e2 = "egal au prix initial";
  var e3 = "multiplie par " + decT(up ? 1 - p / 100 : 1 + p / 100, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = "1ere";
  return {
    niveau: niv, theme: "Taux global d evolution", subtype: "Evolutions opposees", mental: true,
    statement: "Un prix " + (up ? "augmente" : "diminue") + " de " + p + " % puis " + (up ? "diminue" : "augmente") + " de " + p + " %. Finalement, le prix est :",
    stmtOpen: "Un prix " + (up ? "augmente" : "diminue") + " de " + p + " % puis " + (up ? "diminue" : "augmente") + " de " + p + " %. Finalement, le prix est-il inferieur, egal ou superieur au prix initial ?",
    openAlt: ["inferieur", "plus petit", "en dessous"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM global : $" + decT(1 + p / 100, 2) + "\\times" + decT(1 - p / 100, 2) + "=" + decT(1 - (p * p / 10000), 4) + "<1$. Une hausse et une baisse de meme taux ne se compensent pas : le prix final est plus petit."
  };
});

// === 80. Evaluer une expression litterale (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), b = ri(rng, 1, 12), x = ri(rng, -9, 9);
  var val = a * (x - b);
  var correct = "" + val;
  var e1 = "" + (a * x - b);
  var e2 = "" + (a * x);
  var e3 = "" + (a * (x + b));
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Evaluer une expression", mental: true,
    statement: "Calculer $" + a + "(x-" + b + ")$ pour $x=" + x + "$.",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "(" + x + "-" + b + ")=" + a + "\\times(" + (x - b) + ")=" + val + "$."
  };
});

// === 81. Phrase vers expression litterale (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 2, 9);
  var v = ri(rng, 0, 2);
  var statement, correct, e1, e2, e3, corr;
  if (v === 0) {
    statement = "Le produit de " + a + " par la somme de $x$ et de " + b + " s ecrit :";
    correct = "$" + a + "(x+" + b + ")$";
    e1 = "$" + a + "x+" + b + "$";
    e2 = "$(" + (a + b) + ")x$";
    e3 = "$x+" + (a + b) + "$";
    corr = "On multiplie " + a + " par la somme entiere : $" + a + "(x+" + b + ")$.";
  } else if (v === 1) {
    statement = "La somme de $x$ et du produit de " + a + " par $x$ s ecrit :";
    correct = "$" + (a + 1) + "x$";
    e1 = "$" + a + "x$";
    e2 = "$" + a + "(x+1)$";
    e3 = "$x+" + a + "$";
    corr = "Le produit de " + a + " par $x$ vaut $" + a + "x$, puis on ajoute $x$ : $x+" + a + "x=" + (a + 1) + "x$.";
  } else {
    statement = "Le double de la somme de $x$ et de " + b + " s ecrit :";
    correct = "$2(x+" + b + ")$";
    e1 = "$2x+" + b + "$";
    e2 = "$x+" + (2 * b) + "$";
    e3 = "$2x+" + (2 * b) + "$";
    corr = "On double la somme entiere : $2(x+" + b + ")$.";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Phrase vers expression", mental: true,
    statement: statement,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 82. Programme de calcul (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 3, 9), b = ri(rng, 2, 9);
  var correct = "$" + (a - 2) + "x+" + b + "$";
  var e1 = "$" + a + "x+" + b + "$";
  var e2 = "$" + (a - 1) + "x+" + b + "$";
  var e3 = "$" + (a - 2) + "x-" + b + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Programme de calcul", mental: true,
    statement: "Programme : choisir un nombre $x$, le multiplier par " + a + ", ajouter " + b + ", puis soustraire le double du nombre de depart. Le resultat vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Resultat : $" + a + "x+" + b + "-2x=(" + a + "-2)x+" + b + "=" + (a - 2) + "x+" + b + "$."
  };
});

// === 83. Supprimer des parentheses (2nde/1ere) ===
T.push(function (rng) {
  var minusFirst = rng() < 0.4;
  var correct, e1, e2, e3, stmt, corr;
  if (minusFirst) {
    var a2 = ri(rng, 2, 5), b2 = ri(rng, 1, 9);
    stmt = "Reduire : $-(" + a2 + "x-" + b2 + ")$.";
    correct = b2 + "-" + a2 + "x";
    e1 = "-" + a2 + "x-" + b2;
    e2 = "-" + a2 + "x+" + b2;
    e3 = a2 + "x-" + b2;
    corr = "Le signe - change tous les signes : $-(" + a2 + "x-" + b2 + ")=-" + a2 + "x+" + b2 + "=" + correct + "$.";
  } else {
    var a = ri(rng, 2, 12), b = ri(rng, 2, 5), c = ri(rng, 2, 9);
    if (a === c) return null;
    var coef = a - c;
    correct = coef >= 0 ? coef + "-" + b + "x" : "-" + b + "x" + coef;
    e1 = (a + c) + "-" + b + "x";
    e2 = coef >= 0 ? coef + "+" + b + "x" : b + "x" + coef;
    e3 = a + "-" + b + "x";
    stmt = "Reduire : $" + a + "-(" + b + "x+" + c + ")$.";
    corr = "Le signe - change tous les signes : $" + a + "-" + b + "x-" + c + "=" + correct + "$.";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Supprimer des parentheses", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 84. Distributivite simple (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 12), b = ri(rng, 2, 8), c = ri(rng, -12, 12);
  if (c === 0) c = 4;
  var correct = "$" + (a * b) + "x" + term(a * c) + "$";
  var e1 = "$" + (a * b) + "x" + term(c) + "$";
  var e2 = "$" + (a * b) + "x" + term(-a * c) + "$";
  var e3 = "$" + (a * b + 1) + "x" + term(a * c) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Distributivite simple", mental: true,
    statement: "Developper : $" + a + "(" + b + "x" + term(c) + ")$.",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On distribue $" + a + "$ : $" + a + "\\times " + b + "x=" + (a * b) + "x$ et $" + a + "\\times " + (c < 0 ? "(" + c + ")" : "" + c) + "=" + (a * c) + "$."
  };
});

// === 85. Equation x^2 = a (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 2);
  var r = ri(rng, 2, 12);
  var statement, correct, e1, e2, e3, corr;
  if (v === 0) {
    statement = "Resoudre : $x^2=" + (r * r) + "$";
    correct = "$x=" + (-r) + "$ ou $x=" + r + "$";
    e1 = "$x=" + r + "$";
    e2 = "$x=" + (-r) + "$";
    e3 = "Aucune solution";
    corr = "Un carre vaut " + (r * r) + " pour deux valeurs : $x=" + r + "$ et $x=" + (-r) + "$.";
  } else if (v === 1) {
    statement = "Resoudre : $x^2=-" + (r * r) + "$";
    correct = "Aucune solution";
    e1 = "$x=" + (-r) + "$";
    e2 = "$x=" + r + "$";
    e3 = "$x=" + (-r) + "$ ou $x=" + r + "$";
    corr = "Un carre n est jamais negatif : aucune solution.";
  } else {
    statement = "Resoudre : $x^2=0$";
    correct = "$x=0$";
    e1 = "Aucune solution";
    e2 = "$x=1$";
    e3 = "$x=-1$ ou $x=1$";
    corr = "Seul $0$ a pour carre $0$ : une unique solution, $x=0$.";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Equation x^2 = a", mental: true,
    openAlt: correct === "Aucune solution" ? ["aucune"] : null,
    statement: statement,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 86. Equation quotient (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 1);
  if (v === 0) {
    var a = ri(rng, 2, 12), b = ri(rng, 2, 9);
    while (b === a) b = ri(rng, 2, 9);
    var correct = "$x=" + fracStr(a, b) + "$";
    var e1 = "$x=" + fracStr(b, a) + "$";
    var e2 = "$x=" + (a * b) + "$";
    var e3 = "$x=" + (a + b) + "$";
    if (hasDup(correct, e1, e2, e3)) return null;
    var ch = buildChoices(rng, correct, e1, e2, e3);
    var niv0 = pickNiv(rng);
    return {
      niveau: niv0, theme: "Equations", subtype: "Equation quotient", mental: true,
      statement: "Resoudre : $\\dfrac{" + a + "}{x}=" + b + "$",
      options: ch.options, correctIndex: ch.correctIndex,
      correction: "Produit en croix : $" + a + "=" + b + "x$, donc $x=\\dfrac{" + a + "}{" + b + "}$."
    };
  }
  var p = ri(rng, 2, 9), q = ri(rng, 2, 9);
  while (q === p || gcd(p, q) !== 1) q = ri(rng, 2, 9);
  var m = ri(rng, 2, 5);
  var c = p * m, x = q * m;
  var correct2 = "$x=" + x + "$";
  var e1b = "$x=" + fracStr(p * c, q) + "$";
  var e2b = "$x=" + m + "$";
  var e3b = "$x=" + (c * q) + "$";
  if (hasDup(correct2, e1b, e2b, e3b)) return null;
  var ch2 = buildChoices(rng, correct2, e1b, e2b, e3b);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Equation quotient", mental: true,
    statement: "Resoudre : $\\dfrac{" + p + "}{" + q + "}=\\dfrac{" + c + "}{x}$",
    options: ch2.options, correctIndex: ch2.correctIndex,
    correction: "Produit en croix : $" + p + "x=" + q + "\\times " + c + "=" + (q * c) + "$, donc $x=" + x + "$."
  };
});

// === 87. Tester une solution (2nde/1ere) ===
T.push(function (rng) {
  var r1 = ri(rng, -8, 8), r2 = ri(rng, -8, 8);
  if (r1 === r2 || r1 + r2 === 0) return null;
  var s = r1 + r2, p = r1 * r2;
  var cands = [r1, r1 + 1, r1 - 1, r2 + 1];
  var ok = true;
  for (var i = 0; i < cands.length; i++) {
    for (var j = i + 1; j < cands.length; j++) {
      if (cands[i] === cands[j]) ok = false;
    }
  }
  if (!ok) return null;
  for (var t2 = 1; t2 < 4; t2++) {
    if (cands[t2] * cands[t2] - s * cands[t2] + p === 0) return null;
  }
  var correct = "" + r1;
  var ch = buildChoices(rng, correct, "" + cands[1], "" + cands[2], "" + cands[3]);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Tester une solution", mental: true,
    openOk: false,
    statement: "Parmi ces nombres, lequel est solution de l equation $x^2" + term(-s) + "x" + term(p) + "=0$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + r1 + "$ : $x^2" + term(-s) + "x" + term(p) + "=" + (r1 * r1) + term(-s * r1) + term(p) + "=0$. L equation est bien verifiee."
  };
});

// === 88. Resoudre une inequation (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 8), k = ri(rng, -9, 9), b = ri(rng, -12, 12);
  var c = b - a * k;
  var up = rng() < 0.5;
  var op = up ? "\\le" : ">";
  var correct = up ? "$x\\ge " + k + "$" : "$x<" + k + "$";
  var e1 = up ? "$x\\le " + k + "$" : "$x>" + k + "$";
  var e2 = up ? "$x\\ge " + (-k) + "$" : "$x<" + (-k) + "$";
  var e3 = up ? "$x\\le " + (-k) + "$" : "$x>" + (-k) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Inequations et signe", subtype: "Resoudre une inequation", mental: true,
    statement: "Resoudre : $-" + a + "x" + term(b) + op + c + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$-" + a + "x" + op + (c - b) + "$. On divise par $-" + a + "$ (nombre negatif) : le sens <b>change</b>, donc " + correct + "."
  };
});

// === 89. Inequation x^2 et a (1ere) ===
// Fusion des anciens generateurs : a carre parfait (bornes entieres) ou
// a non carre (bornes irrationnelles), inegalite stricte ou large,
// interieur (x^2 < a) ou exterieur (x^2 > a) - cf. cahier 1re ch 15.
T.push(function (rng) {
  var ext = rng() < 0.5;
  var perfect = rng() < 0.5;
  var correct, e1, e2, e3, stmt, corr;
  if (perfect) {
    var r = ri(rng, 2, 9);
    if (ext) {
      var strictP = rng() < 0.5;
      var opP = strictP ? ">" : "\\ge";
      stmt = "$x^{2}" + opP + (r * r) + "$";
      correct = "$]-\\infty ; -" + r + (strictP ? "[" : "]") + "\\cup" + (strictP ? "]" : "[") + r + " ; +\\infty[$";
      e1 = "$]-" + r + " ; " + r + (strictP ? "[" : "]") + "$";
      e2 = "$" + (strictP ? "]" : "[") + r + " ; +\\infty[$";
      e3 = "$]-\\infty ; -" + (r * r) + (strictP ? "[" : "]") + "\\cup" + (strictP ? "]" : "[") + (r * r) + " ; +\\infty[$";
      corr = "Les nombres dont le carre est " + (strictP ? "strictement superieur a " : "superieur ou egal a ") + (r * r) + " sont a l exterieur de l intervalle $]-" + r + " ; " + r + "[$ : $S=" + correct.substring(1, correct.length - 1) + "$.";
    } else {
      stmt = "$x^2<" + (r * r) + "$";
      correct = "$]-" + r + " ; " + r + "[$";
      e1 = "$[-" + r + " ; " + r + "]$";
      e2 = "$]-" + r + " ; 0]$";
      e3 = "$[0 ; " + r + "]$";
      corr = "Les nombres dont le carre est inferieur a " + (r * r) + " sont ceux entre $-" + r + "$ et $" + r + "$ (bornes exclues, inegalite stricte).";
    }
  } else {
    var a = pick(rng, [2, 3, 5, 6, 7, 8, 10, 12]);
    var strict = rng() < 0.5;
    var op = ext ? (strict ? ">" : "\\ge") : (strict ? "<" : "\\le");
    var sp = strict ? "" : " ";
    stmt = "$x^{2}" + op + a + "$";
    if (ext) {
      correct = "$]-\\infty ; -\\sqrt{" + a + "}" + (strict ? "[" : "]") + "\\cup" + (strict ? "]" : "[") + "\\sqrt{" + a + "} ; +\\infty[$";
      e1 = "$-\\sqrt{" + a + "}" + (strict ? "<" : "\\le") + sp + "x" + (strict ? "<" : "\\le") + sp + "\\sqrt{" + a + "}$";
      e2 = "$" + (strict ? "]" : "[") + "\\sqrt{" + a + "} ; +\\infty[$";
      e3 = "$]-\\infty ; -" + a + (strict ? "[" : "]") + "\\cup" + (strict ? "]" : "[") + a + " ; +\\infty[$";
      corr = "Les nombres dont le carre est " + (strict ? "strictement superieur a " : "superieur ou egal a ") + a + " sont a l exterieur de l intervalle $]-\\sqrt{" + a + "} ; \\sqrt{" + a + "}[$ : $S=" + correct.substring(1, correct.length - 1) + "$.";
    } else {
      correct = "$-\\sqrt{" + a + "}" + op + sp + "x" + op + sp + "\\sqrt{" + a + "}$";
      e1 = "$x" + op + sp + "\\sqrt{" + a + "}$";
      e2 = "$0" + op + sp + "x" + op + sp + "\\sqrt{" + a + "}$";
      e3 = "$-" + a + op + sp + "x" + op + sp + a + "$";
      corr = "Les nombres dont le carre est " + (strict ? "strictement inferieur a " : "inferieur ou egal a ") + a + " sont exactement ceux entre $-\\sqrt{" + a + "}$ et $\\sqrt{" + a + "}$.";
    }
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Inequations et signe", subtype: "Inequation x^2 et a", mental: true,
    statement: "Resoudre dans $\\mathbb{R}$ : " + stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 90. Isoler une variable (2nde/1ere) ===
T.push(function (rng) {
  var items = [
    ["$P=2(L+l)$", "Exprimer $L$ :", "$L=\\dfrac{P}{2}-l$", "$L=\\dfrac{P}{2}+l$", "$L=P-2l$", "$L=\\dfrac{P-l}{2}$", "diviser par 2 puis soustraire $l$"],
    ["$V=(X-W)\\times U$", "Exprimer $X$ :", "$X=\\dfrac{V}{U}+W$", "$X=\\dfrac{V-W}{U}$", "$X=\\dfrac{V}{U}-W$", "$X=V\\times U-W$", "diviser par $U$ puis ajouter $W$"],
    ["$T=\\dfrac{M}{C}\\times 100$", "Exprimer $M$ :", "$M=\\dfrac{T\\times C}{100}$", "$M=\\dfrac{T}{100\\times C}$", "$M=\\dfrac{C}{T}\\times 100$", "$M=\\dfrac{T\\times C}{10}$", "diviser par 100 puis multiplier par $C$"],
    ["$F=I(1+T)$", "Exprimer $T$ :", "$T=\\dfrac{F}{I}-1$", "$T=\\dfrac{F}{I}+1$", "$T=F-I$", "$T=\\dfrac{I}{F}-1$", "diviser par $I$ puis soustraire 1"],
    ["$d=v\\times t$", "Exprimer $t$ :", "$t=\\dfrac{d}{v}$", "$t=v\\times d$", "$t=\\dfrac{v}{d}$", "$t=d-v$", "diviser par $v$"],
    ["$E=\\dfrac{1}{2}mv^{2}$", "Exprimer $m$ :", "$m=\\dfrac{2E}{v^{2}}$", "$m=\\dfrac{E}{2v^{2}}$", "$m=\\dfrac{2E}{v}$", "$m=2Ev^{2}$", "multiplier par 2 puis diviser par $v^{2}$"],
    ["$v=\\dfrac{d}{t}$", "Exprimer $d$ :", "$d=v\\times t$", "$d=\\dfrac{t}{v}$", "$d=\\dfrac{v}{t}$", "$d=v+t$", "multiplier par $t$"],
    ["$P=U\\times I$", "Exprimer $U$ :", "$U=\\dfrac{P}{I}$", "$U=\\dfrac{I}{P}$", "$U=P\\times I$", "$U=P-I$", "diviser par $I$"],
    ["$v=\\dfrac{d}{t}$", "Exprimer $t$ :", "$t=\\dfrac{d}{v}$", "$t=\\dfrac{v}{d}$", "$t=v\\times d$", "$t=d-v$", "diviser $d$ par $v$"],
    ["$P=2(L+l)$", "Exprimer $l$ :", "$l=\\dfrac{P}{2}-L$", "$l=\\dfrac{P-L}{2}$", "$l=P-2L$", "$l=\\dfrac{P}{2}+L$", "diviser par 2 puis soustraire $L$"],
    ["$V=(X-W)\\times U$", "Exprimer $W$ :", "$W=X-\\dfrac{V}{U}$", "$W=X+\\dfrac{V}{U}$", "$W=\\dfrac{V-X}{U}$", "$W=\\dfrac{V}{U}-X$", "diviser par $U$ puis soustraire le resultat de $X$"],
    ["$A=\\dfrac{b\\times h}{2}$", "Exprimer $h$ :", "$h=\\dfrac{2A}{b}$", "$h=\\dfrac{A}{2b}$", "$h=2A-b$", "$h=\\dfrac{b}{2A}$", "multiplier par 2 puis diviser par $b$"],
    ["$y=ax+b$", "Exprimer $a$ :", "$a=\\dfrac{y-b}{x}$", "$a=\\dfrac{y+b}{x}$", "$a=y-b$", "$a=\\dfrac{x}{y-b}$", "soustraire $b$ puis diviser par $x$"],
    ["$V=L\\times l\\times h$", "Exprimer $L$ :", "$L=\\dfrac{V}{l\\times h}$", "$L=\\dfrac{V}{l+h}$", "$L=V-l-h$", "$L=\\dfrac{l\\times h}{V}$", "diviser par $l$ puis par $h$"],
    ["$F=I(1+T)$", "Exprimer $I$ :", "$I=\\dfrac{F}{1+T}$", "$I=\\dfrac{F}{1-T}$", "$I=F-1-T$", "$I=\\dfrac{1+T}{F}$", "diviser par $1+T$"],
    ["$V=(X-W)\\times U$", "Exprimer $U$ :", "$U=\\dfrac{V}{X-W}$", "$U=\\dfrac{X-W}{V}$", "$U=V\\times(X-W)$", "$U=\\dfrac{V}{X+W}$", "diviser par $X-W$"],
    ["$a+b=c$", "Exprimer $a$ :", "$a=c-b$", "$a=b-c$", "$a=b+c$", "$a=\\dfrac{c}{b}$", "soustraire $b$"],
    ["$P=L+l$", "Exprimer $l$ :", "$l=P-L$", "$l=P+L$", "$l=L-P$", "$l=\\dfrac{P}{L}$", "soustraire $L$"],
    ["$T=t+273,15$", "Exprimer $t$ :", "$t=T-273,15$", "$t=T+273,15$", "$t=273,15-T$", "$t=T-273$", "soustraire 273,15"],
    ["$a\\times b=c$", "Exprimer $a$ :", "$a=\\dfrac{c}{b}$", "$a=\\dfrac{b}{c}$", "$a=c-b$", "$a=c\\times b$", "diviser par $b$"],
    ["$P=m\\times g$", "Exprimer $m$ :", "$m=\\dfrac{P}{g}$", "$m=\\dfrac{g}{P}$", "$m=P-g$", "$m=P\\times g$", "diviser par $g$"],
    ["$y=2x+6$", "Exprimer $x$ :", "$x=\\dfrac{y-6}{2}$", "$x=\\dfrac{y+6}{2}$", "$x=y-6$", "$x=\\dfrac{y}{2}+6$", "soustraire 6 puis diviser par 2"],
    ["$y=3(x-2)$", "Exprimer $x$ :", "$x=\\dfrac{y}{3}+2$", "$x=\\dfrac{y}{3}-2$", "$x=y+2$", "$x=\\dfrac{y+2}{3}$", "diviser par 3 puis ajouter 2"],
    ["$A=2(a+b)$", "Exprimer $b$ :", "$b=\\dfrac{A}{2}-a$", "$b=\\dfrac{A}{2}+a$", "$b=\\dfrac{A-a}{2}$", "$b=A-2a$", "diviser par 2 puis soustraire $a$"],
    ["$C=2\\pi R$", "Exprimer $R$ :", "$R=\\dfrac{C}{2\\pi}$", "$R=\\dfrac{2\\pi}{C}$", "$R=C-2\\pi$", "$R=\\dfrac{C}{\\pi}$", "diviser par $2\\pi$"],
    ["$A=\\pi r^{2}$", "Exprimer $r$ :", "$r=\\sqrt{\\dfrac{A}{\\pi}}$", "$r=\\dfrac{A}{\\pi}$", "$r=\\sqrt{\\pi A}$", "$r=\\sqrt{\\dfrac{\\pi}{A}}$", "diviser par $\\pi$ puis prendre la racine carree"],
    ["$S=\\dfrac{a+b}{2}$", "Exprimer $b$ :", "$b=2S-a$", "$b=2S+a$", "$b=\\dfrac{S}{2}-a$", "$b=S-a$", "multiplier par 2 puis soustraire $a$"],
    ["$V=\\dfrac{1}{3}\\pi r^{2}h$", "Exprimer $h$ :", "$h=\\dfrac{3V}{\\pi r^{2}}$", "$h=\\dfrac{V}{3\\pi r^{2}}$", "$h=\\dfrac{3V}{\\pi r}$", "$h=3V-\\pi r^{2}$", "multiplier par 3 puis diviser par $\\pi r^{2}$"],
    ["$C=\\dfrac{5}{9}(F-32)$", "Exprimer $F$ :", "$F=\\dfrac{9C}{5}+32$", "$F=\\dfrac{5C}{9}+32$", "$F=\\dfrac{9C}{5}-32$", "$F=\\dfrac{9}{5}(C+32)$", "multiplier par $\\dfrac{9}{5}$ puis ajouter 32"]
  ];
  var it = pick(rng, items);
  var ch = buildChoices(rng, it[2], it[3], it[4], it[5]);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Isoler une variable", subtype: "Transposition de formule", mental: true,
    statement: "On donne " + it[0] + ". " + it[1],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Etapes : " + it[6] + ", donc " + it[2] + "."
  };
});

// === 91. Application numerique (2nde/1ere) ===
T.push(function (rng) {
  var c = ri(rng, 1, 9), d = ri(rng, 5, 12), a = ri(rng, 1, 9), b = ri(rng, 1, d - 1);
  var val = (c + a) * (d - b);
  var correct = "" + val;
  var e1 = "" + ((c + a) * (d + b));
  var e2 = "" + ((c - a) * (d - b));
  var e3 = "" + ((c + a) + (d - b));
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Isoler une variable", subtype: "Application numerique", mental: true,
    statement: "Pour $x=" + a + "$ et $y=" + b + "$, calculer $(" + c + "+x)(" + d + "-y)$.",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + a + "$ et $y=" + b + "$ : $(" + c + "+" + a + ")(" + d + "-" + b + ")=" + (c + a) + "\\times " + (d - b) + "=" + val + "$."
  };
});

// === 92. Choisir l equation qui modelise (2nde/1ere) ===
T.push(function (rng) {
  var n = ri(rng, 2, 5), m = ri(rng, 2, 6), p = pick(rng, [0.8, 1.2, 1.3, 1.5, 2.4, 2.6, 3.5, 4.5]);
  var xb = pick(rng, [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5]);
  var T = Math.round((n * xb + m * p) * 100) / 100;
  var correct = "$" + n + "x+" + m + "\\times " + decT(p, 1) + "=" + decT(T, 2) + "$";
  var e1 = "$" + n + "x+" + decT(p, 1) + "=" + decT(T, 2) + "$";
  var e2 = "$" + (n + m) + "x=" + decT(T, 2) + "$";
  var e3 = "$x+" + decT(p, 1) + "=" + decT(T, 2) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Resoudre un probleme", subtype: "Choisir la modelisation", mental: true,
    statement: "On achete " + n + " brioches au prix de $x$ EUR chacune et " + m + " croissants au prix de " + decT(p, 1) + " EUR chacun, pour un total de " + decT(T, 2) + " EUR. Quelle equation traduit la situation ?",
    openAlt: ["$" + n + "x+" + decT(m * p, 1) + "=" + decT(T, 2) + "$"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Total : " + n + " brioches au prix de $x$ EUR plus " + m + " croissants au prix de " + decT(p, 1) + " EUR : $" + n + "x+" + m + "\\times " + decT(p, 1) + "=" + decT(T, 2) + "$."
  };
});

// === 93. Prix total en fonction de lettres (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 2, 9);
  var correct = "$" + a + "p+" + b + "n$";
  var e1 = "$" + (a + b) + "(p+n)$";
  var e2 = "$" + (a * b) + "+" + "pn$";
  var e3 = "$" + a + "+p+" + b + "+n$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Resoudre un probleme", subtype: "Prix en fonction de lettres", mental: true,
    statement: "Un panier contient " + a + " poireaux au prix de $p$ EUR chacun et " + b + " navets au prix de $n$ EUR chacun. Le prix total du panier est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On paie " + a + " fois $p$ plus " + b + " fois $n$ : $" + a + "p+" + b + "n$."
  };
});

// === 94. Fraction d un reste (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 3, 8), a = ri(rng, 1, b - 2);
  while (gcd(a, b) !== 1) a = ri(rng, 1, b - 2);
  var d = ri(rng, 3, 6), c = ri(rng, 1, d - 1);
  while (gcd(c, d) !== 1) c = ri(rng, 1, d - 1);
  var num = (b - a) * (d - c), den = b * d;
  var sp = simplify(num, den);
  var correct = "$" + fracStr(num, den) + "$";
  var e1 = "$" + fracStr(den - a * d - c * b, den) + "$";
  var e2 = "$" + fracStr(a * c, den) + "$";
  var e3 = "$" + fracStr(b - a, b) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Resoudre un probleme", subtype: "Fraction d un reste", mental: true,
    statement: "On consomme les $\\dfrac{" + a + "}{" + b + "}$ d un stock, puis les $\\dfrac{" + c + "}{" + d + "}$ du reste. Quelle fraction du stock reste-t-il ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Reste apres la premiere consommation : $\\dfrac{" + (b - a) + "}{" + b + "}$. Il reste alors les $\\dfrac{" + (d - c) + "}{" + d + "}$ de ce reste : $\\dfrac{" + (b - a) + "}{" + b + "}\\times\\dfrac{" + (d - c) + "}{" + d + "}=\\dfrac{" + num + "}{" + den + "}" + (sp[0] !== num ? "=\\dfrac{" + sp[0] + "}{" + sp[1] + "}" : "") + "$."
  };
});
// === 95. Image par calcul (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 4) * pick(rng, [1, -1]);
  var b = ri(rng, -7, 7), c = ri(rng, -12, 12);
  if (c === 0) c = 3;
  var k = ri(rng, -6, 6);
  var val = a * k * k + b * k + c;
  var correct = "" + val;
  var e1 = "" + (val - 2 * c);
  var e2 = "" + ((a + b) * k + c);
  var e3 = "" + (val - c);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var kPar = k < 0 ? "(" + k + ")" : "" + k;
  var lead = a === 1 ? "" : (a === -1 ? "-" : a + "\\times ");
  var bx = b === 0 ? "" : ((b === 1 ? "+" : (b === -1 ? "-" : term(b) + "\\times ")) + kPar);
  var mid = (a === 1 ? "" : (a === -1 ? "-" : a + "\\times ")) + (k * k);
  var corr = "$f(" + k + ")=" + lead + kPar + "^{2}" + bx + term(c) + "=" + mid + term(b * k) + term(c) + "=" + val + "$.";
  var bxStmt = b === 0 ? "" : ((b === 1 ? "+" : (b === -1 ? "-" : term(b))) + "x");
  return {
    niveau: niv, theme: "Images et antecedents", subtype: "Calculer une image", mental: true,
    statement: "$f(x)=" + (a === 1 ? "" : (a === -1 ? "-" : a)) + "x^2" + bxStmt + term(c) + "$. Calculer $f(" + k + ")$.",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 96. Antecedents par une fonction carree (2nde/1ere) ===
T.push(function (rng) {
  var r = ri(rng, 3, 9), c = ri(rng, -4, 9);
  var v = r * r + c;
  var correct = "$x=-" + r + "$ ou $x=" + r + "$";
  var e1 = "$x=" + r + "$";
  var e2 = "$x=-" + r + "$";
  var e3 = "Aucun antecedent";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Images et antecedents", subtype: "Antecedents d une valeur", mental: true,
    statement: "$f(x)=x^2" + term(c) + "$. Les antecedents de $" + v + "$ sont :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On resout $x^2" + term(c) + "=" + v + "$, donc $x^2=" + (r * r) + "$ : deux solutions, $" + (-r) + "$ et $" + r + "$."
  };
});

// === 97. Vocabulaire image / antecedent (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 12), b = ri(rng, 1, 12);
  while (b === a) b = ri(rng, 1, 12);
  var correct = "L image de " + a + " par g est " + b;
  var e1 = "L image de " + b + " par g est " + a;
  var e2 = "L antecedent de " + a + " par g est " + b;
  var e3 = "g(" + b + ") = " + a;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Images et antecedents", subtype: "Vocabulaire image antecedent", mental: true,
    openOk: false,
    statement: "On sait que $g(" + a + ")=" + b + "$. Alors :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$g(" + a + ")=" + b + "$ signifie que l image de " + a + " par g est " + b + " (et " + a + " est un antecedent de " + b + ")."
  };
});

// === 99. Ordonnee a l origine depuis un point (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 4) * pick(rng, [1, -1]);
  var xa = ri(rng, -5, 5);
  while (xa === 0) xa = ri(rng, -5, 5);
  var b = ri(rng, -8, 8);
  var ya = a * xa + b;
  var correct = "" + b;
  var e1 = "" + (ya + a * xa);
  var e2 = "" + ya;
  var e3 = "" + (b + a);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Ordonnee a l origine", mental: true,
    statement: "La droite $y=" + cx(a) + "+p$ passe par le point $(" + xa + " ; " + ya + ")$. Alors $p=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$p=y" + term(-a) + "x=" + ya + term(-a * xa) + "=" + b + "$."
  };
});

// === 100. Intersection avec l axe des abscisses (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 5) * pick(rng, [1, -1]);
  var r = ri(rng, -5, 5);
  while (r === 0) r = ri(rng, -5, 5);
  var b = -a * r;
  var askY = rng() < 0.5;
  var correct, e1, e2, e3, corr;
  if (askY) {
    correct = "(0 ; " + b + ")";
    e1 = "(0 ; " + (-b) + ")";
    e2 = "(" + r + " ; 0)";
    e3 = "(0 ; " + a + ")";
    corr = "Sur l axe des ordonnees, $x=0$ : $y=" + b + "$.";
  } else {
    correct = "(" + r + " ; 0)";
    e1 = "(0 ; " + r + ")";
    e2 = "(" + (-r) + " ; 0)";
    e3 = "(0 ; " + b + ")";
    corr = "Sur l axe des abscisses, $y=0$ : $" + a + "x" + term(b) + "=0$ donne $x=" + r + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Intersection avec un axe", mental: true,
    statement: "La droite d equation $y=" + cx(a) + term(b) + "$ coupe l axe des " + (askY ? "ordonnees" : "abscisses") + " au point :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 101. Appartenance a une courbe (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 3), b = ri(rng, -6, 6);
  var x1 = ri(rng, -4, 4);
  var y1 = a * x1 * x1 + b;
  var correct = "(" + x1 + " ; " + y1 + ")";
  var e1 = "(" + x1 + " ; " + (y1 + 1) + ")";
  var e2 = "(" + x1 + " ; " + (y1 - 1) + ")";
  var e3 = "(" + (x1 + 1) + " ; " + y1 + ")";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Appartenance a une courbe", mental: true,
    openOk: false,
    statement: "Parmi ces points, lequel appartient a la courbe d equation $y=" + (a === 1 ? "" : a) + "x^2" + term(b) + "$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + x1 + "$ : $" + (a === 1 ? "" : a + "\\times ") + (x1 < 0 ? "(" + x1 + ")" : "" + x1) + "^{2}" + term(b) + "=" + (a === 1 ? "" : a + "\\times ") + (x1 * x1) + term(b) + "=" + y1 + "$, donc le point $(" + x1 + " ; " + y1 + ")$ est sur la courbe."
  };
});

// === 102. Reconnaitre une fonction affine (2nde/1ere) ===
T.push(function (rng) {
  // expression affine parametree, ecritures variees (ax+b, x/c+b, quotient, decimal)
  var affExpr = function (w) {
    var a = ri(rng, 2, 7) * pick(rng, [1, -1]);
    var b = ri(rng, -9, 9);
    while (b === 0) b = ri(rng, -9, 9);
    var c = ri(rng, 2, 4);
    if (w === 0) return "$f(x) = " + cx(a) + term(b) + "$";
    if (w === 1) return "$f(x) = \\dfrac{x}{" + c + "}" + term(b) + "$";
    if (w === 2) return "$f(x) = \\dfrac{" + (a * c) + "x" + term(b * c) + "}{" + c + "}$";
    return "$f(x) = " + decT(pick(rng, [0.5, 1.5, 2.5]), 1) + "x" + term(b) + "$";
  };
  // expression non affine parametree (carre, inverse, racine, pieges type x^2+ax ou x(x+a))
  var nonExpr = function () {
    var a = ri(rng, 2, 5);
    var b = ri(rng, -6, 6);
    while (b === 0) b = ri(rng, -6, 6);
    var w = ri(rng, 0, 4);
    if (w === 0) return "$g(x) = x^2" + term(b) + "$";
    if (w === 1) return "$g(x) = x^2" + term(a) + "x$";
    if (w === 2) return "$g(x) = \\dfrac{" + a + "}{x}$";
    if (w === 3) return "$g(x) = \\sqrt{x" + term(b) + "}$";
    return "$g(x) = x(x" + term(a) + ")$";
  };
  var mode = ri(rng, 0, 2);
  var correct, e1, e2, e3, stmt, corr;
  if (mode === 0) {
    correct = affExpr(ri(rng, 0, 3));
    e1 = nonExpr();
    e2 = nonExpr();
    while (e2 === e1) e2 = nonExpr();
    e3 = nonExpr();
    while (e3 === e1 || e3 === e2) e3 = nonExpr();
    stmt = "Laquelle de ces fonctions est affine ?";
    corr = "Une fonction affine s ecrit sous la forme $f(x) = ax + b$ (degre 1). Les autres font intervenir un carre, un inverse ou une racine.";
  } else if (mode === 1) {
    correct = nonExpr();
    var ws = shuf(rng, [0, 1, 2, 3]);
    e1 = affExpr(ws[0]);
    e2 = affExpr(ws[1]);
    while (e2 === e1) e2 = affExpr(ws[1]);
    e3 = affExpr(ws[2]);
    while (e3 === e1 || e3 === e2) e3 = affExpr(ws[2]);
    stmt = "Laquelle de ces fonctions n est PAS affine ?";
    corr = "Les trois autres fonctions sont de la forme $f(x) = ax + b$ : elles sont affines. La fonction restante n a pas cette forme (carre, inverse ou racine) : elle n est pas affine.";
  } else {
    var kind = ri(rng, 0, 2);
    var a2 = ri(rng, 2, 7) * pick(rng, [1, -1]);
    var b2 = ri(rng, -9, 9);
    while (b2 === 0) b2 = ri(rng, -9, 9);
    if (kind === 0) {
      correct = "Affine mais pas lineaire";
      e1 = "Lineaire";
      e2 = "Carree";
      e3 = "Ni affine ni lineaire";
      stmt = "La fonction $f$ definie par $f(x) = " + cx(a2) + term(b2) + "$ est :";
      corr = "$f(x) = " + cx(a2) + term(b2) + "$ est de la forme $ax + b$ avec $b = " + b2 + " \\ne 0$ : $f$ est affine mais pas lineaire.";
    } else if (kind === 1) {
      correct = "Lineaire";
      e1 = "Affine mais pas lineaire";
      e2 = "Carree";
      e3 = "Ni affine ni lineaire";
      stmt = "La fonction $f$ definie par $f(x) = " + cx(a2) + "$ est :";
      corr = "$f(x) = " + cx(a2) + "$ est de la forme $ax$ (avec $b = 0$) : $f$ est lineaire (donc affine).";
    } else {
      var inv = ri(rng, 2, 5);
      var b3 = ri(rng, -6, 6);
      while (b3 === 0) b3 = ri(rng, -6, 6);
      correct = "Ni affine ni lineaire";
      e1 = "Lineaire";
      e2 = "Affine mais pas lineaire";
      e3 = "Carree";
      var expr = pick(rng, [0, 1]) === 0 ? "$f(x) = \\dfrac{" + inv + "}{x}$" : "$f(x) = \\sqrt{x" + term(b3) + "}$";
      stmt = "La fonction $f$ definie par " + expr + " est :";
      corr = "Cette expression fait intervenir un inverse ou une racine, pas la forme $ax + b$ : $f$ n est ni affine ni lineaire.";
    }
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Reconnaitre une fonction affine", mental: true,
    openOk: false,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});
// === 103. Expression d une fonction affine (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 7) * pick(rng, [1, -1]);
  var x1 = ri(rng, -5, 5), d = ri(rng, 1, 4), b = ri(rng, -12, 12);
  var x2 = x1 + d;
  var v1 = a * x1 + b, v2 = a * x2 + b;
  var correct = "$f(x) = " + a + "x" + term(b) + "$";
  var e1 = "$f(x) = " + (-a) + "x" + term(b) + "$";
  var e2 = "$f(x) = " + a + "x" + term(-b) + "$";
  var e3 = "$f(x) = " + a + "x" + term(v1) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Expression depuis deux images", mental: true,
    statement: "$f$ est affine, $f(" + x1 + ")=" + v1 + "$ et $f(" + x2 + ")=" + v2 + "$. Alors :",
    stmtOpen: "$f$ est affine, $f(" + x1 + ")=" + v1 + "$ et $f(" + x2 + ")=" + v2 + "$. Determiner l expression de $f(x)$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Coefficient : $a=\\dfrac{" + (v2 < 0 ? "(" + v2 + ")" : "" + v2) + "-" + (v1 < 0 ? "(" + v1 + ")" : "" + v1) + "}{" + (x2 < 0 ? "(" + x2 + ")" : "" + x2) + "-" + (x1 < 0 ? "(" + x1 + ")" : "" + x1) + "}=\\dfrac{" + (v2 - v1) + "}{" + (x2 - x1) + "}=" + a + "$. Puis $" + a + "\\times " + (x1 < 0 ? "(" + x1 + ")" : "" + x1) + "+p=" + v1 + "$ donne $p=" + b + "$."
  };
});

// === 104. Sens de variation d une fonction affine (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9) * pick(rng, [1, -1]);
  var b = ri(rng, -9, 9);
  var correct = a > 0 ? "Croissante" : "Decroissante";
  var e1 = a > 0 ? "Decroissante" : "Croissante";
  var e2 = "Constante";
  var e3 = "On ne peut pas savoir";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Sens de variation", mental: true,
    statement: "Sur $\\mathbb{R}$, la fonction $f(x)=" + a + "x" + term(b) + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le coefficient $a=" + a + "$ est " + (a > 0 ? "positif" : "negatif") + " : la fonction est " + correct.toLowerCase() + "."
  };
});

// === 105. Plus grand entier verifiant une inegalite (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), k = ri(rng, 1, 9), r = ri(rng, 1, a - 1);
  var p = a * k + r;
  var correct = "" + k;
  var e1 = "" + (k + 1);
  var e2 = "" + (k - 1);
  var e3 = "" + (k + 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Plus grand entier", mental: true,
    statement: "Quel est le plus grand entier $n$ tel que $" + a + "n-" + p + "<0$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "L equation $" + a + "n=" + p + "$ donne $n=" + fracStr(p, a) + (a === 2 || a === 4 || a === 5 || a === 8 ? "=" + decT(p / a, 3) : "") + "$. Pour $" + a + "n-" + p + "<0$, il faut $n<" + (a === 2 || a === 4 || a === 5 || a === 8 ? decT(p / a, 3) : fracStr(p, a)) + "$ : le plus grand entier est $" + k + "$."
  };
});

// === 106. Sens de variation et comparaison (1ere) ===
T.push(function (rng) {
  var up = rng() < 0.5;
  var c1 = ri(rng, -5, 2), c2 = c1 + ri(rng, 4, 9);
  var u = ri(rng, c1, c2 - 1), v = ri(rng, u + 1, c2);
  var correct = up ? "$f(" + u + ")<f(" + v + ")$" : "$f(" + u + ")>f(" + v + ")$";
  var e1 = up ? "$f(" + u + ")>f(" + v + ")$" : "$f(" + u + ")<f(" + v + ")$";
  var e2 = "$f(" + u + ")=f(" + v + ")$";
  var e3 = "On ne peut pas savoir";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Etude graphique", subtype: "Variations et comparaison", mental: true,
    statement: "$f$ est strictement " + (up ? "croissante" : "decroissante") + " sur $[" + c1 + " ; " + c2 + "]$ et $" + u + "<" + v + "$. Alors :",
    stmtOpen: "$f$ est strictement " + (up ? "croissante" : "decroissante") + " sur $[" + c1 + " ; " + c2 + "]$ et $" + u + "<" + v + "$. Comparer $f(" + u + ")$ et $f(" + v + ")$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Une fonction " + (up ? "croissante conserve l ordre" : "decroissante renverse l ordre") + " : comme $" + u + "<" + v + "$, on a " + correct + "."
  };
});

// === 107. Tableau de signes vers solutions (1ere) ===
T.push(function (rng) {
  var kind = ri(rng, 0, 3);
  var svg, correct, e1, e2, e3, op, corr;
  if (rng() < 0.5) {
    var r = ri(rng, -8, 8);
    while (r === 0) r = ri(rng, -8, 8);
    var negLeft = rng() < 0.5;
    svg = svgSignTable(rng, r, null, negLeft);
    var leftO = "$]-\\infty ; " + r + "[$", leftC = "$]-\\infty ; " + r + "]$";
    var rightO = "$]" + r + " ; +\\infty[$", rightC = "$[" + r + " ; +\\infty[$";
    var negO = negLeft ? leftO : rightO, negC = negLeft ? leftC : rightC;
    var posO = negLeft ? rightO : leftO, posC = negLeft ? rightC : leftC;
    var cote;
    if (kind === 0) { op = "<"; correct = negO; e1 = negC; e2 = posO; e3 = "$x=" + r + "$"; cote = "negatif " + (negLeft ? "a gauche" : "a droite") + " de $x=" + r + "$"; }
    else if (kind === 1) { op = "\\le"; correct = negC; e1 = negO; e2 = posC; e3 = "$x=" + r + "$"; cote = "negatif " + (negLeft ? "a gauche" : "a droite") + " de $x=" + r + "$"; }
    else if (kind === 2) { op = ">"; correct = posO; e1 = posC; e2 = negO; e3 = "$x=" + r + "$"; cote = "positif " + (negLeft ? "a droite" : "a gauche") + " de $x=" + r + "$"; }
    else { op = "\\ge"; correct = posC; e1 = posO; e2 = negC; e3 = "$x=" + r + "$"; cote = "positif " + (negLeft ? "a droite" : "a gauche") + " de $x=" + r + "$"; }
    corr = "Le tableau indique que $f(x)$ est " + cote + " : les solutions de $f(x)" + op + "0$ sont " + correct + ".";
  } else {
    var a = ri(rng, -9, 2), b = a + ri(rng, 2, 9);
    svg = svgSignTable(rng, a, b, true);
    var inOpen = "$]" + a + " ; " + b + "[$";
    var inClosed = "$[" + a + " ; " + b + "]$";
    var outOpen = "$]-\\infty ; " + a + "[\\ \\cup\\ ]" + b + " ; +\\infty[$";
    var outClosed = "$]-\\infty ; " + a + "]\\ \\cup\\ [" + b + " ; +\\infty[$";
    var zone, bornes;
    if (kind === 0) { op = "<"; correct = inOpen; e1 = inClosed; e2 = outOpen; e3 = outClosed; zone = "negatif sur $]" + a + " ; " + b + "[$"; bornes = "bornes ouvertes : inegalite stricte"; }
    else if (kind === 1) { op = "\\le"; correct = inClosed; e1 = inOpen; e2 = outClosed; e3 = outOpen; zone = "negatif sur $[" + a + " ; " + b + "]$"; bornes = "bornes fermees : inegalite large"; }
    else if (kind === 2) { op = ">"; correct = outOpen; e1 = outClosed; e2 = inOpen; e3 = inClosed; zone = "positif a l exterieur de $]" + a + " ; " + b + "[$"; bornes = "bornes ouvertes : inegalite stricte"; }
    else { op = "\\ge"; correct = outClosed; e1 = outOpen; e2 = inClosed; e3 = inOpen; zone = "positif a l exterieur de $[" + a + " ; " + b + "]$"; bornes = "bornes fermees : inegalite large"; }
    corr = "Sur le tableau, $f(x)$ est " + zone + " : les solutions de $f(x)" + op + "0$ sont " + correct + " (" + bornes + ").";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Etude graphique", subtype: "Signes et solutions", mental: true,
    statement: svg + "D apres ce tableau de signes, l ensemble des solutions de $f(x)" + op + "0$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 108. Interpreter un maximum (1ere) ===
T.push(function (rng) {
  var M = ri(rng, 2, 15), xm = ri(rng, -9, 9);
  var correct = "Pour tout $x$, $f(x)\\le " + M + "$";
  var e1 = "Pour tout $x$, $f(x)\\ge " + M + "$";
  var e2 = "$f(" + xm + ")=0$";
  var e3 = "Le minimum de $f$ vaut " + M;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Etude graphique", subtype: "Maximum d une fonction", mental: true,
    openOk: false,
    statement: "$f$ atteint son maximum $" + M + "$ en $x=" + xm + "$. Alors :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le maximum est la plus grande valeur atteinte : pour tout $x$, $f(x)\\le " + M + "$, avec egalite en $x=" + xm + "$."
  };
});

// === 109. Moyenne ponderee (2nde/1ere) ===
T.push(function (rng) {
  var c1 = ri(rng, 1, 4), c2 = ri(rng, 1, 4), c3 = ri(rng, 1, 4);
  var n1 = ri(rng, 0, 20), n2 = ri(rng, 0, 20);
  var M = ri(rng, 2, 18);
  var num = M * (c1 + c2 + c3) - c1 * n1 - c2 * n2;
  if (num % c3 !== 0) return null;
  var n3 = num / c3;
  if (n3 < 0 || n3 > 20) return null; if (M === n1 || M === n2 || M === n3) return null;
  var correct = "" + M;
  var e1 = decT((n1 + n2 + n3) / 3, 2);
  var e2 = "" + (M + 1);
  var e3 = "" + (M - 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Moyenne ponderee", mental: true,
    statement: "Notes : " + n1 + " (coefficient " + c1 + "), " + n2 + " (coefficient " + c2 + ") et " + n3 + " (coefficient " + c3 + "). La moyenne ponderee est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + c1 + "\\times " + n1 + "+" + c2 + "\\times " + n2 + "+" + c3 + "\\times " + n3 + "}{" + (c1 + c2 + c3) + "}=\\dfrac{" + (c1 * n1) + "+" + (c2 * n2) + "+" + (c3 * n3) + "}{" + (c1 + c2 + c3) + "}=" + M + "$."
  };
});

// === 110. Valeur manquante connaissant la moyenne (2nde/1ere) ===
T.push(function (rng) {
  var v1 = ri(rng, 0, 30), v2 = ri(rng, 0, 30), M = ri(rng, 1, 20);
  var x = 3 * M - v1 - v2;
  if (x < 0 || x > 30) return null;
  var correct = "" + x;
  var e1 = "" + (M + v1 + v2);
  var e2 = "" + Math.round((M + v1 + v2) / 3);
  var e3 = "" + (x + 3);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Valeur manquante", mental: true,
    statement: "La moyenne de " + v1 + ", " + v2 + " et $x$ est " + M + ". Alors $x=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La somme doit valoir $3\\times " + M + "=" + (3 * M) + "$, donc $x=" + (3 * M) + "-(" + v1 + "+" + v2 + ")=" + x + "$."
  };
});

// === 111. Rang de la mediane (2nde/1ere) ===
T.push(function (rng) {
  var N = pick(rng, [11, 21, 31, 41, 51, 67, 91, 101, 121]);
  var correct = "" + ((N + 1) / 2);
  var e1 = "" + ((N + 1) / 2 + 1);
  var e2 = "" + ((N - 1) / 2);
  var e3 = "" + N;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Rang de la mediane", mental: true,
    statement: "Une serie statistique compte " + N + " valeurs. Apres tri, la mediane est la valeur de rang :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Effectif impair : la mediane est la $\\dfrac{" + N + "+1}{2}=" + ((N + 1) / 2) + "$e valeur."
  };
});

// === 112. Frequence d une valeur (2nde/1ere) ===
T.push(function (rng) {
  var g = ri(rng, 2, 12), p = ri(rng, 1, 11), q = ri(rng, 2, 12);
  while (q <= p || gcd(p, q) !== 1) q = ri(rng, 2, 12);
  var n = g * p, N = g * q;
  var correct = "$" + fracStr(n, N) + "$";
  var e1 = "$" + fracStr(N - n, N) + "$";
  var e2 = "$" + fracStr(q, p) + "$";
  var e3 = "" + Math.round(n / N * 100) + " %";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Frequence", mental: true,
    statement: "Une valeur apparait " + n + " fois dans une serie de " + N + " valeurs. Sa frequence est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + n + "}{" + N + "}=\\dfrac{" + p + "}{" + q + "}$ apres simplification par " + g + "."
  };
});

// === 113. Angle d un secteur (2nde/1ere) ===
T.push(function (rng) {
  var semi = rng() < 0.5;
  var tot = semi ? 180 : 360;
  var N = semi ? pick(rng, [20, 30, 36, 60, 90]) : pick(rng, [20, 24, 30, 36, 40, 60, 72, 90, 120]);
  var n = ri(rng, Math.ceil(N / 6), Math.floor(N / 3));
  var rest = N - n;
  var cap = Math.floor(5 * N / 12);
  var lo = Math.max(1, rest - cap), hi = Math.min(rest - 1, cap);
  if (lo > hi) return null;
  var r1 = ri(rng, lo, hi);
  var r2 = rest - r1;
  if (r1 === n || r2 === n) return null;
  var angle = n * tot / N;
  var svg = svgPie(["" + n, "" + r1, "" + r2], [angle, r1 * tot / N, r2 * tot / N], tot, true);
  var correct = "$" + angle + "^{\\circ}$";
  var e1 = "$" + Math.round(n * 100 / N) + "^{\\circ}$";
  var e2 = "$" + (angle * 2) + "^{\\circ}$";
  var e3 = "$" + Math.round(angle / 2) + "^{\\circ}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Angle d un secteur", mental: true,
    statement: svg + (semi ? "Le diagramme semi-circulaire represente les " : "Le diagramme circulaire represente les ") + N + " eleves d un groupe. Dans chaque secteur figure l effectif correspondant. Quel est l angle du secteur qui represente " + n + " eleves ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Proportionnalite : $\\dfrac{" + n + "}{" + N + "}\\times " + tot + "=" + angle + "^{\\circ}$" + (semi ? " (un diagramme semi-circulaire totalise $180^{\\circ}$)" : "") + "."
  };
});
// === 114. Effectif total depuis un secteur (2nde/1ere) ===
T.push(function (rng) {
  var total = pick(rng, [24, 30, 36, 40, 45, 60, 72, 90]);
  var k = 360 / total;
  var mMin = Math.max(2, Math.ceil(30 / k));
  var mMax = Math.min(Math.floor(150 / k), total - 3);
  if (mMax < mMin) return null;
  var m = ri(rng, mMin, mMax);
  var angle = k * m;
  var rest = total - m;
  var r1 = ri(rng, 1, rest - 1);
  var r2 = rest - r1;
  while (k * r1 > 170 || k * r2 > 170) { r1 = ri(rng, 1, rest - 1); r2 = rest - r1; }
  var svg = svgPie(["A", "B", "C"], [angle, k * r1, k * r2], 360);
  var correct = "" + total;
  var e1 = "" + (m * 2);
  var e2 = "" + Math.round(m * 180 / angle);
  var e3 = "" + (m + r1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Effectif total depuis un secteur", mental: true,
    statement: svg + "Le diagramme circulaire represente les eleves d un groupe. Le secteur $A$ mesure $" + angle + "^{\\circ}$ et represente $" + m + "$ eleves. L effectif total du groupe est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le secteur $A$ represente $\\dfrac{" + angle + "}{360}$ du total : $total = " + m + "\\times\\dfrac{360}{" + angle + "}=" + total + "$ eleves."
  };
});

// === 115. Quartiles et boite (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 1);
  if (v === 0) {
    var xmax = pick(rng, [20, 30]);
    var step = xmax === 20 ? pick(rng, [1, 2]) : 2;
    var ei = ri(rng, 2, 10);
    var q1 = ri(rng, 1, xmax - ei - 2);
    var q3 = q1 + ei;
    var med = ri(rng, q1 + 1, q3 - 1);
    var vmin = q1 - ri(rng, 1, q1);
    var vmax = q3 + ri(rng, 1, xmax - q3);
    var correct = "" + ei;
    var e1 = "" + (vmax - vmin);
    var e2 = "" + (q3 + q1);
    var e3 = "" + (med - q1);
    if (hasDup(correct, e1, e2, e3)) return null;
    var ch = buildChoices(rng, correct, e1, e2, e3);
    var niv0 = pickNiv(rng);
    return {
      niveau: niv0, theme: "Lire des donnees", subtype: "Ecart interquartile", mental: true,
      statement: svgBox(vmin, q1, med, q3, vmax, xmax, step) + "L ecart interquartile de la serie statistique representee vaut :",
      options: ch.options, correctIndex: ch.correctIndex,
      correction: "On lit sur l axe $Q_1=" + q1 + "$ et $Q_3=" + q3 + "$ ; l ecart interquartile vaut $Q_3-Q_1=" + q3 + "-" + q1 + "=" + ei + "$."
    };
  }
  var vk = ri(rng, 0, 2);
  var ch2, lbl2, corr2;
  if (vk === 0) {
    ch2 = buildChoices(rng, "Environ 50 %", "Environ 25 %", "Environ 75 %", "Environ 100 %");
    lbl2 = "entre $Q_1$ et $Q_3$";
    corr2 = "Par definition, environ 50 % des valeurs sont entre $Q_1$ et $Q_3$ (25 % avant $Q_1$, 25 % apres $Q_3$).";
  } else if (vk === 1) {
    ch2 = buildChoices(rng, "Environ 25 %", "Environ 50 %", "Environ 75 %", "Environ 100 %");
    lbl2 = "en dessous de $Q_1$";
    corr2 = "Environ 25 % des valeurs sont en dessous de $Q_1$ (la boite couvre environ 50 % des valeurs, de $Q_1$ a $Q_3$).";
  } else {
    ch2 = buildChoices(rng, "Environ 25 %", "Environ 50 %", "Environ 75 %", "Environ 100 %");
    lbl2 = "au dessus de $Q_3$";
    corr2 = "Environ 25 % des valeurs sont au dessus de $Q_3$ (la boite couvre environ 50 % des valeurs, de $Q_1$ a $Q_3$).";
  }
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Lecture des quartiles", mental: true,
    statement: "Dans une serie statistique, environ quel pourcentage des valeurs se situe " + lbl2 + " ?",
    openAlt: [(ch2.options[ch2.correctIndex] + "").replace("Environ ", "")],
    options: ch2.options, correctIndex: ch2.correctIndex,
    correction: corr2
  };
});

// === 116. Completer une loi de probabilite (2nde/1ere) ===
T.push(function (rng) {
  var steps = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45];
  var p1 = pick(rng, steps), p2 = pick(rng, steps), p3 = pick(rng, steps);
  var s = p1 + p2 + p3;
  var x = Math.round((1 - s) * 100) / 100;
  if (x < 0.05) return null;
  var correct = decT(x, 2);
  var e1 = decT(Math.round(s * 100) / 100, 2);
  var e2 = decT(Math.round((x + 0.05) * 100) / 100, 2);
  var e3 = decT(Math.round((x - 0.05) * 100) / 100, 2);
  if (x - 0.05 < 0) e3 = decT(Math.round((x + 0.1) * 100) / 100, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Completer une loi", mental: true,
    statement: "Une loi de probabilite donne $" + decT(p1, 2) + "$, $" + decT(p2, 2) + "$, $" + decT(p3, 2) + "$ et $x$. La valeur de $x$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La somme des probabilites vaut 1 : $x=1-(" + decT(p1, 2) + "+" + decT(p2, 2) + "+" + decT(p3, 2) + ")=" + correct + "$."
  };
});

// === 117. Somme de deux des (2nde/1ere) ===
T.push(function (rng) {
  var s = ri(rng, 2, 12);
  var count = 6 - Math.abs(s - 7);
  var correct = "$" + fracStr(count, 36) + "$";
  var e1 = "$" + fracStr(count + 1, 36) + "$";
  var e2 = "$" + fracStr(count === 1 ? 2 : count - 1, 36) + "$";
  var e3 = "$" + fracStr(ri(rng, 1, 5), 36) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Somme de deux des", mental: true,
    statement: "On lance deux des a six faces. La probabilite que la somme des deux des vaille " + s + " est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Il y a " + count + (count > 1 ? " couples" : " couple") + " donnant " + s + " sur 36 issues equiprobables : $" + fracStr(count, 36) + "$."
  };
});

// tableau croise d effectifs (sport / musique) : rendu HTML inline (cartes, projection, export PNG)
function crossTab(a, b, c, d) {
  var N = a + b + c + d;
  var cs = "border:1px solid #94a3b8;padding:1px 8px;text-align:center;";
  var hd = cs + "background:#e2e8f0;font-weight:bold;color:#0f172a";
  var s = "";
  s += "<table style='border-collapse:collapse;margin:6px auto'>";
  s += "<tr><td style='" + hd + "'></td><td style='" + hd + "'>Musique</td><td style='" + hd + "'>Pas de musique</td><td style='" + hd + "'>Total</td></tr>";
  s += "<tr><td style='" + cs + "font-weight:bold'>Sport</td><td style='" + cs + "'>" + a + "</td><td style='" + cs + "'>" + b + "</td><td style='" + cs + "'>" + (a + b) + "</td></tr>";
  s += "<tr><td style='" + cs + "font-weight:bold'>Pas de sport</td><td style='" + cs + "'>" + c + "</td><td style='" + cs + "'>" + d + "</td><td style='" + cs + "'>" + (c + d) + "</td></tr>";
  s += "<tr><td style='" + hd + "'>Total</td><td style='" + cs + "'>" + (a + c) + "</td><td style='" + cs + "'>" + (b + d) + "</td><td style='" + cs + "'>" + N + "</td></tr>";
  s += "</table>";
  return s;
}
// === 118. Tableau croise et intersection (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 12), b = ri(rng, 1, 12), c = ri(rng, 1, 12), d = ri(rng, 1, 12);
  var N = a + b + c + d;
  var correct = "$" + fracStr(a, N) + "$";
  var e1 = "$" + fracStr(a + b, N) + "$";
  var e2 = "$" + fracStr(a + c, N) + "$";
  var e3 = "$" + fracStr(a, a + b) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Intersection et tableau croise", mental: true,
    statement: "Dans un groupe de " + N + " personnes : " + crossTab(a, b, c, d) + "On choisit une personne au hasard dans ce groupe. La probabilite que cette personne fasse du sport ET de la musique est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Les personnes qui font du sport ET de la musique sont au nombre de " + a + " : $P=\\dfrac{" + a + "}{" + N + "}" + (gcd(a, N) > 1 ? "=\\dfrac{" + (a / gcd(a, N)) + "}{" + (N / gcd(a, N)) + "}" : "") + "$."
  };
});

// === 119. Intersection et probabilite conditionnelle (1ere) ===
T.push(function (rng) {
  var p1 = ri(rng, 1, 9) / 10;
  var p2 = ri(rng, 1, 19) / 20;
  var correct = decT(Math.round(p1 * p2 * 1000) / 1000, 3);
  var e1 = decT(Math.round((p1 + p2) * 100) / 100, 2);
  var e2 = decT(Math.round(p1 * (1 - p2) * 1000) / 1000, 3);
  var e3 = decT(Math.round((p1 * p2 + 0.05) * 1000) / 1000, 3);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Intersection et conditionnelle", mental: true,
    statement: "$P(A)=" + decT(p1, 2) + "$ et $P_A(B)=" + decT(p2, 2) + "$. Alors $P(A\\cap B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$P(A\\cap B)=P(A)\\times P_A(B)=" + decT(p1, 2) + "\\times " + decT(p2, 2) + "=" + correct + "$."
  };
});

// === 120. Conditionnelle depuis les effectifs (1ere) ===
T.push(function (rng) {
  var q = ri(rng, 2, 5), p = ri(rng, 1, q - 1);
  var v = ri(rng, 2, 4), u = ri(rng, 1, v - 1);
  var correct = "$" + fracStr(u, v) + "$";
  var e1 = "$\\dfrac{" + (p * u) + "}{" + (q * v) + "}$";
  var e2 = "$" + fracStr(v, u) + "$";
  var e3 = "$" + fracStr(u + 1, v) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Calculer une conditionnelle", mental: true,
    statement: "$P(A)=\\dfrac{" + p + "}{" + q + "}$ et $P(A\\cap B)=\\dfrac{" + (p * u) + "}{" + (q * v) + "}$. Alors $P_A(B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$P_A(B)=\\dfrac{P(A\\cap B)}{P(A)}=\\dfrac{" + (p * u) + "}{" + (q * v) + "}" + (p === 1 ? "\\times " + q : "\\times\\dfrac{" + q + "}{" + p + "}") + "=\\dfrac{" + u + "}{" + v + "}$."
  };
});

// === 121. Partition et arbre pondere (1ere) ===
T.push(function (rng) {
  var p1 = ri(rng, 2, 8) / 10;
  var p2 = ri(rng, 1, 19) / 20;
  var p3 = ri(rng, 1, 19) / 20;
  var val = p1 * p2 + (1 - p1) * p3;
  var correct = decT(Math.round(val * 1000) / 1000, 3);
  var e1 = decT(Math.round(p1 * p2 * 1000) / 1000, 3);
  var e2 = decT(Math.round((p1 * p2 + (1 - p1) * (1 - p3)) * 1000) / 1000, 3);
  var e3 = decT(Math.round((p2 + p3) * 100) / 100, 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Partition (arbre)", mental: true,
    statement: "Un arbre de probabilites indique $P(A)=" + decT(p1, 2) + "$, $P_A(B)=" + decT(p2, 2) + "$ et $P_{\\overline{A}}(B)=" + decT(p3, 2) + "$. Alors $P(B)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On ajoute les chemins : $P(B)=P(A\\cap B)+P(\\overline{A}\\cap B)=" + decT(p1, 2) + "\\times " + decT(p2, 2) + "+" + decT(1 - p1, 2) + "\\times " + decT(p3, 2) + "=" + correct + "$."
  };
});

// === 122. Tirage sans remise (1ere) ===
T.push(function (rng) {
  var r = ri(rng, 2, 5), n = ri(rng, 1, 5);
  var correct = "$" + fracStr(r - 1, r + n - 1) + "$";
  var e1 = "$" + fracStr(r, r + n) + "$";
  var e2 = "$" + fracStr(r - 1, r + n) + "$";
  var e3 = "$" + fracStr(r, r + n - 1) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Tirage sans remise", mental: true,
    statement: "Une urne contient " + r + " boules rouges et " + n + (n > 1 ? " boules noires" : " boule noire") + ". On tire deux boules sans remise. Sachant que la premiere est rouge, la probabilite que la deuxieme soit rouge est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Apres le premier tirage, il reste " + (r - 1) + (r - 1 > 1 ? " boules rouges" : " boule rouge") + " sur " + (r + n - 1) + " boules : $P=\\dfrac{" + (r - 1) + "}{" + (r + n - 1) + "}$."
  };
});

// === 123. Situer un nombre (2nde/1ere) ===
T.push(function (rng) {
  var m = ri(rng, 1, 9), k = ri(rng, 1, 3), neg = rng() < 0.5;
  var v = m * Math.pow(10, -k) * (neg ? -1 : 1);
  var correct = (k === 1 ? (neg ? "entre -1 et -0,1" : "entre 0,1 et 1") : (neg ? "entre -0,1 et 0" : "entre 0 et 0,1"));
  var opts = ["entre 0 et 0,1", "entre 0,1 et 1", "entre -0,1 et 0", "entre -1 et -0,1"];
  var so = shuf(rng, opts);
  var ci = -1;
  for (var i = 0; i < so.length; i++) { if (so[i] === correct) { ci = i; break; } }
  var niv = pickNiv(rng);
  var dist = decT(m * Math.pow(10, -k), k + 1);
  var corr;
  if (!neg && k === 1) corr = "$" + decT(v, k + 1) + "$ est positif et superieur a 0,1 (et inferieur a 1) : il est donc " + correct + ".";
  else if (neg && k === 1) corr = "$" + decT(v, k + 1) + "$ est negatif : il est inferieur a 0. Sa distance a zero vaut " + dist + ", superieure a 0,1 : il est donc " + correct + ".";
  else if (!neg) corr = "$" + decT(v, k + 1) + "$ est positif et inferieur a 0,1 : il est donc " + correct + ".";
  else corr = "$" + decT(v, k + 1) + "$ est negatif : sa distance a zero vaut " + dist + ", inferieure a 0,1 : il est donc " + correct + ".";
  return {
    niveau: niv, theme: "Reperage", subtype: "Situer un nombre", mental: true,
    openOk: false,
    statement: "Le nombre $" + decT(v, k + 1) + "$ se situe :",
    options: so, correctIndex: ci,
    correction: corr
  };
});

// === 124. Coordonnees d un point (2nde/1ere) ===
T.push(function (rng) {
  var x = ri(rng, -3, 3), y = ri(rng, -3, 3);
  while (x === 0 || y === 0 || x === y || x === -y) { x = ri(rng, -3, 3); y = ri(rng, -3, 3); }
  var c = svgCtx(-4, 4, -4, 4);
  var lbl = "<text x='" + svgPX(c, x) + "' y='" + (svgPY(c, y) - 12) + "' font-size='16' fill='#dc2626' text-anchor='middle'>M</text>";
  var svg = svgGraph(c, svgPoint(c, x, y) + lbl);
  var mode = ri(rng, 0, 3);
  var correct, e1, e2, e3, stmt, corr;
  if (mode === 0) {
    correct = "(" + x + " ; " + y + ")";
    e1 = "(" + y + " ; " + x + ")";
    e2 = "(" + (-x) + " ; " + (-y) + ")";
    e3 = "(" + (-y) + " ; " + x + ")";
    stmt = svg + "Quelles sont les coordonnees du point $M$ ?";
    corr = "On lit l abscisse sur l axe horizontal et l ordonnee sur l axe vertical : $M(" + x + " ; " + y + ")$.";
  } else if (mode === 1) {
    correct = "" + x;
    e1 = "" + y;
    e2 = "" + (-x);
    e3 = "" + (-y);
    stmt = svg + "Quelle est l abscisse du point $M$ ?";
    corr = "L abscisse est la position horizontale, lue sur l axe des abscisses : " + x + ".";
  } else if (mode === 3) {
    var xo = pick(rng, [-2, -1, 1, 2]);
    var yo = pick(rng, [-2, -1, 1, 2]);
    var px = ri(rng, -3, 3), py = ri(rng, -3, 3);
    var dx = px - xo, dy = py - yo;
    while (dx === 0 || dy === 0 || dx === dy || dx === -dy) { px = ri(rng, -3, 3); py = ri(rng, -3, 3); dx = px - xo; dy = py - yo; }
    var c2 = svgCtx(-4, 4, -4, 4);
    var lbl2 = "<text x='" + svgPX(c2, px) + "' y='" + (svgPY(c2, py) - 12) + "' font-size='16' fill='#dc2626' text-anchor='middle'>M</text>";
    var svg2 = svgRepere(c2, xo, yo, svgPoint(c2, px, py) + lbl2);
    correct = "(" + dx + " ; " + dy + ")";
    e1 = "(" + dy + " ; " + dx + ")";
    e2 = "(" + (-dx) + " ; " + dy + ")";
    e3 = "(" + px + " ; " + py + ")";
    stmt = svg2 + "Dans le repere $(L ; I, J)$, les coordonnees du point $M$ sont :";
    corr = "L origine du repere est $L$ ; $I$ marque l unite horizontale et $J$ l unite verticale. Depuis $L$, on avance de $" + dx + "$ horizontalement puis de $" + dy + "$ verticalement : $M(" + dx + " ; " + dy + ")$.";
  } else {
    correct = "" + y;
    e1 = "" + x;
    e2 = "" + (-y);
    e3 = "" + (-x);
    stmt = svg + "Quelle est l ordonnee du point $M$ ?";
    corr = "L ordonnee est la position verticale, lue sur l axe des ordonnees : " + y + ".";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Reperage", subtype: "Coordonnees d un point", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});
// === 125. Abscisse et graduation (2nde/1ere) ===
T.push(function (rng) {
  var pas = pick(rng, [0.2, 0.25, 0.5]);
  var n = Math.round(1 / pas);
  var nu = ri(rng, 2, 3);
  var a = ri(rng, 1, 20);
  var i = ri(rng, 1, nu * n - 1);
  while (i % n === 0) i = ri(rng, 1, nu * n - 1);
  var x = Math.round((a + i * pas) * 100) / 100;
  var correct = decT(x, 2);
  var e1 = "" + (a + i);
  var e2 = decT(Math.round((a + (i - 1) * pas) * 100) / 100, 2);
  var e3 = decT(Math.round((a + (i + 1) * pas) * 100) / 100, 2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Reperage", subtype: "Abscisse et graduation", mental: true,
    statement: svgAxeGrad(a, nu, i, pas) + "Quelle est l abscisse du point $M$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Chaque graduation vaut " + decT(pas, 2) + " et $M$ est place " + i + " graduation" + (i > 1 ? "s" : "") + " apres " + a + " : $x_M=" + a + "+" + i + "\\times " + decT(pas, 2) + "=" + correct + "$."
  };
});
// === 214. Lire une abscisse sur une droite graduee (2nde/1ere) ===
T.push(function (rng) {
  var pas = pick(rng, [0.1, 0.2, 0.25, 0.5]);
  var n = Math.round(1 / pas);
  var a = ri(rng, 1, 20);
  var i = ri(rng, 1, n - 1);
  var x = Math.round((a + i * pas) * 100) / 100;
  var correct = decT(x, 2);
  var e1 = decT(Math.floor(x * 10 + 0.000001) / 10, 2);
  if (e1 === correct) e1 = decT(a + (i + 1) * pas, 2);
  var e2 = decT(a + pas, 2);
  if (e2 === correct) e2 = decT(a + (i - 1) * pas, 2);
  var e3 = decT(a + 1 + pas, 2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Reperage", subtype: "Lire une abscisse (droite graduee)", mental: true,
    statement: svgDroite(a, i, pas) + "Le point $M$ a pour abscisse :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Entre " + a + " et " + (a + 1) + " il y a " + n + " graduations, chacune vaut " + decT(pas, 2) + " ; $M$ est " + i + " graduation" + (i > 1 ? "s" : "") + " apres " + a + ", donc $x_M=" + a + "+" + i + "\\times " + decT(pas, 2) + "=" + correct + "$."
  };
});

// === 126. Perimetre d un rectangle (2nde/1ere) ===
T.push(function (rng) {
  var L = ri(rng, 3, 20), l = ri(rng, 2, 15);
  if (l >= L) L = l + 1;
  var correct = "" + (2 * (L + l));
  var e1 = "" + (L + l);
  var e2 = "" + (L * l);
  var e3 = "" + (2 * L + l);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Perimetre d un rectangle", mental: true,
    statement: "Un rectangle mesure " + L + " cm sur " + l + " cm. Son perimetre vaut, en cm :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$P=2\\times(" + L + "+" + l + ")=2\\times " + (L + l) + "=" + (2 * (L + l)) + "$ cm."
  };
});

// === 127. Aire d un triangle (2nde/1ere) ===
T.push(function (rng) {
  var b = pick(rng, [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]), h = ri(rng, 2, 12);
  var A = b * h / 2; if (A === b) return null;
  var correct = "" + A;
  var e1 = "" + (b * h);
  var e2 = "" + (b + h);
  var e3 = "" + (A + 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Aire d un triangle", mental: true,
    statement: "Un triangle a pour base " + b + " cm et pour hauteur " + h + " cm. Son aire vaut, en cm$^2$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$A=\\dfrac{b\\times h}{2}=\\dfrac{" + b + "\\times " + h + "}{2}=" + A + "$ cm$^2$."
  };
});

// === 128. Aire d un disque (2nde/1ere) ===
T.push(function (rng) {
  var r = ri(rng, 3, 9);
  var correct = "$" + (r * r) + "\\pi$ cm$^2$";
  var e1 = "$" + (2 * r) + "\\pi$ cm$^2$";
  var e2 = "$" + (r * r + r) + "\\pi$ cm$^2$";
  var e3 = "$" + (2 * r * r) + "\\pi$ cm$^2$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Aire d un disque", mental: true,
    statement: "Un disque a pour rayon " + r + " cm. Son aire exacte vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$A=\\pi r^{2}=" + r + "^{2}\\pi=" + (r * r) + "\\pi$ cm$^2$."
  };
});

// === 129. Volume d un cylindre (2nde/1ere) ===
T.push(function (rng) {
  var r = ri(rng, 2, 5), h = ri(rng, 2, 12);
  var correct = "$" + (r * r * h) + "\\pi$ cm$^3$";
  var e1 = "$" + (2 * r * h) + "\\pi$ cm$^3$";
  var e2 = "$" + (r * r + h) + "\\pi$ cm$^3$";
  var e3 = "$" + (r * r * h * 2) + "\\pi$ cm$^3$"; if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d un cylindre", mental: true,
    statement: "Un cylindre a pour rayon " + r + " cm et pour hauteur " + h + " cm. Son volume exact vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$V=\\pi r^2 h=" + (r * r) + "\\times " + h + "\\times\\pi=" + (r * r * h) + "\\pi$ cm$^3$."
  };
});

// === 130. Cote d un carre connaissant son perimetre (2nde/1ere) ===
T.push(function (rng) {
  var c = ri(rng, 3, 25);
  var P = 4 * c;
  var correct = "" + c;
  var e1 = "" + (P / 2);
  var e2 = "" + (P - 4);
  var e3 = "" + (c + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Cote d un carre", mental: true,
    statement: "Un carre a pour perimetre " + P + " cm. Son cote mesure, en cm :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$c=\\dfrac{P}{4}=\\dfrac{" + P + "}{4}=" + c + "$ cm."
  };
});

// === 131. Longueur d un rectangle connaissant son perimetre (2nde/1ere) ===
T.push(function (rng) {
  var l = ri(rng, 2, 9), L = l + ri(rng, 1, 6);
  var P = 2 * (L + l);
  var correct = "" + L;
  var e1 = "" + (P - 2 * l);
  var e2 = "" + (P / 2 + l);
  var e3 = "" + (P - l);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Longueur d un rectangle", mental: true,
    statement: "Un rectangle a pour perimetre " + P + " cm et pour largeur " + l + " cm. Sa longueur mesure, en cm :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Demi-perimetre : $" + (P / 2) + "$. Longueur : $" + (P / 2) + "-" + l + "=" + L + "$ cm."
  };
});

// === 132. Pythagore : troisieme cote (2nde/1ere) ===
T.push(function (rng) {
  var tri = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [7, 24, 25], [15, 20, 25], [10, 24, 26], [20, 21, 29]]);
  var hyp = tri[2], a = tri[0], b = tri[1];
  var correct = "" + b;
  var e1 = "" + (hyp - a);
  var e2 = "" + Math.round(Math.sqrt(hyp * hyp + a * a));
  var e3 = "" + (b + 1);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Pythagore : troisieme cote", mental: true,
    statement: "Un triangle rectangle a pour hypotenuse " + hyp + " cm et pour cote de l angle droit " + a + " cm. Le troisieme cote mesure, en cm :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pythagore : $" + hyp + "^{2}-" + a + "^{2}=" + (hyp * hyp) + "-" + (a * a) + "=" + (b * b) + "$, donc le troisieme cote mesure $\\sqrt{" + (b * b) + "}=" + b + "$ cm."
  };
});

// === 133. Thales : longueur manquante (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 8), k = ri(rng, 2, 5), j = ri(rng, 1, 5);
  var b = a * k, m = k * j, BC = m * k;
  var correct = "" + BC;
  var e1 = "" + (m + k);
  var e2 = "" + j;
  var e3 = "" + (BC + 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Thales : longueur manquante", mental: true,
    statement: svgThales(a, b, m, rng() < 0.5) + "Les droites $(MN)$ et $(BC)$ sont paralleles. La longueur $BC$ vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{MN}{BC}=\\dfrac{AM}{AB}$, donc $BC=MN\\times\\dfrac{AB}{AM}=" + m + "\\times\\dfrac{" + b + "}{" + a + "}=" + BC + "$."
  };
});

// === 134. Rapport trigonometrique (2nde/1ere) ===
T.push(function (rng) {
  var tri = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]]);
  var h = tri[0], v = tri[1], hyp = tri[2];
  var atB = rng() < 0.5;
  // le grand cote de l angle droit a l horizontale : figure plus large que haute
  if (v > h) { var tv = h; h = v; v = tv; atB = !atB; }
  var opp = atB ? v : h;
  var adj = atB ? h : v;
  var kase = ri(rng, 0, 2);
  var correct, e1, e2, e3, fn, corr;
  if (kase === 0) {
    fn = "\\sin";
    correct = "$" + fracStr(opp, hyp) + "$";
    e1 = "$" + fracStr(adj, hyp) + "$";
    e2 = "$" + fracStr(opp, adj) + "$";
    e3 = "$" + fracStr(hyp, opp) + "$";
    corr = "Pour l angle $\\alpha$, le cote oppose mesure " + opp + " et le cote adjacent " + adj + " (hypotenuse " + hyp + "), donc $\\sin(\\alpha)=\\dfrac{" + opp + "}{" + hyp + "}" + (gcd(opp, hyp) > 1 ? "=" + fracStr(opp, hyp) : "") + "$.";
  } else if (kase === 1) {
    fn = "\\cos";
    correct = "$" + fracStr(adj, hyp) + "$";
    e1 = "$" + fracStr(opp, hyp) + "$";
    e2 = "$" + fracStr(adj, opp) + "$";
    e3 = "$" + fracStr(hyp, adj) + "$";
    corr = "Pour l angle $\\alpha$, le cote adjacent mesure " + adj + " et le cote oppose " + opp + " (hypotenuse " + hyp + "), donc $\\cos(\\alpha)=\\dfrac{" + adj + "}{" + hyp + "}" + (gcd(adj, hyp) > 1 ? "=" + fracStr(adj, hyp) : "") + "$.";
  } else {
    fn = "\\tan";
    correct = "$" + fracStr(opp, adj) + "$";
    e1 = "$" + fracStr(adj, opp) + "$";
    e2 = "$" + fracStr(opp, hyp) + "$";
    e3 = "$" + fracStr(adj, hyp) + "$";
    corr = "Pour l angle $\\alpha$, le cote oppose mesure " + opp + " et le cote adjacent " + adj + ", donc $\\tan(\\alpha)=\\dfrac{" + opp + "}{" + adj + "}" + (gcd(opp, adj) > 1 ? "=" + fracStr(opp, adj) : "") + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Rapport trigonometrique", mental: true,
    statement: svgTri(h, v, atB) + "Alors $" + fn + "(\\alpha)=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 135. Angle remarquable (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 3);
  var h, ang, side, correct, e1, e2, e3, corr;
  if (v === 0) {
    h = 2 * ri(rng, 2, 10); ang = 30; side = "oppose";
    correct = "" + (h / 2);
    e1 = "" + h;
    e2 = "" + Math.round(h * Math.sqrt(3) / 2);
    e3 = "" + Math.round(h / 3);
    corr = "Angle remarquable : $\\sin(30^{\\circ})=\\dfrac{1}{2}$, donc ce cote vaut $" + h + "\\times\\dfrac{1}{2}=" + (h / 2) + "$ cm.";
  } else if (v === 1) {
    h = 2 * ri(rng, 2, 10); ang = 60; side = "adjacent";
    correct = "" + (h / 2);
    e1 = "" + h;
    e2 = "" + Math.round(h * Math.sqrt(3) / 2);
    e3 = "" + Math.round(h / 3);
    corr = "Angle remarquable : $\\cos(60^{\\circ})=\\dfrac{1}{2}$, donc ce cote vaut $" + h + "\\times\\dfrac{1}{2}=" + (h / 2) + "$ cm.";
  } else if (v === 2) {
    h = 2 * ri(rng, 2, 10); ang = 30; side = "adjacent";
    correct = "$" + (h / 2) + "\\sqrt{3}$ cm";
    e1 = "$" + (h / 2) + "\\sqrt{2}$ cm";
    e2 = "$" + h + "\\sqrt{3}$ cm";
    e3 = "" + Math.round(h * Math.sqrt(3) / 2) + " cm";
    corr = "Angle remarquable : $\\cos(30^{\\circ})=\\dfrac{\\sqrt{3}}{2}$, donc ce cote vaut $" + h + "\\times\\dfrac{\\sqrt{3}}{2}=" + (h / 2) + "\\sqrt{3}$ cm.";
  } else {
    h = 2 * ri(rng, 2, 6); ang = 45; side = "oppose";
    correct = "$" + (h / 2) + "\\sqrt{2}$ cm";
    e1 = "$" + (h / 2) + "\\sqrt{3}$ cm";
    e2 = "$" + h + "\\sqrt{2}$ cm";
    e3 = "" + Math.round(h * Math.sqrt(2) / 2) + " cm";
    corr = "Angle remarquable : $\\sin(45^{\\circ})=\\dfrac{\\sqrt{2}}{2}$, donc ce cote vaut $" + h + "\\times\\dfrac{\\sqrt{2}}{2}=" + (h / 2) + "\\sqrt{2}$ cm.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Angle remarquable", mental: true,
    statement: svgTriRemark(ang, h, side) + "La longueur marquee ? vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});
// ============================================================
// TEMPLATES COMPLEMENTAIRES (cahiers 2nde/1re) - vague 2
// ============================================================

// === 136. Complement de proportions (2nde/1ere) ===
T.push(function (rng) {
  var p1 = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80]);
  var p2 = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80]);
  if (p1 + p2 >= 90) return null;
  var correct = (100 - p1 - p2) + " %";
  var e1 = (p1 + p2) + " %";
  var e2 = (100 - p1) + " %";
  var e3 = (100 - p2) + " %";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Complement de proportions", mental: true,
    statement: "Dans un club, " + p1 + " % des membres font du volley et " + p2 + " % font du ping-pong. Les autres font du basket. Quel pourcentage des membres fait du basket ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Les pourcentages d une meme population s additionnent : $" + p1 + "\\%+" + p2 + "\\%=" + (p1 + p2) + "\\%$, il reste donc $" + (100 - p1 - p2) + "\\%$."
  };
});

// === 137. Decomposition entier + fraction (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 3, 9), q = ri(rng, 1, 6), r = ri(rng, 1, b - 1);
  var a = q * b + r;
  var sp = simplify(r, b);
  if (2 * sp[0] === sp[1]) return null;
  var correct = "$" + q + "+\\dfrac{" + sp[0] + "}{" + sp[1] + "}$";
  var e1 = "$" + (q + 1) + "+\\dfrac{" + sp[0] + "}{" + sp[1] + "}$";
  var e2 = "$" + q + "+\\dfrac{" + (sp[1] - sp[0]) + "}{" + sp[1] + "}$";
  var e3 = "$" + (q + 1) + "+\\dfrac{" + (sp[1] - sp[0]) + "}{" + sp[1] + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Decomposition entier + fraction", mental: true,
    statement: "Ecrire $\\dfrac{" + a + "}{" + b + "}$ sous la forme (entier + fraction inferieure a 1) :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Division euclidienne : $" + a + "=" + b + "\\times " + q + "+" + r + "$, donc $\\dfrac{" + a + "}{" + b + "}=" + q + "+\\dfrac{" + r + "}{" + b + "}" + (gcd(r, b) > 1 ? "=" + q + "+\\dfrac{" + (r / gcd(r, b)) + "}{" + (b / gcd(r, b)) + "}" : "") + "$."
  };
});

// === 138. Priorites operatoires sur fractions (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 2, 4), d = ri(rng, 2, 4), f = ri(rng, 2, 4);
  while (d === b) d = ri(rng, 2, 4);
  while (f === b || f === d) f = ri(rng, 2, 4);
  var a = ri(rng, 1, b - 1), c = ri(rng, 1, d - 1), e = ri(rng, 1, f - 1);
  while (gcd(a, b) !== 1) a = ri(rng, 1, b - 1);
  while (gcd(c, d) !== 1) c = ri(rng, 1, d - 1);
  while (gcd(e, f) !== 1) e = ri(rng, 1, f - 1);
  var den = b * d * f;
  var num = a * d * f + c * e * b;
  if (fracStr((a * d + c * b) * e, den) === fracStr(num, den)) return null;
  var correct = "$" + fracStr(num, den) + "$";
  var e1 = "$" + fracStr((a * d + c * b) * e, den) + "$";
  var e2 = "$" + fracStr(a * d * f - c * e * b, den) + "$";
  var e3 = "$" + fracStr(num, b * d) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Priorites operatoires", mental: true,
    statement: "Calculer : $\\dfrac{" + a + "}{" + b + "}+\\dfrac{" + c + "}{" + d + "}\\times\\dfrac{" + e + "}{" + f + "}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La multiplication est prioritaire : $\\dfrac{" + c + "}{" + d + "}\\times\\dfrac{" + e + "}{" + f + "}=" + fracStr(c * e, d * f) + "$, puis on additionne : $" + fracStr(num, den) + "$."
  };
});

// === 139. Retrouver le tout depuis une fraction (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 4), b = ri(rng, a + 1, 6);
  while (gcd(a, b) !== 1) b = ri(rng, a + 1, 6);
  var k = ri(rng, 2, 20);
  var u = k * 25;
  var N = a * u, total = b * u;
  var correct = "" + total;
  var e1 = "" + N;
  var e2 = "" + ((b - a) * k);
  var e3 = "" + (total + k);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Retrouver le tout", mental: true,
    statement: "Les $\\dfrac{" + a + "}{" + b + "}$ d un gateau pesent " + N + " g. Le gateau entier pese :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Les $\\dfrac{" + a + "}{" + b + "}$ du gateau pesent " + N + " g, donc $\\dfrac{1}{" + b + "}$ du gateau pese $" + (a > 1 ? N + "\\div " + a + "=" + u : "" + N) + "$ g. Le gateau entier pese $" + b + "\\times " + u + "=" + total + "$ g."
  };
});

// === 140. Completer l exposant decimal (2nde/1ere) ===
T.push(function (rng) {
  var m = ri(rng, 2, 9), p = ri(rng, 1, 5) * pick(rng, [1, -1]);
  var correct = "" + (p + 1);
  var e1 = "" + (p - 1);
  var e2 = "" + p;
  var e3 = "" + (p + 2);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Exposant decimal manquant", mental: true,
    statement: "$" + m + "\\times 10^{" + p + "}=" + decT(m / 10, 1) + "\\times 10^{k}$. Alors $k=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "En divisant la mantisse par 10, l exposant augmente de 1 : $" + m + "\\times 10^{" + p + "}=" + decT(m / 10, 1) + "\\times 10^{" + (p + 1) + "}$."
  };
});

// === 141. Comparer des notations scientifiques (2nde/1ere) ===
T.push(function (rng) {
  var mant = [1.2, 1.5, 2.1, 2.5, 3.4, 4.2, 5.5, 6.3, 7.2, 8.4];
  var a1 = pick(rng, mant), a2 = pick(rng, mant);
  var e1 = ri(rng, -3, 5), e2 = ri(rng, -3, 5);
  var same = rng() < 0.25;
  if (same) { a2 = a1; e2 = e1; } else { while (e2 === e1) e2 = ri(rng, -3, 5); }
  var s1 = "$" + decT(a1, 1) + "\\times 10^{" + e1 + "}$";
  var s2 = "$" + decT(a2, 1) + "\\times 10^{" + e2 + "}$";
  var correct = same ? "Ils sont egaux" : (e1 > e2 ? s1 : s2);
  var w1 = "$" + decT(a1, 1) + "\\times 10^{" + (e1 + 1) + "}$";
  var ch = same ? buildChoices(rng, correct, s1, w1, "On ne peut pas savoir") : buildChoices(rng, correct, e1 > e2 ? s2 : s1, "Ils sont egaux", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Comparer des scientifiques", mental: true,
    statement: "Le plus grand des deux nombres " + s1 + " et " + s2 + " est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: same ? "Meme mantisse et meme exposant : les deux nombres sont egaux." : "On compare d abord les exposants : $" + Math.max(e1, e2) + ">" + Math.min(e1, e2) + "$, donc le plus grand est " + correct + "."
  };
});

// === 142. Longueur geometrique en fonction de x (2nde/1ere) ===
T.push(function (rng) {
  var L = ri(rng, 5, 15), x = ri(rng, 1, L - 1);
  var correct = "$" + L + "-x$";
  var e1 = "$x-" + L + "$";
  var e2 = "$" + L + "+x$";
  var e3 = "$" + (L - 1) + "-x$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Longueur en fonction de x", mental: true,
    statement: "Un segment [AB] mesure " + L + " cm. M est un point de [AB] tel que $AM=x$ cm. Alors $MB=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$MB=AB-AM=" + L + "-x$ (en cm)."
  };
});

// === 143. Expression composee avec identite (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 3), b = ri(rng, 1, 5), p = ri(rng, a * a + 1, a * a + 6);
  var coef = p - a * a;
  var cstr = coef === 1 ? "" : "" + coef;
  var correct = "$" + cstr + "x^2+" + (b * b) + "$";
  var e1 = "$" + cstr + "x^2-" + (b * b) + "$";
  var e2 = "$" + cstr + "x^2$";
  var e3 = "$" + (coef + 1) + "x^2+" + (b * b) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Developper et factoriser", subtype: "Expression composee", mental: true,
    statement: "Reduire : $" + p + "x^2-(" + cx(a) + term(b) + ")(" + cx(a) + term(-b) + ")$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Identite : $(" + cx(a) + term(b) + ")(" + cx(a) + term(-b) + ")=" + (a * a) + "x^2-" + (b * b) + "$. Donc l expression vaut $" + (p - a * a) + "x^2+" + (b * b) + "$."
  };
});

// === 144. Difference de deux carres numerique (2nde/1ere) ===
T.push(function (rng) {
  var n = ri(rng, 5, 25), k = ri(rng, 1, 9);
  var base = n - k;
  var baseTxt = base < 0 ? "(" + base + ")" : "" + base;
  var correct = "" + (k * (2 * n - k));
  var e1 = "" + (k * k);
  var e2 = "" + (2 * n - k);
  var e3 = "" + (k * (2 * n + k));
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Difference de deux carres", mental: true,
    statement: "Calculer astucieusement : $" + n + "^2-" + baseTxt + "^2$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + n + "^{2}-" + baseTxt + "^{2}=(" + n + "-" + baseTxt + ")(" + n + "+" + baseTxt + ")=" + k + "\\times" + (2 * n - k) + "=" + (k * (2 * n - k)) + "$."
  };
});

// === 145. Quotient litteral (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), minus = rng() < 0.5;
  var sg = minus ? "-" : "+";
  var correct = "$\\dfrac{x" + (minus ? term(-a) : term(a)) + "}{x}$";
  var e1 = "$\\dfrac{1" + (minus ? term(-a) : term(a)) + "}{x}$";
  var e2 = "$\\dfrac{x" + (minus ? term(a) : term(-a)) + "}{x}$";
  var e3 = "$\\dfrac{x" + (minus ? term(-a) : term(a)) + "}{x+1}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Quotient litteral", mental: true,
    statement: "Ecrire sous la forme d un seul quotient : $1" + sg + "\\dfrac{" + a + "}{x}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On met tout sur $x$ : $1" + sg + "\\dfrac{" + a + "}{x}=\\dfrac{x" + (minus ? term(-a) : term(a)) + "}{x}$."
  };
});

// === 146. Composer une expression (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 5) * pick(rng, [1, -1]);
  var b = ri(rng, -9, 9), c = ri(rng, 1, 3) * pick(rng, [1, -1]);
  if (b === 0) b = 3;
  var val = a * c + b;
  if (val === 0 || 2 * b === -a * c || b === a * c) return null;
  var correct = "$" + cx(a) + term(val) + "$";
  var e1 = "$" + cx(a) + term(b) + "$";
  var e2 = "$" + cx(a) + term(a * c) + "$";
  var e3 = "$" + cx(a) + term(-val) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Composer une expression", mental: true,
    statement: "$p(x)=" + cx(a) + term(b) + "$. Alors $p(x" + term(c) + ")=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$p(x" + term(c) + ")=" + a + "(x" + term(c) + ")" + term(b) + "=" + cx(a) + term(a * c) + term(b) + "=" + cx(a) + term(val) + "$."
  };
});

// === 147. Coefficient fractionnaire (2nde/1ere) ===
T.push(function (rng) {
  var q = ri(rng, 2, 9), a = ri(rng, 2, 9);
  var correct = "$\\dfrac{" + (a * q - 1) + "}{" + q + "}x$";
  var e1 = "$\\dfrac{" + (a * q + 1) + "}{" + q + "}x$";
  var e2 = "$" + (a - 1) + "x$";
  var e3 = "$\\dfrac{" + (a * q - 1) + "}{" + (q + 1) + "}x$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Coefficient fractionnaire", mental: true,
    statement: "Reduire : $" + cx(a) + "-\\dfrac{x}{" + q + "}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + cx(a) + "-\\dfrac{x}{" + q + "}=\\left(" + a + "-\\dfrac{1}{" + q + "}\\right)x=\\dfrac{" + (a * q - 1) + "}{" + q + "}x$."
  };
});

// === 148. Equation avec parametre en pourcentage (2nde/1ere) ===
T.push(function (rng) {
  var t = pick(rng, [2, 5, 11, 12, 20, 25, 30, 40, 50, 60, 75, 80]) * pick(rng, [1, -1]);
  if (100 - t === t) return null;
  var cm = 1 + t / 100;
  var correct = "" + t;
  var e1 = "" + (-t);
  var e2 = "" + (100 - t);
  var e3 = "" + (100 + t);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Parametre en pourcentage", mental: true,
    statement: "Sachant que $1+\\dfrac{p}{100}=" + decT(cm, 2) + "$, la valeur de $p$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{p}{100}=" + decT(cm, 2) + "-1=" + decT(t / 100, 2) + "$, donc $p=" + t + "$."
  };
});

// === 149. Factorisation puis produit nul (1ere) ===
T.push(function (rng) {
  var r1 = ri(rng, -6, 6);
  while (r1 === 0) r1 = ri(rng, -6, 6);
  var r2 = ri(rng, -6, 6);
  while (r2 === r1 || r2 === 0) r2 = ri(rng, -6, 6);
  var k = ri(rng, 1, 3) * pick(rng, [1, -1]);
  var r3 = r2 - k;
  if (r3 === r1) return null;
  var f1 = "(x" + term(-r1) + ")";
  var f2 = "(x" + term(-r2) + ")";
  var correct = "$x=" + r1 + "$ ou $x=" + r3 + "$";
  var e1 = "$x=" + r1 + "$ ou $x=" + r2 + "$";
  var e2 = "$x=" + r1 + "$";
  var e3 = "$x=" + r2 + "$ ou $x=" + r3 + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Equations", subtype: "Factorisation puis produit nul", mental: true,
    statement: "Resoudre : $" + f1 + f2 + term(k) + f1 + "=0$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Facteur commun : $" + f1 + "(x" + term(-r2) + term(k) + ")=0$. Un produit est nul si un facteur est nul : $x=" + r1 + "$ ou $x=" + r3 + "$."
  };
});

// === 150. Dimension depuis une formule (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 4);
  var statement, correct, e1, e2, e3, corr;
  if (v === 0) {
    var r = ri(rng, 2, 12);
    var A = r * r;
    statement = "L aire d un carre vaut " + A + " cm$^2$. Son cote mesure, en cm :";
    correct = "" + r;
    e1 = "" + (r + 1);
    e2 = "" + (2 * r);
    e3 = "" + A;
    corr = "Aire = cote$^2$, donc cote $=\\sqrt{" + A + "}=" + r + "$ cm.";
  } else if (v === 1) {
    var b1 = 2 * ri(rng, 1, 6), h1 = ri(rng, 2, 12);
    var A1 = b1 * h1 / 2;
    statement = "L aire d un triangle vaut " + A1 + " cm$^2$ ; sa hauteur mesure " + h1 + " cm. Sa base mesure, en cm :";
    correct = "" + b1;
    e1 = "" + (b1 / 2);
    e2 = "" + (b1 + 2);
    e3 = "" + (b1 - 1);
    corr = "$A=\\dfrac{b\\times h}{2}$, donc base $=2\\times " + A1 + "\\div " + h1 + "=" + b1 + "$ cm.";
  } else if (v === 2) {
    var L2 = ri(rng, 2, 12), l2 = ri(rng, 2, 12);
    var A2 = L2 * l2;
    statement = "L aire d un rectangle vaut " + A2 + " cm$^2$ ; sa largeur mesure " + l2 + " cm. Sa longueur mesure, en cm :";
    correct = "" + L2;
    e1 = "" + (A2 + l2);
    e2 = "" + (A2 - l2);
    e3 = "" + (L2 + 1);
    corr = "$A=L\\times l$, donc $L=A\\div l=" + A2 + "\\div " + l2 + "=" + L2 + "$ cm.";
  } else if (v === 3) {
    var L3 = ri(rng, 2, 6), l3 = ri(rng, 2, 6), h3 = ri(rng, 2, 6);
    var V3 = L3 * l3 * h3;
    statement = "Le volume d un pave droit vaut " + V3 + " cm$^3$ ; sa base mesure " + L3 + " cm sur " + l3 + " cm. Sa hauteur mesure, en cm :";
    correct = "" + h3;
    e1 = "" + (h3 + 1);
    e2 = "" + (h3 - 1);
    e3 = "" + (L3 * l3);
    corr = "$V=L\\times l\\times h$, donc $h=V\\div(L\\times l)=" + V3 + "\\div(" + L3 + "\\times " + l3 + ")=" + h3 + "$ cm.";
  } else {
    var r4 = ri(rng, 2, 9);
    statement = "Le perimetre d un cercle vaut $" + (2 * r4) + "\\pi$ cm. Son rayon mesure, en cm :";
    correct = "" + r4;
    e1 = "" + (2 * r4);
    e2 = "" + (r4 + 1);
    e3 = "" + (r4 + 2);
    corr = "$P=2\\pi r$, donc $r=P\\div 2\\pi=" + (2 * r4) + "\\pi\\div 2\\pi=" + r4 + "$ cm.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Isoler une variable", subtype: "Dimension depuis une formule", mental: true,
    statement: statement,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === CM global de trois evolutions successives (1ere) ===
T.push(function (rng) {
  var pool = [10, 20, 25, 50, -10, -20, -25, -50];
  var t1 = pick(rng, pool), t2 = pick(rng, pool), t3 = pick(rng, pool);
  var cm = (1 + t1 / 100) * (1 + t2 / 100) * (1 + t3 / 100);
  if (cm <= 0.2 || cm >= 3 || cm === 1) return null;
  var correct = decT(cm, 4);
  var e1 = decT(1 + (t1 + t2 + t3) / 100, 4);
  var e2 = decT((1 + t1 / 100) * (1 + t2 / 100), 4);
  var e3 = decT(cm + (cm >= 1 ? -0.1 : 0.1), 4);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Taux global d evolution", subtype: "CM global (trois evolutions)", mental: false,
    statement: "Le coefficient multiplicateur (CM) global apres une " + (t1 > 0 ? "hausse" : "baisse") + " de " + Math.abs(t1) + " %, puis une " + (t2 > 0 ? "hausse" : "baisse") + " de " + Math.abs(t2) + " %, puis une " + (t3 > 0 ? "hausse" : "baisse") + " de " + Math.abs(t3) + " % est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM global $=" + decT(1 + t1 / 100, 2) + "\\times" + decT(1 + t2 / 100, 2) + "\\times" + decT(1 + t3 / 100, 2) + "=" + decT(cm, 4) + "$. Les taux ne s additionnent pas."
  };
});

// === Taux reciproque d une hausse (1ere) ===
T.push(function (rng) {
  var pa = pick(rng, [[25, 20], [100, 50], [150, 60], [300, 75]]);
  var t = pa[0], back = pa[1];
  var correct = "-" + back + " %";
  var e1 = "-" + t + " %";
  var e2 = "-" + (back + 10) + " %";
  var e3 = "+" + back + " %";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Evolution reciproque", subtype: "Taux reciproque (hausse)", mental: false,
    statement: "Apres une hausse de " + t + " %, de quel pourcentage faut-il diminuer pour revenir au prix initial ?",
    openAlt: ["baisse de " + back + " %"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM de la hausse : $" + decT(1 + t / 100, 2) + "$ ; CM reciproque $=\\dfrac{1}{" + decT(1 + t / 100, 2) + "}=" + decT(1 / (1 + t / 100), 4) + "$, soit une baisse de " + back + " % (une baisse de " + t + " % ne suffirait pas)."
  };
});

// === Isoler puis calculer (v = d/t) (2nde/1ere) ===
T.push(function (rng) {
  var v = pick(rng, [30, 40, 50, 60, 80, 100]);
  var t = ri(rng, 2, 6);
  var d = v * t;
  var correct = "" + t;
  var e1 = "" + (t + 1);
  var e2 = "" + (t - 1);
  var e3 = "" + (d - v);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Isoler une variable", subtype: "Isoler puis calculer", mental: true,
    statement: "La vitesse verifie $v=\\dfrac{d}{t}$. Un automobiliste roule a " + v + " km/h et parcourt " + d + " km. La duree du trajet est, en h :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "De $v=\\dfrac{d}{t}$ on isole $t=\\dfrac{d}{v}=\\dfrac{" + d + "}{" + v + "}=" + t + "$ h."
  };
});
// === 151. Denombrer une experience composee (2nde/1ere) ===
T.push(function (rng) {
  var ctx = pick(rng, [
    ["Une garde-robe contient", "chemise", "chemises", "cravate", "cravates", "tenue", "tenues", "differentes"],
    ["Un restaurant propose", "entree", "entrees", "dessert", "desserts", "menu", "menus", "differents"],
    ["Un constructeur propose", "couleur", "couleurs", "finition", "finitions", "modele", "modeles", "differents"]
  ]);
  var a = ri(rng, 2, 12), b = ri(rng, 2, 12);
  while (b === a) b = ri(rng, 2, 12);
  var correct = "" + (a * b);
  var e1 = "" + (a + b);
  var e2 = "" + (a * b * 2);
  var e3 = "" + (a * b - b);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Denombrer une experience composee", mental: true,
    statement: ctx[0] + " " + a + " " + ctx[2] + " et " + b + " " + ctx[4] + ". Combien de " + ctx[6] + " " + ctx[7] + " peut-on composer ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Principe multiplicatif : chaque " + ctx[1] + " se combine avec chaque " + ctx[3] + " : $" + a + "\\times " + b + "=" + (a * b) + "$ " + ctx[6] + "."
  };
});

// === 152. Pythagore valeur exacte (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 6), b = pick(rng, [2, 3, 5, 6, 7, 8]);
  var correct = "$\\sqrt{" + (a * a + b) + "}$";
  var e1 = "$\\sqrt{" + (a * a + b * b) + "}$";
  var e2 = "$\\sqrt{" + (a * a * b) + "}$";
  var e3 = "" + (a * a + b);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Pythagore valeur exacte", mental: true,
    statement: "Un triangle rectangle a pour cotes de l angle droit $" + a + "$ et $\\sqrt{" + b + "}$. Son hypotenuse vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pythagore : $h^2=" + a + "^2+\\left(\\sqrt{" + b + "}\\right)^2=" + (a * a) + "+" + b + "=" + (a * a + b) + "$, donc $h=\\sqrt{" + (a * a + b) + "}$."
  };
});

// === 153. Conversion dans un calcul d aire (2nde/1ere) ===
T.push(function (rng) {
  var L = ri(rng, 2, 9);
  var l = pick(rng, [100, 200, 50, 20]);
  if (l === 50 && L % 2 === 1) return null;
  if (l === 20 && L % 5 !== 0) return null;
  var val = L * l / 100;
  var correct = val + " m$^2$";
  var e1 = (L * l) + " m$^2$";
  var e2 = (L * l / 10) + " m$^2$";
  var e3 = val + " cm$^2$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Conversion dans un calcul", mental: true,
    statement: "Une plaque rectangulaire mesure " + L + " m de long et " + l + " cm de large. Son aire vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On convertit d abord : " + l + " cm $=" + decT(l / 100, 2) + "$ m. Aire : $" + L + "\\times " + decT(l / 100, 2) + "=" + val + "$ m$^2$."
  };
});

// === 154. Comparer deux series (2nde/1ere) ===
T.push(function (rng) {
  var mA = ri(rng, 6, 15), mB = ri(rng, 6, 15);
  var eA = ri(rng, 1, 5), eB = eA + ri(rng, 4, 15);
  var swap = rng() < 0.5;
  if (swap) { var te = eA; eA = eB; eB = te; }
  var big = swap ? "A" : "B";
  var correct = "La classe " + big;
  var e1 = "La classe " + (big === "A" ? "B" : "A");
  var e2 = "Les deux autant";
  var e3 = "On ne peut pas savoir";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Comparer deux series", mental: true,
    statement: "Classe A : moyenne " + mA + ", etendue " + eA + ". Classe B : moyenne " + mB + ", etendue " + eB + ". La classe la plus dispersee est :",
    openAlt: [big],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La dispersion se lit sur l etendue (ou l ecart-type) : $" + Math.max(eA, eB) + ">" + Math.min(eA, eB) + "$, donc la classe " + big + " est la plus dispersee."
  };
});

// === 155. Comparer perimetres de figures (2nde/1ere) ===
T.push(function (rng) {
  var c = ri(rng, 5, 12), d = ri(rng, 1, 4);
  var equal = rng() < 0.5;
  var L = c + d, l = equal ? c - d : c - d - 1;
  if (l < 1) return null;
  var correct = equal ? "Ont le meme perimetre" : "N ont pas le meme perimetre";
  var e1 = equal ? "N ont pas le meme perimetre" : "Ont le meme perimetre";
  var e2 = "Ont la meme aire";
  var e3 = "On ne peut pas savoir";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Comparer des figures", mental: true,
    openOk: false,
    statement: svgCompareFig(c, L, l) + "Le carre et le rectangle ci-dessous :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Perimetre du carre : $" + (4 * c) + "$ cm. Perimetre du rectangle : $2\\times(" + L + "+" + l + ")=" + (2 * (L + l)) + "$ cm. " + (equal ? "Ils sont egaux." : "Ils sont differents.")
  };
});
// === 156. Tableau de signes depuis deux valeurs (1ere) ===
T.push(function (rng) {
  var r = ri(rng, -5, 5), a = ri(rng, 2, 5) * pick(rng, [1, -1]);
  var x2 = r - 2;
  var w2 = a * (x2 - r);
  var correct = a > 0 ? "Positif si $x>" + r + "$" : "Positif si $x<" + r + "$";
  var e1 = a > 0 ? "Positif si $x<" + r + "$" : "Positif si $x>" + r + "$";
  var e2 = "Positif pour tout $x$";
  var e3 = "Negatif pour tout $x$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Fonctions affines", subtype: "Signe depuis deux valeurs", mental: true,
    statement: "Une fonction affine $w$ verifie $w(" + r + ")=0$ et $w(" + x2 + ")=" + w2 + "$. Alors $w(x)$ est :",
    stmtOpen: "Une fonction affine $w$ verifie $w(" + r + ")=0$ et $w(" + x2 + ")=" + w2 + "$. Pour quelles valeurs de $x$ a-t-on $w(x)>0$ ?",
    ansOpen: a > 0 ? "$x>" + r + "$" : "$x<" + r + "$",
    openAlt: [a > 0 ? "Positif si $x>" + r + "$" : "Positif si $x<" + r + "$"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Coefficient : $a=\\dfrac{0-" + (w2 < 0 ? "(" + w2 + ")" : "" + w2) + "}{" + r + "-" + (x2 < 0 ? "(" + x2 + ")" : "" + x2) + "}=" + a + "$. $" + (a > 0 ? "a>0" : "a<0") + "$ : la fonction est " + (a > 0 ? "positive apres" : "positive avant") + " son zero $" + r + "$."
  };
});
// ============================================================
// LECTURE GRAPHIQUE : generation SVG (coordonnees entieres, valeurs calculables de tete)
// ============================================================
function svgCtx(xmin, xmax, ymin, ymax, uy) {
  return { xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax, u: 25, uy: uy || 25 };
}
function svgPX(c, x) { return (x - c.xmin) * c.u; }
function svgPY(c, y) { return (c.ymax - y) * (c.uy || c.u); }
function svgGraph(c, inner) {
  var w = (c.xmax - c.xmin) * c.u, h = (c.ymax - c.ymin) * (c.uy || c.u);
  var s = "";
  s += "<svg role='img' aria-label='Graphique dans un repere' class='sq' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:280px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var g;
  for (g = c.xmin; g <= c.xmax; g++) {
    s += "<line x1='" + svgPX(c, g) + "' y1='0' x2='" + svgPX(c, g) + "' y2='" + h + "' stroke='#e2e8f0' stroke-width='1'/>";
  }
  for (g = c.ymin; g <= c.ymax; g++) {
    s += "<line x1='0' y1='" + svgPY(c, g) + "' x2='" + w + "' y2='" + svgPY(c, g) + "' stroke='#e2e8f0' stroke-width='1'/>";
  }
  var ax = (0 >= c.xmin && 0 <= c.xmax) ? svgPX(c, 0) : 0;
  var ay = (0 >= c.ymin && 0 <= c.ymax) ? svgPY(c, 0) : h;
  s += "<line x1='0' y1='" + ay + "' x2='" + w + "' y2='" + ay + "' stroke='#334155' stroke-width='2'/>";
  s += "<line x1='" + ax + "' y1='0' x2='" + ax + "' y2='" + h + "' stroke='#334155' stroke-width='2'/>";
  var li;
  for (li = c.xmin + 1; li <= c.xmax - 1; li++) {
    if (li !== 0) s += "<text x='" + svgPX(c, li) + "' y='" + (ay + 15) + "' font-size='14' fill='#64748b' text-anchor='middle'>" + li + "</text>";
  }
  for (li = c.ymin + 1; li <= c.ymax - 1; li++) {
    if (li !== 0) s += "<text x='" + (ax - 7) + "' y='" + (svgPY(c, li) + 5) + "' font-size='14' fill='#64748b' text-anchor='end'>" + li + "</text>";
  }
  s += inner;
  s += "</svg>";
  return s;
}
function svgLine(c, a, b, color) {
  return "<line x1='" + svgPX(c, c.xmin) + "' y1='" + svgPY(c, a * c.xmin + b) + "' x2='" + svgPX(c, c.xmax) + "' y2='" + svgPY(c, a * c.xmax + b) + "' stroke='" + color + "' stroke-width='3'/>";
}
// parabole exacte : Bezier quadratique (point de controle = intersection des tangentes)
// parabole ax^2+cc : cas particulier de svgParab2 (b=0), sortie identique
function svgParab(c, a, cc, color) { return svgParab2(c, a, 0, cc, color); }
// fenetre adaptee a une parabole de sommet (h, k) : arc qui remplit le cadre, sommet avec marge
function parabWin(a, h, k) {
  if (a > 0) return svgCtx(h - 3, h + 3, k - 2, k + 6, 20);
  return svgCtx(h - 3, h + 3, k - 6, k + 2, 20);
}
// parabole de sommet (h, k) et coefficient a (forme a(x-h)^2+k)
function svgParabV(c, a, h, k, color) { return svgParab2(c, a, -2 * a * h, a * h * h + k, color); }
// repere non canonique (L ; I, J) : grille sans numerotation, axes passant par L,
// I marque l unite horizontale, J l unite verticale (cf. cahier 2nde ch 22)
function svgRepere(c, xo, yo, inner) {
  var w = (c.xmax - c.xmin) * c.u, h = (c.ymax - c.ymin) * (c.uy || c.u);
  var s = "";
  s += "<svg role='img' aria-label='Repere (L ; I, J)' class='sq' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:280px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var g;
  for (g = c.xmin; g <= c.xmax; g++) {
    s += "<line x1='" + svgPX(c, g) + "' y1='0' x2='" + svgPX(c, g) + "' y2='" + h + "' stroke='#e2e8f0' stroke-width='1'/>";
  }
  for (g = c.ymin; g <= c.ymax; g++) {
    s += "<line x1='0' y1='" + svgPY(c, g) + "' x2='" + w + "' y2='" + svgPY(c, g) + "' stroke='#e2e8f0' stroke-width='1'/>";
  }
  s += "<line x1='0' y1='" + svgPY(c, yo) + "' x2='" + w + "' y2='" + svgPY(c, yo) + "' stroke='#334155' stroke-width='2'/>";
  s += "<line x1='" + svgPX(c, xo) + "' y1='0' x2='" + svgPX(c, xo) + "' y2='" + h + "' stroke='#334155' stroke-width='2'/>";
  s += "<text x='" + (svgPX(c, xo) - 8) + "' y='" + (svgPY(c, yo) + 16) + "' font-size='14' fill='#334155' text-anchor='end'>L</text>";
  s += "<text x='" + svgPX(c, xo + 1) + "' y='" + (svgPY(c, yo) + 15) + "' font-size='14' fill='#64748b' text-anchor='middle'>I</text>";
  s += "<text x='" + (svgPX(c, xo) - 7) + "' y='" + (svgPY(c, yo + 1) + 5) + "' font-size='14' fill='#64748b' text-anchor='end'>J</text>";
  s += inner;
  s += "</svg>";
  return s;
}
function svgPoint(c, x, y) {
  return "<circle cx='" + svgPX(c, x) + "' cy='" + svgPY(c, y) + "' r='5' fill='#dc2626'/>";
}
function svgHLine(c, y) {
  return "<line x1='0' y1='" + svgPY(c, y) + "' x2='" + ((c.xmax - c.xmin) * c.u) + "' y2='" + svgPY(c, y) + "' stroke='#dc2626' stroke-width='2' stroke-dasharray='5 4'/>";
}
// hyperbole k/x : deux branches echantillonnees, coupees aux bornes du cadre
function svgHyperb(c, k, color) {
  var d = "", pen = false, x, y;
  for (x = c.xmin; x <= c.xmax + 0.001; x += 0.1) {
    y = k / x;
    if (y < c.ymin || y > c.ymax) { pen = false; continue; }
    d += (pen ? " L " : " M ") + Math.round(svgPX(c, x)) + " " + Math.round(svgPY(c, y));
    pen = true;
  }
  return "<path d='" + d + "' fill='none' stroke='" + color + "' stroke-width='3'/>";
}
// racine carree : courbe de (0,0) au bord droit du cadre
function svgRacine(c, color) {
  var d = "", x;
  for (x = 0; x <= c.xmax + 0.001; x += 0.1) {
    d += (x === 0 ? "M " : " L ") + Math.round(svgPX(c, x)) + " " + Math.round(svgPY(c, Math.sqrt(x)));
  }
  return "<path d='" + d + "' fill='none' stroke='" + color + "' stroke-width='3'/>";
}
// droite graduee : deux entiers consecutifs seuls etiquetes, sous-graduations regulieres, point M
function svgDroite(a, i, pas) {
  var n = Math.round(1 / pas);
  var u = 120, x0 = 110, y = 38, w = 340, h = 64;
  var s = "";
  s += "<svg role='img' aria-label='Droite sur quadrillage' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  s += "<line x1='20' y1='" + y + "' x2='320' y2='" + y + "' stroke='#334155' stroke-width='2'/>";
  s += "<path d='M 20 " + y + " l 7 -4 l 0 8 z' fill='#334155'/>";
  s += "<path d='M 320 " + y + " l -7 -4 l 0 8 z' fill='#334155'/>";
  var k, tx;
  for (k = 0; k <= n; k++) {
    tx = x0 + Math.round(k * u / n);
    s += "<line x1='" + tx + "' y1='" + (y - 6) + "' x2='" + tx + "' y2='" + (y + 6) + "' stroke='#334155' stroke-width='2'/>";
  }
  s += "<text x='" + x0 + "' y='" + (y + 21) + "' font-size='11' fill='#334155' text-anchor='middle'>" + a + "</text>";
  s += "<text x='" + (x0 + u) + "' y='" + (y + 21) + "' font-size='11' fill='#334155' text-anchor='middle'>" + (a + 1) + "</text>";
  var mx = x0 + Math.round(i * u / n);
  s += "<circle cx='" + mx + "' cy='" + y + "' r='5' fill='#dc2626'/>";
  s += "<text x='" + mx + "' y='" + (y - 12) + "' font-size='12' fill='#dc2626' text-anchor='middle'>M</text>";
  s += "</svg>";
  return s;
}
// axe gradue multi-unites : entiers etiquetes, sous-graduations regulieres, point M
function svgAxeGrad(a, nu, i, pas) {
  var n = Math.round(1 / pas);
  var x0 = 30, xe = 310, y = 38, w = 340, h = 64;
  var u = (xe - x0) / nu;
  var s = "";
  s += "<svg role='img' aria-label='Droite graduee' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  s += "<line x1='20' y1='" + y + "' x2='320' y2='" + y + "' stroke='#334155' stroke-width='2'/>";
  s += "<path d='M 20 " + y + " l 7 -4 l 0 8 z' fill='#334155'/>";
  s += "<path d='M 320 " + y + " l -7 -4 l 0 8 z' fill='#334155'/>";
  var m, tx;
  for (m = 0; m <= nu * n; m++) {
    tx = x0 + Math.round(m * u / n);
    s += "<line x1='" + tx + "' y1='" + (y - 6) + "' x2='" + tx + "' y2='" + (y + 6) + "' stroke='#334155' stroke-width='2'/>";
  }
  for (m = 0; m <= nu; m++) {
    tx = x0 + Math.round(m * u);
    s += "<text x='" + tx + "' y='" + (y + 21) + "' font-size='11' fill='#334155' text-anchor='middle'>" + (a + m) + "</text>";
  }
  var mx = x0 + Math.round(i * u / n);
  s += "<circle cx='" + mx + "' cy='" + y + "' r='5' fill='#dc2626'/>";
  s += "<text x='" + mx + "' y='" + (y - 12) + "' font-size='12' fill='#dc2626' text-anchor='middle'>M</text>";
  s += "</svg>";
  return s;
}
// axe gradue avec deux points A et B marques : le milieu se calcule par lecture graphique
function svgAxePts(xa, xb) {
  var lo = Math.min(xa, xb) - 1, hi = Math.max(xa, xb) + 1;
  var u = 25, x0 = 20, y = 38, h = 64;
  var w = x0 + (hi - lo) * u + 20;
  var s = "";
  s += "<svg role='img' aria-label='Droite graduee avec points marques' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  s += "<line x1='10' y1='" + y + "' x2='" + (w - 10) + "' y2='" + y + "' stroke='#334155' stroke-width='2'/>";
  s += "<path d='M 10 " + y + " l 7 -4 l 0 8 z' fill='#334155'/>";
  s += "<path d='M " + (w - 10) + " " + y + " l -7 -4 l 0 8 z' fill='#334155'/>";
  var g, tx;
  for (g = lo; g <= hi; g++) {
    tx = x0 + (g - lo) * u;
    s += "<line x1='" + tx + "' y1='" + (y - 6) + "' x2='" + tx + "' y2='" + (y + 6) + "' stroke='#334155' stroke-width='2'/>";
    s += "<text x='" + tx + "' y='" + (y + 21) + "' font-size='11' fill='#334155' text-anchor='middle'>" + g + "</text>";
  }
  var ax = x0 + (xa - lo) * u, bx = x0 + (xb - lo) * u;
  s += "<circle cx='" + ax + "' cy='" + y + "' r='5' fill='#dc2626'/>";
  s += "<text x='" + ax + "' y='" + (y - 12) + "' font-size='12' fill='#dc2626' text-anchor='middle'>A</text>";
  s += "<circle cx='" + bx + "' cy='" + y + "' r='5' fill='#dc2626'/>";
  s += "<text x='" + bx + "' y='" + (y - 12) + "' font-size='12' fill='#dc2626' text-anchor='middle'>B</text>";
  s += "</svg>";
  return s;
}
// deux figures cote a cote : carre de cote c et rectangle L x l, echelle commune, dimensions etiquetees
function svgCompareFig(c, L, l) {
  var k = 8, y0 = 30, w = 340, h = 150;
  var s = "";
  s += "<svg role='img' aria-label='Carre et rectangle' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var sx = 15, ss = c * k;
  s += "<rect x='" + sx + "' y='" + y0 + "' width='" + ss + "' height='" + ss + "' fill='#dbeafe' stroke='#2563eb' stroke-width='2'/>";
  s += "<text x='" + (sx + ss / 2) + "' y='" + (y0 + ss + 16) + "' font-size='15' fill='#334155' text-anchor='middle'>" + c + " cm</text>";
  var rx = sx + ss + 40, rw = L * k, rh = l * k;
  s += "<rect x='" + rx + "' y='" + y0 + "' width='" + rw + "' height='" + rh + "' fill='#dcfce7' stroke='#16a34a' stroke-width='2'/>";
  s += "<text x='" + (rx + rw / 2) + "' y='" + (y0 + rh + 16) + "' font-size='15' fill='#334155' text-anchor='middle'>" + L + " cm</text>";
  s += "<text x='" + (rx + rw + 10) + "' y='" + (y0 + rh / 2 + 4) + "' font-size='15' fill='#334155' text-anchor='start'>" + l + " cm</text>";
  s += "</svg>";
  return s;
}
// triangle construit a l echelle : base = plus grand cote c, sommet calcule par intersection de cercles, cotes etiquetes
function svgTriangle(a, b, c) {
  var x = (b * b + c * c - a * a) / (2 * c);
  var y = Math.sqrt(Math.max(b * b - x * x, 0.01));
  var k = Math.min(280 / c, 110 / y);
  var w = 340, h = 150, y0 = 118;
  var x0 = Math.round((w - c * k) / 2);
  var ax = x0, bx = Math.round(x0 + c * k), cxp = Math.round(x0 + x * k), cyp = Math.round(y0 - y * k);
  var s = "";
  s += "<svg role='img' aria-label='Triangle' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  s += "<polygon points='" + ax + "," + y0 + " " + bx + "," + y0 + " " + cxp + "," + cyp + "' fill='#fef3c7' stroke='#b45309' stroke-width='2'/>";
  s += "<text x='" + Math.round((ax + bx) / 2) + "' y='" + (y0 + 18) + "' font-size='15' fill='#334155' text-anchor='middle'>" + c + " cm</text>";
  var mx1 = Math.round((ax + cxp) / 2), my1 = Math.round((y0 + cyp) / 2);
  s += "<text x='" + (mx1 - 10) + "' y='" + (my1 - 6) + "' font-size='15' fill='#334155' text-anchor='end'>" + b + " cm</text>";
  var mx2 = Math.round((bx + cxp) / 2), my2 = Math.round((y0 + cyp) / 2);
  s += "<text x='" + (mx2 + 10) + "' y='" + (my2 - 6) + "' font-size='15' fill='#334155' text-anchor='start'>" + a + " cm</text>";
  s += "</svg>";
  return s;
}
// configuration de Thales : triangle (papo=0) ou papillon (papo=1), longueurs AM, AB, MN etiquetees, BC inconnue
function svgThales(a, b, m, papo) {
  var w = 340, h = papo ? 168 : 170;
  var t = a / b;
  var Ax, Ay, Bx, By, Cx, Cy, Mx, My, Nx, Ny;
  if (!papo) {
    Ax = 170; Ay = 22; Bx = 55; By = 140; Cx = 285; Cy = 140;
    Mx = Math.round(Ax + t * (Bx - Ax)); My = Math.round(Ay + t * (By - Ay));
    Nx = Math.round(Ax + t * (Cx - Ax)); Ny = Math.round(Ay + t * (Cy - Ay));
  } else {
    Ax = 170; Ay = 100; Bx = 60; By = 30; Cx = 280; Cy = 30;
    Mx = Math.round(Ax + t * (Ax - Bx)); My = Math.round(Ay + t * (Ay - By));
    Nx = Math.round(Ax + t * (Ax - Cx)); Ny = Math.round(Ay + t * (Ay - Cy));
  }
  var s = "";
  s += "<svg role='img' aria-label='Configuration de Thales' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  if (!papo) {
    s += "<line x1='" + Ax + "' y1='" + Ay + "' x2='" + Bx + "' y2='" + By + "' stroke='#475569' stroke-width='2'/>";
    s += "<line x1='" + Ax + "' y1='" + Ay + "' x2='" + Cx + "' y2='" + Cy + "' stroke='#475569' stroke-width='2'/>";
  } else {
    s += "<line x1='" + Bx + "' y1='" + By + "' x2='" + Mx + "' y2='" + My + "' stroke='#475569' stroke-width='2'/>";
    s += "<line x1='" + Cx + "' y1='" + Cy + "' x2='" + Nx + "' y2='" + Ny + "' stroke='#475569' stroke-width='2'/>";
  }
  s += "<line x1='" + Mx + "' y1='" + My + "' x2='" + Nx + "' y2='" + Ny + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + Bx + "' y1='" + By + "' x2='" + Cx + "' y2='" + Cy + "' stroke='#475569' stroke-width='2'/>";
  var F = "' font-size='15' fill='#334155' text-anchor='middle'>";
  var G = "' font-size='15' fill='#334155' text-anchor='middle'>";
  var E = "' font-size='15' fill='#334155' text-anchor='end'>";
  var S = "' font-size='15' fill='#334155' text-anchor='start'>";
  if (!papo) {
    s += "<text x='" + Ax + "' y='16" + F + "A</text>";
    s += "<text x='" + (Bx - 10) + "' y='" + (By + 15) + F + "B</text>";
    s += "<text x='" + (Cx + 10) + "' y='" + (Cy + 15) + F + "C</text>";
    s += "<text x='" + (Mx - 10) + "' y='" + (My + 4) + F + "M</text>";
    s += "<text x='" + (Nx + 10) + "' y='" + (Ny + 4) + F + "N</text>";
    s += "<text x='" + Math.round((Ax + Mx) / 2 - 10) + "' y='" + Math.round((Ay + My) / 2) + E + a + "</text>";
    s += "<text x='" + (Math.round((Ax + Bx) / 2) - 22) + "' y='" + (Math.round((Ay + By) / 2) - 11) + E + b + "</text>";
    s += "<text x='" + Math.round((Mx + Nx) / 2) + "' y='" + (My - 10) + G + m + "</text>";
    s += "<text x='" + Math.round((Bx + Cx) / 2) + "' y='" + (By + 16) + G + "?</text>";
  } else {
    s += "<text x='" + Ax + "' y='" + (Ay - 6) + F + "A</text>";
    s += "<text x='" + (Bx - 10) + "' y='" + (By - 6) + F + "B</text>";
    s += "<text x='" + (Cx + 10) + "' y='" + (Cy - 6) + F + "C</text>";
    s += "<text x='" + (Mx + 10) + "' y='" + (My + 4) + F + "M</text>";
    s += "<text x='" + (Nx - 10) + "' y='" + (Ny + 4) + F + "N</text>";
    s += "<text x='" + Math.round((Ax + Mx) / 2 + 10) + "' y='" + Math.round((Ay + My) / 2) + S + a + "</text>";
    s += "<text x='" + Math.round((Ax + Bx) / 2 - 10) + "' y='" + Math.round((Ay + By) / 2) + E + b + "</text>";
    s += "<text x='" + Math.round((Mx + Nx) / 2) + "' y='" + (My + 16) + G + m + "</text>";
    s += "<text x='" + Math.round((Bx + Cx) / 2) + "' y='" + (By - 10) + G + "?</text>";
  }
  s += "</svg>";
  return s;
}
// boite a moustaches sur axe gradue : les 5 valeurs se lisent sur l axe, jamais ecrites
function svgBox(vmin, q1, med, q3, vmax, xmax, step) {
  var u = Math.round(300 / xmax);
  var ox = 20, y = 32, w = 340, h = 68;
  function px(v) { return ox + Math.round(v * u); }
  var s = "";
  s += "<svg role='img' aria-label='Boite a moustaches' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var g;
  for (g = 0; g <= xmax; g++) {
    s += "<line x1='" + px(g) + "' y1='" + (y + 9) + "' x2='" + px(g) + "' y2='" + (y + 15) + "' stroke='#475569' stroke-width='1'/>";
    if (g % step === 0) s += "<text x='" + px(g) + "' y='" + (y + 27) + "' font-size='9' fill='#64748b' text-anchor='middle'>" + g + "</text>";
  }
  s += "<line x1='" + ox + "' y1='" + (y + 12) + "' x2='" + px(xmax) + "' y2='" + (y + 12) + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + px(vmin) + "' y1='" + (y - 5) + "' x2='" + px(vmin) + "' y2='" + (y + 5) + "' stroke='#2563eb' stroke-width='3'/>";
  s += "<line x1='" + px(vmax) + "' y1='" + (y - 5) + "' x2='" + px(vmax) + "' y2='" + (y + 5) + "' stroke='#2563eb' stroke-width='3'/>";
  s += "<line x1='" + px(vmin) + "' y1='" + y + "' x2='" + px(q1) + "' y2='" + y + "' stroke='#2563eb' stroke-width='3'/>";
  s += "<line x1='" + px(q3) + "' y1='" + y + "' x2='" + px(vmax) + "' y2='" + y + "' stroke='#2563eb' stroke-width='3'/>";
  s += "<rect x='" + px(q1) + "' y='" + (y - 9) + "' width='" + (px(q3) - px(q1)) + "' height='18' fill='#bfdbfe' stroke='#1d4ed8' stroke-width='2'/>";
  s += "<line x1='" + px(med) + "' y1='" + (y - 9) + "' x2='" + px(med) + "' y2='" + (y + 9) + "' stroke='#1d4ed8' stroke-width='3'/>";
  s += "</svg>";
  return s;
}
// histogramme : barres contigues, axe des effectifs gradue, bornes de classes sur l axe x
function svgHist(bounds, counts) {
  var n = counts.length;
  var maxC = 0, i;
  for (i = 0; i < n; i++) { if (counts[i] > maxC) maxC = counts[i]; }
  var u = Math.min(18, Math.round(120 / maxC));
  var bw = 52, ox = 34, oy = 22;
  var w = ox + n * bw + 14, hh = oy + maxC * u + 42;
  var s = "";
  s += "<svg role='img' aria-label='Histogramme' viewBox='0 0 " + w + " " + hh + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + hh + "' fill='#f8fafc'/>";
  var g;
  for (g = 1; g <= maxC; g++) {
    s += "<line x1='" + (ox - 4) + "' y1='" + (oy + maxC * u - g * u) + "' x2='" + (ox + n * bw) + "' y2='" + (oy + maxC * u - g * u) + "' stroke='#e2e8f0' stroke-width='1'/>";
    s += "<text x='" + (ox - 8) + "' y='" + (oy + maxC * u - g * u + 4) + "' font-size='11' fill='#64748b' text-anchor='end'>" + g + "</text>";
  }
  for (i = 0; i < n; i++) {
    var x1 = ox + i * bw, hgt = counts[i] * u;
    s += "<rect x='" + x1 + "' y='" + (oy + maxC * u - hgt) + "' width='" + bw + "' height='" + hgt + "' fill='#3b82f6' stroke='#1d4ed8' stroke-width='1'/>";
  }
  for (i = 0; i <= n; i++) {
    s += "<text x='" + (ox + i * bw) + "' y='" + (oy + maxC * u + 16) + "' font-size='11' fill='#64748b' text-anchor='middle'>" + bounds[i] + "</text>";
  }
  s += "<line x1='" + (ox - 4) + "' y1='" + (oy + maxC * u) + "' x2='" + (ox + n * bw) + "' y2='" + (oy + maxC * u) + "' stroke='#334155' stroke-width='2'/>";
  s += "<line x1='" + (ox - 4) + "' y1='" + (oy - 8) + "' x2='" + (ox - 4) + "' y2='" + (oy + maxC * u) + "' stroke='#334155' stroke-width='2'/>";
  s += "</svg>";
  return s;
}
// camembert : secteurs colores, lettres au centre, angles en degres ; total 360 ou 180 (semi-circulaire)
function svgPie(names, angles, total, hideAngles) {
  var cx = 100, cy = 100, r = 66;
  var cols = ["#2563eb", "#dc2626", "#16a34a", "#d97706"];
  var s = "";
  s += "<svg role='img' aria-label='Diagramme circulaire' viewBox='0 0 200 200' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='200' height='200' fill='#f8fafc'/>";
  var a0 = (total === 180) ? -180 : -90, i;
  for (i = 0; i < angles.length; i++) {
    var a1 = a0, a2 = a0 + angles[i];
    var large = angles[i] >= 180 ? 1 : 0;
    var x1 = Math.round(cx + r * Math.cos(a1 * Math.PI / 180)), y1 = Math.round(cy + r * Math.sin(a1 * Math.PI / 180));
    var x2 = Math.round(cx + r * Math.cos(a2 * Math.PI / 180)), y2 = Math.round(cy + r * Math.sin(a2 * Math.PI / 180));
    s += "<path d='M " + cx + " " + cy + " L " + x1 + " " + y1 + " A " + r + " " + r + " 0 " + large + " 1 " + x2 + " " + y2 + " Z' fill='" + cols[i % cols.length] + "' stroke='#ffffff' stroke-width='2'/>";
    var am = (a1 + a2) / 2;
    var lx = Math.round(cx + 0.55 * r * Math.cos(am * Math.PI / 180)), ly = Math.round(cy + 0.55 * r * Math.sin(am * Math.PI / 180));
    s += "<text x='" + lx + "' y='" + (ly + 4) + "' font-size='12' fill='#ffffff' text-anchor='middle'>" + names[i] + "</text>";
    var tx = Math.round(cx + 1.22 * r * Math.cos(am * Math.PI / 180)), ty = Math.round(cy + 1.22 * r * Math.sin(am * Math.PI / 180));
    if (!hideAngles) s += "<text x='" + tx + "' y='" + (ty + 4) + "' font-size='10' fill='#334155' text-anchor='middle'>" + angles[i] + "</text>";
    a0 = a2;
  }
  s += "</svg>";
  return s;
}
// deux boites a moustaches empilees sur un meme axe gradue (series A et B)
function svgBox2(A, B, xmax, step) {
  var u = Math.round(300 / xmax);
  var ox = 20, w = 340, h = 122;
  function px(v) { return ox + Math.round(v * u); }
  var s = "";
  s += "<svg role='img' aria-label='Deux boites a moustaches' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var g;
  for (g = 0; g <= xmax; g++) {
    s += "<line x1='" + px(g) + "' y1='16' x2='" + px(g) + "' y2='100' stroke='#e2e8f0' stroke-width='1'/>";
    if (g % step === 0) s += "<text x='" + px(g) + "' y='114' font-size='9' fill='#64748b' text-anchor='middle'>" + g + "</text>";
  }
  s += "<line x1='" + ox + "' y1='106' x2='" + px(xmax) + "' y2='106' stroke='#334155' stroke-width='2'/>";
  function box(vals, y, lbl, col, fill) {
    var t = "";
    t += "<text x='6' y='" + (y + 4) + "' font-size='11' fill='#334155'>" + lbl + "</text>";
    t += "<line x1='" + px(vals[0]) + "' y1='" + (y - 5) + "' x2='" + px(vals[0]) + "' y2='" + (y + 5) + "' stroke='" + col + "' stroke-width='3'/>";
    t += "<line x1='" + px(vals[4]) + "' y1='" + (y - 5) + "' x2='" + px(vals[4]) + "' y2='" + (y + 5) + "' stroke='" + col + "' stroke-width='3'/>";
    t += "<line x1='" + px(vals[0]) + "' y1='" + y + "' x2='" + px(vals[1]) + "' y2='" + y + "' stroke='" + col + "' stroke-width='3'/>";
    t += "<line x1='" + px(vals[3]) + "' y1='" + y + "' x2='" + px(vals[4]) + "' y2='" + y + "' stroke='" + col + "' stroke-width='3'/>";
    t += "<rect x='" + px(vals[1]) + "' y='" + (y - 9) + "' width='" + (px(vals[3]) - px(vals[1])) + "' height='18' fill='" + fill + "' stroke='" + col + "' stroke-width='2'/>";
    t += "<line x1='" + px(vals[2]) + "' y1='" + (y - 9) + "' x2='" + px(vals[2]) + "' y2='" + (y + 9) + "' stroke='" + col + "' stroke-width='3'/>";
    return t;
  }
  s += box(A, 34, "A", "#2563eb", "#bfdbfe");
  s += box(B, 78, "B", "#dc2626", "#fee2e2");
  s += "</svg>";
  return s;
}
// courbe des frequences cumulees croissantes : axe x 0..20, axe y 0..100 (paliers 25/50/75/100)
function svgFCC(x0, q1, med, q3, x4, lvl) {
  var ox = 30, oy = 20, w = 340, h = 240;
  function px(v) { return ox + v * 15; }
  function py(p) { return oy + (100 - p) * 2; }
  var s = "";
  s += "<svg role='img' aria-label='Courbe des frequences cumulees croissantes' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  var g;
  for (g = 0; g <= 20; g++) s += "<line x1='" + px(g) + "' y1='" + oy + "' x2='" + px(g) + "' y2='" + py(0) + "' stroke='#e2e8f0' stroke-width='1'/>";
  for (g = 0; g <= 100; g += 25) s += "<line x1='" + ox + "' y1='" + py(g) + "' x2='" + px(20) + "' y2='" + py(g) + "' stroke='#e2e8f0' stroke-width='1'/>";
  s += "<line x1='" + ox + "' y1='" + py(0) + "' x2='" + px(20) + "' y2='" + py(0) + "' stroke='#334155' stroke-width='2'/>";
  s += "<line x1='" + ox + "' y1='" + oy + "' x2='" + ox + "' y2='" + py(0) + "' stroke='#334155' stroke-width='2'/>";
  for (g = 0; g <= 20; g += 2) s += "<text x='" + px(g) + "' y='" + (py(0) + 14) + "' font-size='9' fill='#64748b' text-anchor='middle'>" + g + "</text>";
  for (g = 0; g <= 100; g += 25) s += "<text x='" + (ox - 5) + "' y='" + (py(g) + 3) + "' font-size='9' fill='#64748b' text-anchor='end'>" + g + "</text>";
  s += "<line x1='" + ox + "' y1='" + py(lvl) + "' x2='" + px(20) + "' y2='" + py(lvl) + "' stroke='#dc2626' stroke-width='2' stroke-dasharray='5 4'/>";
  var pts = [[x0, 0], [q1, 25], [med, 50], [q3, 75], [x4, 100]];
  var d = "M " + px(x0) + " " + py(0);
  var k;
  for (k = 1; k < 5; k++) d += " L " + px(pts[k][0]) + " " + py(pts[k][1]);
  s += "<path d='" + d + "' fill='none' stroke='#2563eb' stroke-width='3'/>";
  s += "</svg>";
  return s;
}
// triangle rectangle d angle remarquable : hypotenuse hypLen, angle ang, cote demande marque "?"
// le grand cote de l angle droit est toujours horizontal (figure large)
// double Pythagore : ABC rectangle en B, AFC rectangle en F (hypotenuse AC commune)
// A et C poses sur un axe, B sur le cercle de diametre [AC] au-dessus, F en dessous
function svgDoubleTri(a, b, d) {
  var hyp = Math.round(Math.sqrt(a * a + b * b));
  var e = Math.round(Math.sqrt(hyp * hyp - d * d));
  var Bx = a * a / hyp, By = a * b / hyp;
  var Fx = d * d / hyp, Fy = -d * e / hyp;
  var u = Math.min(20, 250 / hyp, 110 / (By - Fy));
  var m = 32;
  function px(x) { return Math.round(m + x * u); }
  function py(y) { return Math.round(m + (By - y) * u); }
  var w = Math.round(hyp * u + 2 * m), hh = Math.round((By - Fy) * u + 2 * m);
  var s = "";
  s += "<svg role='img' aria-label='Deux triangles rectangles' viewBox='0 0 " + w + " " + hh + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + hh + "' fill='#f8fafc'/>";
  s += "<path d='M " + px(0) + " " + py(0) + " L " + px(Bx) + " " + py(By) + " L " + px(hyp) + " " + py(0) + " Z' fill='none' stroke='#2563eb' stroke-width='3'/>";
  s += "<path d='M " + px(0) + " " + py(0) + " L " + px(Fx) + " " + py(Fy) + " L " + px(hyp) + " " + py(0) + " Z' fill='none' stroke='#dc2626' stroke-width='3'/>";
  var k = 9 / u;
  var b1x = Bx + k * (-Bx / a), b1y = By + k * (-By / a);
  var b3x = Bx + k * ((hyp - Bx) / b), b3y = By + k * (-By / b);
  var b2x = b1x + k * ((hyp - Bx) / b), b2y = b1y + k * (-By / b);
  s += "<path d='M " + px(b1x) + " " + py(b1y) + " L " + px(b2x) + " " + py(b2y) + " L " + px(b3x) + " " + py(b3y) + "' fill='none' stroke='#2563eb' stroke-width='2'/>";
  var f1x = Fx + k * (-Fx / d), f1y = Fy + k * (-Fy / d);
  var f3x = Fx + k * ((hyp - Fx) / e), f3y = Fy + k * (-Fy / e);
  var f2x = f1x + k * ((hyp - Fx) / e), f2y = f1y + k * (-Fy / e);
  s += "<path d='M " + px(f1x) + " " + py(f1y) + " L " + px(f2x) + " " + py(f2y) + " L " + px(f3x) + " " + py(f3y) + "' fill='none' stroke='#dc2626' stroke-width='2'/>";
  s += "<text x='" + (px(0) - 10) + "' y='" + (py(0) + 16) + "' font-size='15' fill='#334155' text-anchor='end'>A</text>";
  s += "<text x='" + (px(hyp) + 10) + "' y='" + (py(0) + 16) + "' font-size='15' fill='#334155' text-anchor='start'>C</text>";
  s += "<text x='" + px(Bx) + "' y='" + (py(By) - 8) + "' font-size='15' fill='#334155' text-anchor='middle'>B</text>";
  s += "<text x='" + px(Fx) + "' y='" + (py(Fy) + 18) + "' font-size='15' fill='#334155' text-anchor='middle'>F</text>";
  s += "<text x='" + (px(Bx / 2) - 12) + "' y='" + (py(By / 2) - 4) + "' font-size='14' fill='#2563eb' text-anchor='end'>" + a + "</text>";
  s += "<text x='" + px((Bx + hyp) / 2) + "' y='" + (py(By / 2) - 8) + "' font-size='14' fill='#2563eb' text-anchor='middle'>" + b + "</text>";
  s += "<text x='" + (px(Fx / 2) - 12) + "' y='" + (py(Fy / 2) + 14) + "' font-size='14' fill='#dc2626' text-anchor='end'>" + d + "</text>";
  s += "<text x='" + px((Fx + hyp) / 2) + "' y='" + (py(Fy / 2) + 16) + "' font-size='15' fill='#dc2626' text-anchor='middle'>?</text>";
  s += "</svg>";
  return s;
}
function svgTriRemark(ang, hypLen, side, givenLen) {
  var rad = ang * Math.PI / 180;
  var adjL = hypLen * Math.cos(rad), oppL = hypLen * Math.sin(rad);
  var wide = oppL > adjL;
  var L1 = wide ? oppL : adjL;
  var L2 = wide ? adjL : oppL;
  var u = Math.min(22, 240 / L1);
  var m = 26;
  var w = Math.round(L1 * u + 2 * m), hh = Math.round(L2 * u + 2 * m);
  function px(x) { return Math.round(m + x * u); }
  function py(y) { return Math.round(m + (L2 - y) * u); }
  var s = "";
  s += "<svg role='img' aria-label='Triangle rectangle' class='sq' viewBox='0 0 " + w + " " + hh + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + hh + "' fill='#f8fafc'/>";
  var sq2 = 10, d2 = "", k2, n2 = 8, th, t0, t1, tm;
  if (!wide) {
    // A bas gauche, angle droit en C bas droite, B haut droite : adjacent horizontal, oppose vertical
    s += "<path d='M " + px(0) + " " + py(0) + " L " + px(L1) + " " + py(0) + " L " + px(L1) + " " + py(L2) + " Z' fill='none' stroke='#2563eb' stroke-width='3'/>";
    s += "<path d='M " + (px(L1) - sq2) + " " + py(0) + " L " + (px(L1) - sq2) + " " + (py(0) - sq2) + " L " + px(L1) + " " + (py(0) - sq2) + "' fill='none' stroke='#2563eb' stroke-width='2'/>";
    t0 = 0; t1 = Math.atan(L2 / L1);
    for (k2 = 0; k2 <= n2; k2++) { th = t0 + (t1 - t0) * k2 / n2; d2 += (k2 === 0 ? "M " : " L ") + px((16 / u) * Math.cos(th)) + " " + py((16 / u) * Math.sin(th)); }
    s += "<path d='" + d2 + "' fill='none' stroke='#dc2626' stroke-width='2'/>";
    tm = (t0 + t1) / 2;
    s += "<text x='" + px((30 / u) * Math.cos(tm)) + "' y='" + (py((30 / u) * Math.sin(tm)) + 5) + "' font-size='16' fill='#dc2626' text-anchor='middle'>" + ang + "&#176;</text>";
    var hxA = L1 / 2 - (L2 / hypLen) * (20 / u), hyA = L2 / 2 + (L1 / hypLen) * (20 / u);
    s += "<text x='" + px(hxA) + "' y='" + (py(hyA) + 5) + "' font-size='15' fill='#334155' text-anchor='middle'>" + (givenLen ? "?" : hypLen) + "</text>";
    if (side === "oppose") {
      s += "<text x='" + (px(L1) + 10) + "' y='" + (py(L2 / 2) + 5) + "' font-size='15' fill='#dc2626' text-anchor='start'>" + (givenLen ? givenLen : "?") + "</text>";
    } else {
      s += "<text x='" + px(L1 / 2) + "' y='" + (py(0) + 20) + "' font-size='15' fill='#dc2626' text-anchor='middle'>" + (givenLen ? givenLen : "?") + "</text>";
    }
  } else {
    // A bas gauche, angle droit en C haut gauche, B haut droite : adjacent vertical, oppose horizontal
    s += "<path d='M " + px(0) + " " + py(0) + " L " + px(0) + " " + py(L2) + " L " + px(L1) + " " + py(L2) + " Z' fill='none' stroke='#2563eb' stroke-width='3'/>";
    s += "<path d='M " + (px(0) + sq2) + " " + py(L2) + " L " + (px(0) + sq2) + " " + (py(L2) + sq2) + " L " + px(0) + " " + (py(L2) + sq2) + "' fill='none' stroke='#2563eb' stroke-width='2'/>";
    t0 = Math.atan(L2 / L1); t1 = Math.PI / 2;
    for (k2 = 0; k2 <= n2; k2++) { th = t0 + (t1 - t0) * k2 / n2; d2 += (k2 === 0 ? "M " : " L ") + px((16 / u) * Math.cos(th)) + " " + py((16 / u) * Math.sin(th)); }
    s += "<path d='" + d2 + "' fill='none' stroke='#dc2626' stroke-width='2'/>";
    tm = (t0 + t1) / 2;
    s += "<text x='" + px((30 / u) * Math.cos(tm)) + "' y='" + (py((30 / u) * Math.sin(tm)) + 5) + "' font-size='16' fill='#dc2626' text-anchor='middle'>" + ang + "&#176;</text>";
    var hxB = L1 / 2 + (L2 / hypLen) * (20 / u), hyB = L2 / 2 - (L1 / hypLen) * (20 / u);
    s += "<text x='" + px(hxB) + "' y='" + (py(hyB) + 5) + "' font-size='15' fill='#334155' text-anchor='middle'>" + (givenLen ? "?" : hypLen) + "</text>";
    if (side === "oppose") {
      s += "<text x='" + px(L1 / 2) + "' y='" + (py(L2) - 10) + "' font-size='15' fill='#dc2626' text-anchor='middle'>" + (givenLen ? givenLen : "?") + "</text>";
    } else {
      s += "<text x='" + (px(0) - 10) + "' y='" + (py(L2 / 2) + 5) + "' font-size='15' fill='#dc2626' text-anchor='end'>" + (givenLen ? givenLen : "?") + "</text>";
    }
  }
  s += "</svg>";
  return s;
}// triangle rectangle pose sur le quadrillage : cotes cotes, angle droit et angle alpha marques
function svgTri(h, v, atB) {
  var hyp = Math.round(Math.sqrt(h * h + v * v));
  var u = 25;
  if (h * u > 240 || v * u > 240) u = Math.min(Math.floor(240 / h), Math.floor(240 / v));
  var m = 26;
  var w = h * u + 2 * m, hh = v * u + 2 * m;
  function px(x) { return Math.round(m + x * u); }
  function py(y) { return Math.round(m + (v - y) * u); }
  var s = "";
  s += "<svg role='img' aria-label='Triangle rectangle' class='sq' viewBox='0 0 " + w + " " + hh + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + hh + "' fill='#f8fafc'/>";
  var g;
  for (g = 0; g <= h; g++) s += "<line x1='" + px(g) + "' y1='" + py(v) + "' x2='" + px(g) + "' y2='" + py(0) + "' stroke='#e2e8f0' stroke-width='1'/>";
  for (g = 0; g <= v; g++) s += "<line x1='" + px(0) + "' y1='" + py(g) + "' x2='" + px(h) + "' y2='" + py(g) + "' stroke='#e2e8f0' stroke-width='1'/>";
  s += "<path d='M " + px(0) + " " + py(0) + " L " + px(h) + " " + py(0) + " L " + px(0) + " " + py(v) + " Z' fill='none' stroke='#2563eb' stroke-width='3'/>";
  var sq = 10;
  s += "<path d='M " + (px(0) + sq) + " " + py(0) + " L " + (px(0) + sq) + " " + (py(0) - sq) + " L " + px(0) + " " + (py(0) - sq) + "' fill='none' stroke='#2563eb' stroke-width='2'/>";
  var bx, by, t0, t1;
  if (atB) { bx = h; by = 0; t0 = Math.PI - Math.atan(v / h); t1 = Math.PI; }
  else { bx = 0; by = v; t0 = -Math.PI / 2; t1 = -Math.atan(v / h); }
  var d2 = "", k2, n2 = 8;
  for (k2 = 0; k2 <= n2; k2++) {
    var th = t0 + (t1 - t0) * k2 / n2;
    d2 += (k2 === 0 ? "M " : " L ") + px(bx + (16 / u) * Math.cos(th)) + " " + py(by + (16 / u) * Math.sin(th));
  }
  s += "<path d='" + d2 + "' fill='none' stroke='#dc2626' stroke-width='2'/>";
  var tm = (t0 + t1) / 2;
  s += "<text x='" + px(bx + (30 / u) * Math.cos(tm)) + "' y='" + (py(by + (30 / u) * Math.sin(tm)) + 5) + "' font-size='16' fill='#dc2626' text-anchor='middle'>&#945;</text>";
  s += "<text x='" + px(h / 2) + "' y='" + (py(0) + 18) + "' font-size='15' fill='#334155' text-anchor='middle'>" + h + "</text>";
  s += "<text x='" + (px(0) - 10) + "' y='" + (py(v / 2) + 5) + "' font-size='15' fill='#334155' text-anchor='end'>" + v + "</text>";
  var nx = h / 2 + (v / hyp) * (20 / u), ny = v / 2 + (h / hyp) * (20 / u);
  s += "<text x='" + px(nx) + "' y='" + (py(ny) + 5) + "' font-size='15' fill='#334155' text-anchor='middle'>" + hyp + "</text>";
  s += "</svg>";
  return s;
}
// parabole y = ax^2 + bx + c : Bezier quadratique exacte (point de controle = intersection des tangentes)
function svgParab2(c, a, b, cc, color) {
  var x0 = c.xmin, x1 = c.xmax;
  var y0 = a * x0 * x0 + b * x0 + cc, y1 = a * x1 * x1 + b * x1 + cc;
  var xm = (x0 + x1) / 2;
  var ym = a * x0 * x1 + b * (x0 + x1) / 2 + cc;
  return "<path d='M " + svgPX(c, x0) + " " + svgPY(c, y0) + " Q " + svgPX(c, xm) + " " + svgPY(c, ym) + " " + svgPX(c, x1) + " " + svgPY(c, y1) + "' fill='none' stroke='" + color + "' stroke-width='3'/>";
}
// arbre pondere a deux niveaux : segments, etiquettes de branches, noeuds A et B (barre = contraire)
function svgTree(l) {
  function lbl(x, y, t) {
    var col = t === "?" ? "#dc2626" : "#334155";
    return "<text x='" + x + "' y='" + y + "' font-size='11' fill='" + col + "' text-anchor='middle'>" + t + "</text>";
  }
  var s = "";
  s += "<svg role='img' aria-label='Arbre de probabilites' viewBox='0 0 340 200' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='340' height='200' fill='#f8fafc'/>";
  s += "<line x1='30' y1='100' x2='150' y2='55' stroke='#64748b' stroke-width='2'/>";
  s += "<line x1='30' y1='100' x2='150' y2='145' stroke='#64748b' stroke-width='2'/>";
  s += "<line x1='150' y1='55' x2='270' y2='30' stroke='#64748b' stroke-width='2'/>";
  s += "<line x1='150' y1='55' x2='270' y2='80' stroke='#64748b' stroke-width='2'/>";
  s += "<line x1='150' y1='145' x2='270' y2='120' stroke='#64748b' stroke-width='2'/>";
  s += "<line x1='150' y1='145' x2='270' y2='170' stroke='#64748b' stroke-width='2'/>";
  s += lbl(90, 70, l.pA);
  s += lbl(90, 137, l.pAbar);
  s += lbl(210, 36, l.pAB);
  s += lbl(210, 61, l.pABbar);
  s += lbl(210, 126, l.pAnB);
  s += lbl(210, 151, l.pAnBbar);
  s += "<circle cx='30' cy='100' r='3' fill='#334155'/>";
  s += "<text x='150' y='59' font-size='13' fill='#334155' text-anchor='middle'>A</text>";
  s += "<text x='150' y='149' font-size='13' fill='#334155' text-anchor='middle'>A</text>";
  s += "<line x1='144' y1='137' x2='156' y2='137' stroke='#334155' stroke-width='2'/>";
  s += "<text x='270' y='34' font-size='13' fill='#334155' text-anchor='middle'>B</text>";
  s += "<text x='270' y='84' font-size='13' fill='#334155' text-anchor='middle'>B</text>";
  s += "<line x1='264' y1='72' x2='276' y2='72' stroke='#334155' stroke-width='2'/>";
  s += "<text x='270' y='124' font-size='13' fill='#334155' text-anchor='middle'>B</text>";
  s += "<text x='270' y='174' font-size='13' fill='#334155' text-anchor='middle'>B</text>";
  s += "<line x1='264' y1='162' x2='276' y2='162' stroke='#334155' stroke-width='2'/>";
  s += "</svg>";
  return s;
}
// tableau de signes trace : 1 racine (affine, r2 = null) ou 2 racines, colonnes a positions variables
// negMid : 2 racines -> f negatif entre elles ; 1 racine -> f negatif a gauche de r1
// pointe de fleche orientee (dx, dy) : petit triangle place en (x, y)
function svgArrowHead(x, y, dx, dy, col) {
  var len = Math.sqrt(dx * dx + dy * dy);
  var ux = dx / len, uy = dy / len;
  var bx = x - 9 * ux, by = y - 9 * uy;
  var px = -uy, py = ux;
  return "<path d='M " + x + " " + y + " L " + Math.round(bx + 4 * px) + " " + Math.round(by + 4 * py) + " L " + Math.round(bx - 4 * px) + " " + Math.round(by - 4 * py) + " Z' fill='" + col + "'/>";
}
// tableau de variations : x de xL a xR (defaut : -inf/+inf), changement de sens en h, fleches et valeur k du sommet
function svgVarTable(h, k, up, xL, xR) {
  var W = 340, H = 62, lab = 40, top = 26, j = 160;
  var yHi = 36, yLo = 54;
  var yA = up ? yHi : yLo;
  var yB = up ? yLo : yHi;
  var s = "";
  s += "<svg role='img' aria-label='Tableau de variations' viewBox='0 0 " + W + " " + H + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + W + "' height='" + H + "' fill='#f8fafc'/>";
  s += "<line x1='0' y1='" + top + "' x2='" + W + "' y2='" + top + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + lab + "' y1='0' x2='" + lab + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + j + "' y1='" + top + "' x2='" + j + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  s += "<text x='" + (lab / 2) + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle' font-style='italic'>x</text>";
  s += "<text x='" + (lab / 2) + "' y='49' font-size='11' fill='#0f172a' text-anchor='middle' font-style='italic'>f(x)</text>";
  s += "<text x='" + (lab + 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='start'>" + (xL === undefined ? "-&#8734;" : xL) + "</text>";
  s += "<text x='" + j + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle'>" + h + "</text>";
  s += "<text x='" + (W - 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='end'>" + (xR === undefined ? "+&#8734;" : xR) + "</text>";
  var x0a = lab + 12, x1a = j - 14, x0b = j + 14, x1b = W - 12;
  s += "<rect x='" + (j - 13) + "' y='38' width='26' height='14' fill='#f8fafc'/>";
  s += "<line x1='" + x0a + "' y1='" + yA + "' x2='" + x1a + "' y2='" + yB + "' stroke='#2563eb' stroke-width='2'/>";
  s += svgArrowHead(x1a, yB, x1a - x0a, yB - yA, "#2563eb");
  s += "<line x1='" + x0b + "' y1='" + yB + "' x2='" + x1b + "' y2='" + yA + "' stroke='#2563eb' stroke-width='2'/>";
  s += svgArrowHead(x1b, yA, x1b - x0b, yA - yB, "#2563eb");
  s += "<text x='" + j + "' y='50' font-size='12' fill='#0f172a' text-anchor='middle'>" + k + "</text>";
  s += "</svg>";
  return s;
}
// ---------- courbes a plusieurs variations (lecture graphique) ----------
// Points cles a coordonnees entieres : zeros (y=0) et extrema (maxima positifs,
// minima negatifs) alternes. La courbe est un chemin lisse (Bezier cubiques,
// tangente horizontale aux extrema), prolonge jusqu aux bords du cadre le long
// des tangentes. Aucune formule algebrique : seule la lecture graphique compte.
function wavePts(rng, k) {
  var nG = 2 * k;
  var extra = nG >= 8 ? 0 : ri(rng, 0, Math.min(3, 8 - nG));
  var gaps = [];
  var i;
  for (i = 0; i < nG; i++) gaps.push(1);
  for (var e = 0; e < extra; e++) gaps[Math.floor(rng() * nG)]++;
  var x = -4 + ri(rng, 0, 8 - nG - extra);
  var up = rng() < 0.5;
  var pts = [];
  for (var j = 0; j <= 2 * k; j++) {
    if (j % 2 === 0) pts.push({ x: x, y: 0, ext: false });
    else { pts.push({ x: x, y: (up ? ri(rng, 1, 3) : -ri(rng, 1, 3)), ext: true }); up = !up; }
    if (j < nG) x += gaps[j];
  }
  return pts;
}
function waveTan(pts, i) {
  if (pts[i].ext) return { x: 1, y: 0 };
  var a = pts[i > 0 ? i - 1 : i], b = pts[i < pts.length - 1 ? i + 1 : i];
  var dx = b.x - a.x, dy = b.y - a.y;
  var l = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: dx / l, y: dy / l };
}
// point d ancre d une queue : avance depuis (px, py) le long de (tx, ty) jusqu a sortir du cadre
function waveTail(px, py, tx, ty, c) {
  var s = (tx > 0) ? (c.xmax - px) / tx : (px - c.xmin) / (-tx);
  if (ty > 0.001) s = Math.min(s, (c.ymax - py) / ty);
  if (ty < -0.001) s = Math.min(s, (py - c.ymin) / (-ty));
  if (s < 0) s = 0;
  return { x: px + s * tx, y: py + s * ty };
}
function svgWave(c, pts, color) {
  var d = "";
  var t0 = waveTan(pts, 0);
  var tl = waveTail(pts[0].x, pts[0].y, -t0.x, -t0.y, c);
  d += "M " + Math.round(svgPX(c, tl.x)) + " " + Math.round(svgPY(c, tl.y)) + " L " + svgPX(c, pts[0].x) + " " + svgPY(c, pts[0].y);
  for (var i = 0; i < pts.length - 1; i++) {
    var A = pts[i], B = pts[i + 1];
    var ta = waveTan(pts, i), tb = waveTan(pts, i + 1);
    var dx = (B.x - A.x) / 3;
    d += " C " + Math.round(svgPX(c, A.x + dx * ta.x)) + " " + Math.round(svgPY(c, A.y + dx * ta.y)) + " " + Math.round(svgPX(c, B.x - dx * tb.x)) + " " + Math.round(svgPY(c, B.y - dx * tb.y)) + " " + svgPX(c, B.x) + " " + svgPY(c, B.y);
  }
  var tn = waveTan(pts, pts.length - 1);
  var tr = waveTail(pts[pts.length - 1].x, pts[pts.length - 1].y, tn.x, tn.y, c);
  d += " L " + Math.round(svgPX(c, tr.x)) + " " + Math.round(svgPY(c, tr.y));
  return "<path d='" + d + "' fill='none' stroke='" + color + "' stroke-width='3'/>";
}
// controle : chaque arc est monotone (pas d extremum cache, tableau fidelle a la courbe)
function waveMono(pts) {
  for (var i = 0; i < pts.length - 1; i++) {
    var A = pts[i], B = pts[i + 1];
    var ta = waveTan(pts, i), tb = waveTan(pts, i + 1);
    var dx = (B.x - A.x) / 3;
    var c1y = A.y + dx * ta.y, c2y = B.y - dx * tb.y;
    var dir = B.y >= A.y ? 1 : -1;
    var prevY = A.y;
    for (var t = 0.15; t <= 1.001; t += 0.15) {
      var u = 1 - t;
      var yy = u * u * u * A.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * B.y;
      if ((yy - prevY) * dir < -0.02) return false;
      prevY = yy;
    }
  }
  return true;
}
// echantillonne la courbe entiere (arcs + queues) : controles runtime
function waveYs(pts, c) {
  var out = [], i, t;
  var t0 = waveTan(pts, 0);
  var tl = waveTail(pts[0].x, pts[0].y, -t0.x, -t0.y, c);
  for (t = 0; t <= 1.001; t += 0.1) out.push({ x: tl.x + (pts[0].x - tl.x) * t, y: tl.y + (pts[0].y - tl.y) * t });
  for (i = 0; i < pts.length - 1; i++) {
    var A = pts[i], B = pts[i + 1];
    var ta = waveTan(pts, i), tb = waveTan(pts, i + 1);
    var dx = (B.x - A.x) / 3;
    var c1x = A.x + dx * ta.x, c1y = A.y + dx * ta.y, c2x = B.x - dx * tb.x, c2y = B.y - dx * tb.y;
    for (t = 0; t <= 1.001; t += 0.1) {
      var u = 1 - t;
      out.push({ x: u * u * u * A.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * B.x, y: u * u * u * A.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * B.y });
    }
  }
  var pl = pts[pts.length - 1];
  var tn = waveTan(pts, pts.length - 1);
  var tr = waveTail(pl.x, pl.y, tn.x, tn.y, c);
  for (t = 0; t <= 1.001; t += 0.1) out.push({ x: pl.x + (tr.x - pl.x) * t, y: pl.y + (tr.y - pl.y) * t });
  return out;
}
// tableau de signes a N valeurs (1 a 5) : positions aleatoires, signes fournis, bornes xL/xR optionnelles (defaut : -inf/+inf)
function svgSignTableN(rng, vals, signs, xL, xR) {
  var W = 340, H = 62, lab = 40, top = 26;
  var n = vals.length;
  var lines = [];
  var i;
  if (n === 1) {
    lines.push(150 + Math.floor(rng() * 60));
  } else {
    for (i = 0; i < n; i++) {
      var base = 90 + (i + 0.5) * (210 / n);
      lines.push(Math.round(base + (rng() - 0.5) * Math.min(18, 210 / n - 26)));
    }
  }
  var s = "";
  s += "<svg role='img' aria-label='Tableau de signes' viewBox='0 0 " + W + " " + H + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + W + "' height='" + H + "' fill='#f8fafc'/>";
  s += "<line x1='0' y1='" + top + "' x2='" + W + "' y2='" + top + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + lab + "' y1='0' x2='" + lab + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  for (i = 0; i < n; i++) s += "<line x1='" + lines[i] + "' y1='" + top + "' x2='" + lines[i] + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  s += "<text x='" + (lab / 2) + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle' font-style='italic'>x</text>";
  s += "<text x='" + (lab / 2) + "' y='49' font-size='11' fill='#0f172a' text-anchor='middle' font-style='italic'>f(x)</text>";
  s += "<text x='" + (lab + 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='start'>" + (xL === undefined ? "-&#8734;" : xL) + "</text>";
  for (i = 0; i < n; i++) s += "<text x='" + lines[i] + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle'>" + vals[i] + "</text>";
  s += "<text x='" + (W - 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='end'>" + (xR === undefined ? "+&#8734;" : xR) + "</text>";
  var bounds = [lab].concat(lines).concat([W]);
  for (i = 0; i <= n; i++) {
    var cx = Math.round((bounds[i] + bounds[i + 1]) / 2);
    s += "<text x='" + cx + "' y='51' font-size='15' fill='#0f172a' text-anchor='middle'>" + signs[i] + "</text>";
  }
  for (i = 0; i < n; i++) {
    s += "<rect x='" + (lines[i] - 8) + "' y='" + (top + 5) + "' width='16' height='13' fill='#f8fafc'/>";
    s += "<text x='" + lines[i] + "' y='" + (top + 15) + "' font-size='11' fill='#0f172a' text-anchor='middle'>0</text>";
  }
  s += "</svg>";
  return s;
}
// tableau de variations a N extrema (1 a 4) : fleches alternees, valeurs aux jonctions, bornes xL/xR optionnelles (defaut : -inf/+inf)
function svgVarTableN(pts, firstUp, xL, xR) {
  var W = 340, H = 62, lab = 40, top = 26;
  var k = pts.length;
  var yHi = 36, yLo = 54;
  var js = [];
  var i;
  if (k === 1) js.push(160);
  else for (i = 0; i < k; i++) js.push(90 + Math.round(i * (160 / (k - 1))));
  var up = (firstUp === undefined || firstUp === null) ? (pts[0].y > 0) : firstUp;
  var s = "";
  s += "<svg role='img' aria-label='Tableau de variations' viewBox='0 0 " + W + " " + H + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + W + "' height='" + H + "' fill='#f8fafc'/>";
  s += "<line x1='0' y1='" + top + "' x2='" + W + "' y2='" + top + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + lab + "' y1='0' x2='" + lab + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  for (i = 0; i < k; i++) s += "<line x1='" + js[i] + "' y1='" + top + "' x2='" + js[i] + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  s += "<text x='" + (lab / 2) + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle' font-style='italic'>x</text>";
  s += "<text x='" + (lab / 2) + "' y='49' font-size='11' fill='#0f172a' text-anchor='middle' font-style='italic'>f(x)</text>";
  s += "<text x='" + (lab + 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='start'>" + (xL === undefined ? "-&#8734;" : xL) + "</text>";
  for (i = 0; i < k; i++) s += "<text x='" + js[i] + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle'>" + pts[i].x + "</text>";
  s += "<text x='" + (W - 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='end'>" + (xR === undefined ? "+&#8734;" : xR) + "</text>";
  var xPrev = lab + 12;
  for (i = 0; i <= k; i++) {
    var xNext = (i < k) ? js[i] - 14 : W - 12;
    var yA = up ? yLo : yHi;
    var yB = up ? yHi : yLo;
    s += "<line x1='" + xPrev + "' y1='" + yA + "' x2='" + xNext + "' y2='" + yB + "' stroke='#2563eb' stroke-width='2'/>";
    s += svgArrowHead(xNext, yB, xNext - xPrev, yB - yA, "#2563eb");
    if (i < k) xPrev = js[i] + 14;
    up = !up;
  }
  for (i = 0; i < k; i++) {
    s += "<rect x='" + (js[i] - 13) + "' y='38' width='26' height='14' fill='#f8fafc'/>";
    s += "<text x='" + js[i] + "' y='50' font-size='12' fill='#0f172a' text-anchor='middle'>" + pts[i].y + "</text>";
  }
  s += "</svg>";
  return s;
}
function svgSignTable(rng, r1, r2, negMid, xL, xR) {
  var W = 340, H = 62, lab = 40, top = 26;
  var lines = [], vals = [r1], signs;
  if (r2 === null || r2 === undefined) {
    lines = [150 + Math.floor(rng() * 60)];
    signs = negMid ? ["&#8722;", "+"] : ["+", "&#8722;"];
  } else {
    vals.push(r2);
    var j1 = 110 + Math.floor(rng() * 40);
    var j2 = j1 + 70 + Math.floor(rng() * 30);
    lines = [j1, j2];
    signs = negMid ? ["+", "&#8722;", "+"] : ["&#8722;", "+", "&#8722;"];
  }
  var s = "";
  s += "<svg role='img' aria-label='Tableau de signes' viewBox='0 0 " + W + " " + H + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + W + "' height='" + H + "' fill='#f8fafc'/>";
  s += "<line x1='0' y1='" + top + "' x2='" + W + "' y2='" + top + "' stroke='#475569' stroke-width='2'/>";
  s += "<line x1='" + lab + "' y1='0' x2='" + lab + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  var li;
  for (li = 0; li < lines.length; li++) {
    s += "<line x1='" + lines[li] + "' y1='" + top + "' x2='" + lines[li] + "' y2='" + H + "' stroke='#475569' stroke-width='2'/>";
  }
  s += "<text x='" + (lab / 2) + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle' font-style='italic'>x</text>";
  s += "<text x='" + (lab / 2) + "' y='49' font-size='11' fill='#0f172a' text-anchor='middle' font-style='italic'>f(x)</text>";
  s += "<text x='" + (lab + 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='start'>" + (xL === undefined ? "-&#8734;" : xL) + "</text>";
  for (li = 0; li < vals.length; li++) {
    s += "<text x='" + lines[li] + "' y='17' font-size='12' fill='#0f172a' text-anchor='middle'>" + vals[li] + "</text>";
  }
  s += "<text x='" + (W - 8) + "' y='17' font-size='12' fill='#0f172a' text-anchor='end'>" + (xR === undefined ? "+&#8734;" : xR) + "</text>";
  var edges = [lab].concat(lines).concat([W]);
  for (li = 0; li < edges.length - 1; li++) {
    s += "<text x='" + Math.round((edges[li] + edges[li + 1]) / 2) + "' y='51' font-size='15' fill='#0f172a' text-anchor='middle'>" + signs[li] + "</text>";
  }
  for (li = 0; li < lines.length; li++) {
    s += "<rect x='" + (lines[li] - 8) + "' y='" + (top + 5) + "' width='16' height='13' fill='#f8fafc'/>";
    s += "<text x='" + lines[li] + "' y='" + (top + 15) + "' font-size='11' fill='#0f172a' text-anchor='middle'>0</text>";
  }
  s += "</svg>";
  return s;
}
function svgBars(names, vals) {
  var n = vals.length;
  var bw = 34, gap = 18, u = 18, lm = 22;
  var w = lm + n * bw + (n + 1) * gap;
  var h = 200;
  var base = h - 24;
  var s = "";
  s += "<svg role='img' aria-label='Diagramme en barres' class='sq' viewBox='0 0 " + w + " " + h + "' width='100%' style='max-width:340px;display:block;margin:6px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px'>";
  s += "<rect x='0' y='0' width='" + w + "' height='" + h + "' fill='#f8fafc'/>";
  for (var g = 1; g <= 9; g++) {
    s += "<line x1='" + lm + "' y1='" + (base - g * u) + "' x2='" + w + "' y2='" + (base - g * u) + "' stroke='#e2e8f0' stroke-width='1'/>";
    s += "<text x='" + (lm - 7) + "' y='" + (base - g * u + 4) + "' font-size='13' fill='#64748b' text-anchor='end'>" + g + "</text>";
  }
  s += "<line x1='" + lm + "' y1='0' x2='" + lm + "' y2='" + base + "' stroke='#334155' stroke-width='2'/>";
  s += "<line x1='" + lm + "' y1='" + base + "' x2='" + w + "' y2='" + base + "' stroke='#334155' stroke-width='2'/>";
  for (var i = 0; i < n; i++) {
    var x = lm + gap + i * (bw + gap);
    var bh = vals[i] * u;
    s += "<rect x='" + x + "' y='" + (base - bh) + "' width='" + bw + "' height='" + bh + "' fill='#3b82f6' rx='3'/>";
    s += "<text x='" + (x + 17) + "' y='" + (base + 16) + "' font-size='13' fill='#334155' text-anchor='middle'>" + names[i] + "</text>";
  }
  s += "</svg>";
  return s;
}

// === 157. Lecture graphique : image d une droite (2nde/1ere) ===
T.push(function (rng) {
  var niv = pickNiv(rng);
  var kind = ri(rng, 0, 4);
  var c, svg, x0, y0;
  if (kind === 0) {
    var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
    var b = ri(rng, -2, 2);
    x0 = ri(rng, -3, 3);
    y0 = a * x0 + b;
    if (y0 > 4 || y0 < -4) return null;
    c = svgCtx(-4, 4, -4, 4);
    svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  } else if (kind === 1) {
    var a2 = pick(rng, [1, -1]);
    var hv = ri(rng, -2, 2), kv = ri(rng, -2, 2);
    x0 = hv + ri(rng, -2, 2);
    y0 = a2 * (x0 - hv) * (x0 - hv) + kv;
    c = parabWin(a2, hv, kv);
    svg = svgGraph(c, svgParabV(c, a2, hv, kv, "#2563eb"));
  } else if (kind === 2) {
    var pa = pick(rng, [[1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [4, 1], [4, 2]]);
    x0 = pa[0] * pick(rng, [1, -1]);
    y0 = pa[1] * pick(rng, [1, -1]);
    c = svgCtx(-4, 4, -4, 4);
    svg = svgGraph(c, svgHyperb(c, x0 * y0, "#2563eb"));
  } else if (kind === 4) {
    var k4 = ri(rng, 2, niv === "1ere" ? 4 : 3);
    var pts4 = wavePts(rng, k4);
    c = svgCtx(-5, 5, -5, 5);
    var exts4 = [];
    for (var q4 = 0; q4 < pts4.length; q4++) { if (pts4[q4].ext) exts4.push(pts4[q4]); }
    var pe4 = exts4[Math.floor(rng() * exts4.length)];
    x0 = pe4.x;
    y0 = pe4.y;
    svg = svgGraph(c, svgWave(c, pts4, "#2563eb"));
  } else {
    x0 = pick(rng, [1, 4, 9]);
    y0 = Math.sqrt(x0);
    c = svgCtx(-1, 10, -1, 4);
    svg = svgGraph(c, svgRacine(c, "#2563eb"));
  }
  var correct = "" + y0;
  var e1 = "" + (y0 + 1), e2 = "" + (y0 - 1), e3 = "" + (-y0);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Image par lecture graphique", mental: true,
    statement: svg + "La courbe represente la fonction $f$. Lire graphiquement $f(" + x0 + ")$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + x0 + "$, on lit $y=" + y0 + "$ sur le graphique : la courbe passe par le point $(" + x0 + " ; " + y0 + ")$."
  };
});
// === 158. Lecture graphique : antecedent d une droite (2nde/1ere) ===
// Kinds 0 a 4 : antecedent unique (droite, parabole a point marque, hyperbole,
// courbe a variations, racine carree). Kinds 5 et 6 : plusieurs antecedents --
// parabole coupee par la droite en pointilles (2 antecedents par symetrie) et
// courbe a variations coupeant l axe des abscisses (antecedents de 0).
T.push(function (rng) {
  var niv = pickNiv(rng);
  var kind = ri(rng, 0, 6);
  var c, svg, x0, y0;
  var correct, e1, e2, e3, stmtM = null, corrM = null;
  if (kind === 0) {
    var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
    var b = ri(rng, -2, 2);
    x0 = ri(rng, -3, 3);
    y0 = a * x0 + b;
    if (y0 > 4 || y0 < -4) return null;
    c = svgCtx(-4, 4, -4, 4);
    svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  } else if (kind === 1) {
    var a2 = pick(rng, [1, -1]);
    var hv = ri(rng, -2, 2), kv = ri(rng, -2, 2);
    x0 = hv + ri(rng, -2, 2);
    y0 = a2 * (x0 - hv) * (x0 - hv) + kv;
    c = parabWin(a2, hv, kv);
    svg = svgGraph(c, svgParabV(c, a2, hv, kv, "#2563eb") + svgPoint(c, x0, y0));
  } else if (kind === 2) {
    var pa = pick(rng, [[1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [4, 1], [4, 2]]);
    x0 = pa[0] * pick(rng, [1, -1]);
    y0 = pa[1] * pick(rng, [1, -1]);
    c = svgCtx(-4, 4, -4, 4);
    svg = svgGraph(c, svgHyperb(c, x0 * y0, "#2563eb"));
  } else if (kind === 4) {
    var k5 = ri(rng, 2, niv === "1ere" ? 4 : 3);
    var pts5 = wavePts(rng, k5);
    c = svgCtx(-5, 5, -5, 5);
    var exts5 = [];
    for (var q5 = 0; q5 < pts5.length; q5++) { if (pts5[q5].ext) exts5.push(pts5[q5]); }
    var pe5 = exts5[Math.floor(rng() * exts5.length)];
    x0 = pe5.x;
    y0 = pe5.y;
    if (x0 === 0) return null;
    var ys5 = waveYs(pts5, c);
    var hits5 = 0, prevIn5 = false;
    for (var q6 = 0; q6 < ys5.length; q6++) {
      var in5 = Math.abs(ys5[q6].y - y0) < 0.2;
      if (in5 && !prevIn5) hits5++;
      prevIn5 = in5;
    }
    if (hits5 !== 1) return null;
    svg = svgGraph(c, svgWave(c, pts5, "#2563eb") + svgPoint(c, x0, y0));
  } else if (kind === 5) {
    var ap = pick(rng, [1, -1]);
    var hp = ri(rng, -2, 2);
    while (hp === 0) hp = ri(rng, -2, 2);
    var kp = ri(rng, -2, 2);
    var mp = ri(rng, 1, 2);
    var vp = ap * mp * mp + kp;
    c = parabWin(ap, hp, kp);
    svg = svgGraph(c, svgParabV(c, ap, hp, kp, "#2563eb") + svgHLine(c, vp));
    correct = "$x=" + (hp - mp) + "$ ou $x=" + (hp + mp) + "$";
    e1 = "$x=" + (hp - mp) + "$";
    e2 = "$x=" + (-mp) + "$ ou $x=" + mp + "$";
    e3 = "Aucun antecedent";
    stmtM = svg + "La courbe represente la fonction $f$. La droite en pointilles coupe la parabole en deux points. Les antecedents de $" + vp + "$ par $f$ sont :";
    corrM = "La droite $y=" + vp + "$ coupe la parabole en $x=" + (hp - mp) + "$ et $x=" + (hp + mp) + "$ (symetrie autour de l axe $x=" + hp + "$) : les antecedents de $" + vp + "$ sont $" + (hp - mp) + "$ et $" + (hp + mp) + "$.";
  } else if (kind === 6) {
    var pts6 = wavePts(rng, 2);
    if (!waveMono(pts6)) return null;
    c = svgCtx(-5, 5, -5, 5);
    svg = svgGraph(c, svgWave(c, pts6, "#2563eb"));
    var z6 = [];
    for (var q7 = 0; q7 < pts6.length; q7++) { if (!pts6[q7].ext) z6.push(pts6[q7].x); }
    correct = "$x=" + z6[0] + "$ ou $x=" + z6[1] + "$ ou $x=" + z6[2] + "$";
    e1 = "$x=" + z6[0] + "$ ou $x=" + z6[1] + "$";
    var bad6 = z6[1] + pick(rng, [1, -1]);
    if (bad6 === z6[0] || bad6 === z6[2] || bad6 < -4 || bad6 > 4) {
      bad6 = z6[1] - (bad6 - z6[1]);
      if (bad6 === z6[0] || bad6 === z6[2] || bad6 < -4 || bad6 > 4) return null;
    }
    e2 = "$x=" + z6[0] + "$ ou $x=" + bad6 + "$ ou $x=" + z6[2] + "$";
    e3 = "Aucun antecedent";
    stmtM = svg + "La courbe represente la fonction $f$ et coupe l axe des abscisses en trois points. Les antecedents de $0$ par $f$ sont :";
    corrM = "La courbe coupe l axe des abscisses aux points d abscisses $" + z6[0] + "$, $" + z6[1] + "$ et $" + z6[2] + "$ : les antecedents de $0$ par $f$ sont $" + z6[0] + "$, $" + z6[1] + "$ et $" + z6[2] + "$.";
  } else {
    x0 = pick(rng, [1, 4, 9]);
    y0 = Math.sqrt(x0);
    c = svgCtx(-1, 10, -1, 4);
    svg = svgGraph(c, svgRacine(c, "#2563eb"));
  }
  if (stmtM === null) {
    correct = "" + x0;
    e1 = "" + (x0 + 1);
    e2 = "" + (x0 - 1);
    e3 = "" + (-x0);
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Antecedent par lecture graphique", mental: true,
    statement: stmtM !== null ? stmtM : ((kind === 1 || kind === 4) ? (svg + "La courbe represente la fonction $f$. Le point rouge a pour ordonnee $" + y0 + "$ ; son abscisse est :") : (svg + "La courbe represente la fonction $f$. Lire graphiquement l antecedent de $" + y0 + "$ :")),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corrM !== null ? corrM : ((kind === 1 || kind === 4) ? ("Le point rouge a pour abscisse $" + x0 + "$ : un antecedent de $" + y0 + "$ est $" + x0 + "$.") : ("La courbe passe par le point $(" + x0 + " ; " + y0 + ")$ : l antecedent de $" + y0 + "$ est $" + x0 + "$."))
  };
});
T.push(function (rng) {
  var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var b = ri(rng, -2, 2);
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  var correct = "" + a;
  var e1 = "" + (a + 1), e2 = "" + (a - 1), e3 = "" + (-a);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique droites", subtype: "Coefficient directeur (lecture)", mental: true,
    statement: svg + "Le coefficient directeur de la droite representee est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Quand $x$ augmente de 1, $y$ " + (a > 0 ? "augmente" : "diminue") + " de " + Math.abs(a) + " : le coefficient directeur vaut $" + a + "$."
  };
});

// === 160. Lecture graphique : ordonnee a l origine (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var b = ri(rng, -3, 3);
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  var correct = "" + b;
  var e1 = "" + (b + 1), e2 = "" + (b - 1), e3 = "" + a;
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Ordonnee a l origine (lecture)", mental: true,
    statement: svg + "La droite coupe l axe des ordonnees au point d ordonnee :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite passe par $(0 ; " + b + ")$ : l ordonnee a l origine vaut $" + b + "$."
  };
});

// === 161. Lecture graphique : zero d une droite (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var r = ri(rng, -4, 4);
  if (r === 0) r = 2;
  var b = -a * r;
  if (b > 4 || b < -4) return null;
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  var correct = "" + r;
  var e1 = "" + (r + 1), e2 = "" + (r - 1), e3 = "" + (-r);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Zero d une droite (lecture)", mental: true,
    statement: svg + "La droite coupe l axe des abscisses au point d abscisse :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite passe par $(" + r + " ; 0)$, donc elle coupe l axe des abscisses en $x=" + r + "$."
  };
});

// === 162. Lecture graphique : signe selon le graphique (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var b = ri(rng, -2, 2);
  var x0 = ri(rng, -3, 3);
  var y0 = a * x0 + b;
  if (y0 === 0 || y0 > 4 || y0 < -4) return null;
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  var correct = y0 > 0 ? "Positif" : "Negatif";
  var e1 = y0 > 0 ? "Negatif" : "Positif";
  var ch = buildChoices(rng, correct, e1, "Nul", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Signe selon le graphique", mental: true,
    statement: svg + "D apres le graphique, pour $x=" + x0 + "$, $f(x)$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + x0 + "$, la droite est " + (y0 > 0 ? "au-dessus" : "en dessous") + " de l axe des abscisses : $f(" + x0 + ")=" + y0 + "$."
  };
});

// === 163. Lecture graphique : coordonnees du point marque (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var b = ri(rng, -2, 2);
  var x0 = ri(rng, -3, 3);
  var y0 = a * x0 + b;
  if (y0 > 4 || y0 < -4) return null;
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb") + svgPoint(c, x0, y0));
  var correct = "(" + x0 + " ; " + y0 + ")";
  var e1 = "(" + y0 + " ; " + x0 + ")";
  var e2 = "(" + x0 + " ; " + (y0 + 1) + ")";
  var e3 = "(" + (x0 + 1) + " ; " + y0 + ")";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique", subtype: "Coordonnees du point marque", mental: true,
    statement: svg + "Les coordonnees du point marque sont :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le point marque se lit sur la grille : $(" + x0 + " ; " + y0 + ")$."
  };
});

// === 164. Lecture graphique : comparer deux droites (2nde/1ere) ===
T.push(function (rng) {
  var a1 = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var a2 = ri(rng, 1, 2) * pick(rng, [1, -1]);
  while (a2 === a1 || a2 === -a1) a2 = ri(rng, 1, 2) * pick(rng, [1, -1]);
  var b1 = ri(rng, -2, 2), b2 = ri(rng, -2, 2);
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a1, b1, "#dc2626") + svgLine(c, a2, b2, "#2563eb")
    + "<text x='" + (svgPX(c, 0) + 10) + "' y='" + (svgPY(c, b1) - 8) + "' font-size='13' font-style='italic' fill='#dc2626' text-anchor='start'>(d)</text>"
    + "<text x='" + (svgPX(c, 0) - 10) + "' y='" + (svgPY(c, b2) + 16) + "' font-size='13' font-style='italic' fill='#2563eb' text-anchor='end'>(d')</text>");
  var correct = a1 > a2 ? "La droite $(d)$" : "La droite $(d')$";
  var e1 = a1 > a2 ? "La droite $(d')$" : "La droite $(d)$";
  var ch = buildChoices(rng, correct, e1, "Elles ont le meme coefficient", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique droites", subtype: "Comparer deux droites", mental: true,
    statement: svg + "Quelle droite a le plus grand coefficient directeur ?",
    openAlt: correct === "La droite $(d)$" ? ["(d)", "d"] : ["(d')", "d'"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite $(d)$ a pour coefficient directeur $" + a1 + "$ et la droite $(d')$ pour coefficient directeur $" + a2 + "$ : le plus grand est celui de la droite $(" + (a1 > a2 ? "d" : "d'") + ")$."
  };
});

// === 165. Lecture graphique : sommet d une parabole (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2);
  var h = ri(rng, -2, 2), k = ri(rng, -3, 3);
  var c = parabWin(a, h, k);
  var svg = svgGraph(c, svgParabV(c, a, h, k, "#2563eb"));
  var correct = "(" + h + " ; " + k + ")";
  var e1 = "(" + (h === 0 ? 1 : -h) + " ; " + k + ")";
  var e2 = "(" + h + " ; " + (k === 0 ? 1 : -k) + ")";
  var e3 = h === 0 ? "(" + h + " ; 0)" : "(0 ; " + k + ")";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Lecture graphique", subtype: "Sommet d une parabole", mental: true,
    statement: svg + "La courbe represente une fonction $f$. Le sommet de la parabole est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La parabole a pour axe de symetrie la droite $x=" + h + "$ : son sommet est $(" + h + " ; " + k + ")$."
  };
});

// === 166. Lecture graphique : nombre d antecedents (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2);
  var h = ri(rng, -2, 2), kv = ri(rng, -3, 3);
  var kase = ri(rng, 0, 2);
  var k, ans;
  if (kase === 0) { k = kv + ri(rng, 1, 3); ans = "2"; }
  else if (kase === 1) { k = kv; ans = "1"; }
  else { k = kv - ri(rng, 1, 2); ans = "0"; }
  var c = parabWin(a, h, kv);
  var svg = svgGraph(c, svgParabV(c, a, h, kv, "#2563eb") + svgHLine(c, k));
  var others = [];
  var all = ["0", "1", "2", "Une infinite"];
  for (var i = 0; i < all.length; i++) { if (all[i] !== ans) others.push(all[i]); }
  var ch = buildChoices(rng, ans, others[0], others[1], others[2]);
  return {
    niveau: "1ere", theme: "Lecture graphique", subtype: "Nombre d antecedents (parabole)", mental: true,
    statement: svg + "La droite $y=" + k + "$ est tracee en pointilles. Combien d antecedents le nombre $" + k + "$ a-t-il par $f$ ?",
    openAlt: ans === "0" ? ["zero"] : (ans === "1" ? ["un", "une"] : (ans === "2" ? ["deux"] : ["infini", "infinite"])),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite $y=" + k + "$ " + (ans === "0" ? "ne coupe pas la parabole" : "coupe la parabole en " + ans + " point" + (ans === "1" ? "" : "s")) + " : $" + k + "$ a " + ans + " antecedent" + (ans === "1" ? "" : "s") + "."
  };
});

// === 167. Lecture graphique : image sur une parabole (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2);
  var h = ri(rng, -2, 2), kv = ri(rng, -3, 3);
  var x0 = h + (a === 1 ? ri(rng, -2, 2) : ri(rng, -1, 1));
  var y0 = a * (x0 - h) * (x0 - h) + kv;
  var c = parabWin(a, h, kv);
  var svg = svgGraph(c, svgParabV(c, a, h, kv, "#2563eb"));
  var correct = "" + y0;
  var e1 = "" + (y0 + 1), e2 = "" + (y0 - 1), e3 = "" + (y0 + a);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Lecture graphique", subtype: "Image sur une parabole", mental: true,
    statement: svg + "La courbe represente $f$. Lire graphiquement $f(" + x0 + ")$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + x0 + "$, on lit $y=" + y0 + "$. Verification : $f(" + x0 + ")=" + (a === 1 ? "" : a + "\\times ") + (h === 0 ? (x0 < 0 ? "(" + x0 + ")" : "" + x0) + "^{2}" : "(" + x0 + term(-h) + ")^{2}") + term(kv) + "=" + y0 + "$."
  };
});

// === 168. Lecture graphique : antecedents sur une parabole (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 2);
  var h = ri(rng, -2, 2);
  while (h === 0) h = ri(rng, -2, 2);
  var kv = ri(rng, -3, 3);
  var m = a === 1 ? ri(rng, 1, 2) : 1;
  var v = a * m * m + kv;
  var c = parabWin(a, h, kv);
  var svg = svgGraph(c, svgParabV(c, a, h, kv, "#2563eb") + svgHLine(c, v));
  var correct = "$x=" + (h - m) + "$ ou $x=" + (h + m) + "$";
  var e1 = "$x=" + (-m) + "$ ou $x=" + m + "$";
  var e2 = "$x=" + (h - m) + "$";
  var e3 = "Aucun antecedent";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Lecture graphique", subtype: "Antecedents sur une parabole", mental: true,
    statement: svg + "La droite en pointilles coupe la parabole. Les antecedents de $" + v + "$ par $f$ sont :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite $y=" + v + "$ coupe la parabole en $x=" + (h - m) + "$ et $x=" + (h + m) + "$ (symetrie autour de l axe $x=" + h + "$)."
  };
});

// === 169. Lecture graphique : diagramme en barres (2nde/1ere) ===
T.push(function (rng) {
  var names = ["A", "B", "C", "D"];
  var vals = [ri(rng, 2, 9), ri(rng, 2, 9), ri(rng, 2, 9), ri(rng, 2, 9)];
  var svg = svgBars(names, vals);
  var v = ri(rng, 0, 1);
  var correct, e1, e2, e3, corr;
  if (v === 0) {
    var p = ri(rng, 0, 3);
    correct = "" + vals[p];
    e1 = "" + (vals[p] + 1);
    e2 = "" + (vals[p] - 1);
    e3 = "" + (vals[p] + 2);
    corr = "La barre " + names[p] + " atteint la graduation " + vals[p] + ".";
  } else {
    var tot = vals[0] + vals[1] + vals[2] + vals[3];
    correct = "" + tot;
    e1 = "" + (tot + 1);
    e2 = "" + (tot - 1);
    e3 = "" + (tot + 3);
    corr = "Total : $" + vals[0] + "+" + vals[1] + "+" + vals[2] + "+" + vals[3] + "=" + tot + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: v === 0 ? "Diagramme en barres : lecture" : "Diagramme en barres : total", mental: true,
    statement: svg + (v === 0 ? "Quel est l effectif de la categorie $" + names[p] + "$ ?" : "Quel est l effectif total ?"),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 170. Lecture graphique : comparer des barres (2nde/1ere) ===
T.push(function (rng) {
  var names = ["A", "B", "C", "D"];
  var vals = [ri(rng, 2, 9), ri(rng, 2, 9), ri(rng, 2, 9), ri(rng, 2, 9)];
  var maxi = 0;
  for (var i = 1; i < 4; i++) { if (vals[i] > vals[maxi]) maxi = i; }
  var count = 0;
  for (var j = 0; j < 4; j++) { if (vals[j] === vals[maxi]) count++; }
  if (count > 1) return null;
  var svg = svgBars(names, vals);
  var correct = "La categorie " + names[maxi];
  var other = names[(maxi + 2) % 4];
  var ch = buildChoices(rng, correct, "La categorie " + other, "Elles sont toutes egales", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Comparer des barres", mental: true,
    statement: svg + "Quelle categorie a le plus grand effectif ?",
    openAlt: ["" + names[maxi]],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La barre la plus haute est celle de la categorie " + names[maxi] + " (" + vals[maxi] + ")."
  };
});
// ============================================================
// VAGUE 3 : types des cahiers non implantes (anti-repetition)
// ============================================================

// === 171. Tableau de proportionnalite (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), k = ri(rng, 2, 4), b = a * k, c = ri(rng, 2, 9);
  while (c === a) c = ri(rng, 2, 9);
  var correct = "" + (c * k);
  var e1 = "" + (c + k);
  var e2 = "" + (c * k + k);
  var e3 = "" + (c * (k + 1));
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Proportions", subtype: "Tableau de proportionnalite", mental: true,
    statement: "Les grandeurs A et B sont proportionnelles : quand A vaut " + a + ", B vaut " + b + ". Quand A vaut " + c + ", B vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Coefficient : $B = A \\times " + k + "$. Donc pour $A=" + c + "$ : $" + c + "\\times " + k + "=" + (c * k) + "$."
  };
});

// === 172. Retrouver le prix initial (2nde/1ere) ===
T.push(function (rng) {
  var t = pick(rng, [10, 20, 25, 50]);
  var up = rng() < 0.5;
  var cm = 1 + (up ? t : -t) / 100;
  var step = (t === 10) ? 10 : ((t === 20) ? 5 : ((t === 25) ? 4 : 2));
  var P = ri(rng, 3, 24) * step;
  var V = Math.round(P * (100 + (up ? t : -t)) / 100);
  var correct = "" + P;
  var e1 = "" + V;
  var e2 = "" + Math.round(V * (up ? 1 + t / 100 : 1 - t / 100));
  var e3 = "" + Math.round(V * (up ? 1 - t / 100 : 1 + t / 100));
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pourcentages", subtype: "Retrouver le prix initial", mental: true,
    statement: "Apres une " + (up ? "hausse" : "baisse") + " de " + t + " %, un article coute " + V + " EUR. Son prix initial etait de :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Prix initial $\\times " + decT(cm, 2) + "=" + V + "$, donc prix initial $=" + V + "\\div " + decT(cm, 2) + "=" + P + "$ EUR."
  };
});

// === 173. CM repete (1ere) ===
T.push(function (rng) {
  var cfg = pick(rng, [[100, 2], [100, 3], [100, 4], [50, 2], [50, 3], [20, 2], [20, 3], [10, 2], [10, 3]]);
  var t = cfg[0], n = cfg[1];
  var cm = Math.pow(1 + t / 100, n);
  var correct = decT(cm, 3);
  var e1 = decT(1 + n * t / 100, 3);
  var e2 = decT((1 + t / 100) * n, 3);
  var e3 = decT(cm + 0.1, 3);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Taux d evolution", subtype: "CM repete", mental: true,
    statement: "Une valeur subit " + n + " fois de suite la meme hausse de " + t + " %. Le coefficient multiplicateur global est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM global $=(" + decT(1 + t / 100, 2) + ")^{" + n + "}=" + decT(cm, 3) + "$. Les taux ne s additionnent pas."
  };
});

// === 174. Egalite de fractions (2nde/1ere) ===
T.push(function (rng) {
  var p = ri(rng, 1, 5), q = ri(rng, 2, 6);
  while (q === p || gcd(p, q) !== 1) q = ri(rng, 2, 6);
  var m1 = ri(rng, 2, 4), m2 = ri(rng, 2, 4);
  while (m2 === m1) m2 = ri(rng, 2, 4);
  var a = p * m1, b = q * m1, c = p * m2, d = q * m2;
  var correct = "$\\dfrac{" + a + "}{" + b + "}=" + "\\dfrac{" + c + "}{" + d + "}$";
  var e1 = "$\\dfrac{" + a + "}{" + b + "}=" + "\\dfrac{" + c + "}{" + (d + 1) + "}$";
  var e2 = "$\\dfrac{" + (a + 1) + "}{" + b + "}=" + "\\dfrac{" + c + "}{" + d + "}$";
  var e3 = "$\\dfrac{" + a + "}{" + (b + 1) + "}=" + "\\dfrac{" + c + "}{" + d + "}$";
  if (a * (d + 1) === b * c || (a + 1) * d === b * c || a * d === (b + 1) * c) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Egalite de fractions", mental: true,
    openOk: false,
    statement: "Quelle egalite est vraie ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "\\times " + d + "=" + (a * d) + "$ et $" + b + "\\times " + c + "=" + (b * c) + "$ : produits en croix egaux."
  };
});

// === 175. Fraction a etage (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 5), b = ri(rng, 1, 5), c = ri(rng, 1, 5), d = ri(rng, 1, 5);
  var correct = "$" + fracStr(a * d, b * c) + "$";
  var e1 = "$" + fracStr(a * c, b * d) + "$";
  var e2 = "$" + fracStr(b * c, a * d) + "$";
  var e3 = "$" + fracStr(b * d, a * c) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fractions", subtype: "Fraction a etage", mental: true,
    statement: "Calculer : $\\dfrac{\\dfrac{" + a + "}{" + b + "}}{\\dfrac{" + c + "}{" + d + "}}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Diviser par $\\dfrac{" + c + "}{" + d + "}$ revient a multiplier par son inverse : $\\dfrac{" + a + "}{" + b + "}\\times\\dfrac{" + d + "}{" + c + "}=" + fracStr(a * d, b * c) + "$."
  };
});

// === 177. Image d une fraction (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 4), b = ri(rng, -6, 6), c = ri(rng, 1, 3), d = ri(rng, 2, 4);
  while (c >= d || gcd(c, d) !== 1) c = ri(rng, 1, 3);
  var num = a * c + b * d;
  var correct = "$" + fracStr(num, d) + "$";
  var e1 = "$" + fracStr(a * c + b, d) + "$";
  var e2 = "$" + fracStr(a * c - b * d, d) + "$";
  var e3 = "$" + fracStr(num, d + 1) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Images et antecedents", subtype: "Image d une fraction", mental: true,
    statement: "$f(x)=" + cx(a) + term(b) + "$. Calculer $f\\left(\\dfrac{" + c + "}{" + d + "}\\right)$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$f\\left(\\dfrac{" + c + "}{" + d + "}\\right)=" + (a === 1 ? "" : a + "\\times") + "\\dfrac{" + c + "}{" + d + "}" + term(b) + "=\\dfrac{" + (a * c) + "}{" + d + "}" + term(b) + "=" + fracStr(num, d) + "$."
  };
});

// === 178. Ranger dans l ordre croissant (2nde/1ere) ===
T.push(function (rng) {
  var pool = [["0,2", 0.2], ["0,25", 0.25], ["\\dfrac{1}{3}", 1 / 3], ["0,4", 0.4], ["\\dfrac{1}{2}", 0.5], ["0,6", 0.6], ["\\dfrac{2}{3}", 2 / 3], ["0,75", 0.75], ["\\dfrac{4}{5}", 0.8], ["0,9", 0.9]];
  var picked = [];
  var idxs = [];
  while (picked.length < 4) {
    var i = ri(rng, 0, pool.length - 1);
    var dup = false;
    for (var j = 0; j < idxs.length; j++) { if (idxs[j] === i) dup = true; }
    if (!dup) { idxs.push(i); picked.push(pool[i]); }
  }
  picked.sort(function (u, v) { return u[1] - v[1]; });
  var s = [];
  for (var k = 0; k < 4; k++) s.push(picked[k][0]);
  var correct = s[0] + " < " + s[1] + " < " + s[2] + " < " + s[3];
  var e1 = s[1] + " < " + s[0] + " < " + s[2] + " < " + s[3];
  var e2 = s[0] + " < " + s[2] + " < " + s[1] + " < " + s[3];
  var e3 = s[0] + " < " + s[1] + " < " + s[3] + " < " + s[2];
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Comparer deux nombres", subtype: "Ranger dans l ordre croissant", mental: true,
    openOk: false,
    statement: "Ranger dans l ordre croissant :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "En comparant au besoin a 0,5 ou entre fractions : " + correct + "."
  };
});

// === 179. Exploiter une inegalite (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 2);
  var statement, correct, corr;
  if (v === 0) {
    var r = pick(rng, [0.4, 0.5, 0.6, 0.75, 0.8, 1.1, 1.2, 1.25, 1.5, 2.5]);
    statement = "$a$ et $b$ sont positifs et $\\dfrac{a}{b}=" + decT(r, 2) + "$. Comparer $a$ et $b$ :";
    correct = r > 1 ? "$a>b$" : "$a<b$";
    corr = "Le quotient $\\dfrac{a}{b}" + (r > 1 ? ">1" : "<1") + "$, donc $a" + (r > 1 ? ">" : "<") + "b$.";
  } else if (v === 1) {
    statement = "$a-b<0$. Comparer $a$ et $b$ :";
    correct = "$a<b$";
    corr = "$a-b<0$ signifie $a<b$.";
  } else {
    statement = "$a-b>0$. Comparer $a$ et $b$ :";
    correct = "$a>b$";
    corr = "$a-b>0$ signifie $a>b$.";
  }
  var e1 = correct === "$a>b$" ? "$a<b$" : "$a>b$";
  var ch = buildChoices(rng, correct, e1, "$a=b$", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Comparer deux nombres", subtype: "Exploiter une inegalite", mental: true,
    statement: statement,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 180. Signe de la difference (1ere) ===
T.push(function (rng) {
  var w = ri(rng, 1, 6);
  var b0 = ri(rng, 0, 2);
  var a0 = b0 + 1;
  var B0 = ri(rng, 1, 9);
  var A0 = B0 - w;
  var correct = "$A>B$";
  var e1 = "$A<B$";
  var ch = buildChoices(rng, correct, e1, "$A=B$", "On ne peut pas savoir");
  var aTxt = A0 === 0 ? (a0 === 1 ? "n" : a0 + "n") : A0 + (a0 === 1 ? "+n" : "+" + a0 + "n");
  var bTxt = "" + B0 + (b0 === 0 ? "" : (b0 === 1 ? "+n" : "+" + b0 + "n"));
  return {
    niveau: "1ere", theme: "Comparer deux nombres", subtype: "Signe de la difference", mental: true,
    statement: "$A=" + aTxt + "$, $B=" + bTxt + "$ et $" + w + "<n<" + (w + 1) + "$. Alors :",
    stmtOpen: "$A=" + aTxt + "$, $B=" + bTxt + "$ et $" + w + "<n<" + (w + 1) + "$. Comparer $A$ et $B$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$A-B=(" + aTxt + ")-(" + bTxt + ")=n" + term(A0 - B0) + "$. Comme $" + w + "<n<" + (w + 1) + "$, on a $A-B>0$."
  };
});

// === 181. Calcul mele puissances (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 5), n = ri(rng, 2, 3), s1 = ri(rng, 1, 9), s2 = ri(rng, 1, 9);
  var p = Math.pow(a, n);
  var val = p * (s1 + s2);
  var correct = "" + val;
  var e1 = "" + (a * n * (s1 + s2));
  var e2 = "" + (p + s1 + s2);
  var e3 = "" + (p * s1 + s2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Puissances", subtype: "Calcul mele", mental: true,
    statement: "Calculer : $" + a + "^{" + n + "}\\times(" + s1 + "+" + s2 + ")$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "^{" + n + "}=" + p + "$ et $" + s1 + "+" + s2 + "=" + (s1 + s2) + "$, donc $" + p + "\\times " + (s1 + s2) + "=" + val + "$."
  };
});

// === 182. Exposant litteral (1ere) ===
T.push(function (rng) {
  var b = pick(rng, [2, 3, 5, 7]);
  var k = ri(rng, 2, 9);
  var correct = "$" + k + "\\times " + b + "^{n}$";
  var e1 = "$" + b + "^{" + (k * 1) + "n}$";
  var e2 = "$" + k + "+" + b + "^{n}$";
  var e3 = "$" + b + "^{n+" + k + "}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Puissances", subtype: "Exposant litteral", mental: true,
    statement: "Pour tout $n \\in \\mathbb{N}$ : $" + b + "^{n}+" + b + "^{n}+\\cdots+" + b + "^{n}$ (somme de $" + k + "$ termes) $=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Somme de " + k + " termes egaux a $" + b + "^{n}$ : $" + k + "\\times " + b + "^{n}$."
  };
});

// === 183. Decomposition canonique (2nde/1ere) ===
T.push(function (rng) {
  var I = ri(rng, 12, 98), t = ri(rng, 1, 9), h = ri(rng, 1, 9);
  var correct = "$" + I + "+\\dfrac{" + t + "}{10}+\\dfrac{" + h + "}{100}$";
  var e1 = "$" + I + "+\\dfrac{" + h + "}{10}+\\dfrac{" + t + "}{100}$";
  var e2 = "$" + I + "+\\dfrac{" + t + "}{100}+\\dfrac{" + h + "}{10}$";
  var e3 = "$" + (I + t) + "+\\dfrac{" + h + "}{100}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Decomposition canonique", mental: true,
    statement: "Decomposer $" + I + "," + t + h + "$ sous la forme de la somme d un entier et de fractions decimales :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Partie entiere " + I + ", dixiemes " + t + ", centiemes " + h + " : $" + I + "," + t + h + "=" + I + "+\\dfrac{" + t + "}{10}+\\dfrac{" + h + "}{100}$."
  };
});

// === 184. Ordre de grandeur d un quotient (2nde/1ere) ===
T.push(function (rng) {
  var B = pick(rng, [40, 50, 60, 80]);
  var M = ri(rng, 5, 9);
  var exact = B * M;
  var e = ri(rng, 1, 4);
  var N = exact + (rng() < 0.5 ? e : -e);
  var correct = "" + M;
  var e1 = "" + (M + 1);
  var e2 = "" + (M - 1);
  var e3 = "" + (M * 10);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Ordre de grandeur", subtype: "Ordre de grandeur d un quotient", mental: true,
    statement: "Un ordre de grandeur de $" + N + "\\div " + B + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + N + "\\approx " + exact + "$ et $" + exact + "\\div " + B + "=" + M + "$."
  };
});

// === 185. Conversions informatiques (2nde/1ere) ===
T.push(function (rng) {
  var pairs = [["octets", "ko", -3], ["ko", "Mo", -3], ["Mo", "Go", -3], ["Go", "Mo", 3], ["Mo", "ko", 3], ["ko", "octets", 3]];
  var pa = pick(rng, pairs);
  var u1 = pa[0], u2 = pa[1], p = pa[2];
  var n = ri(rng, 105, 987);
  var correct = fmtNb(decT(n * Math.pow(10, p), p >= 0 ? 0 : -p)) + " " + u2;
  var e1 = fmtNb(decT(n * Math.pow(10, p + 1), (p + 1) >= 0 ? 0 : -(p + 1))) + " " + u2;
  var e2 = fmtNb(decT(n * Math.pow(10, p - 1), (p - 1) >= 0 ? 0 : -(p - 1))) + " " + u2;
  var e3 = fmtNb(decT(n * Math.pow(10, p - 2), (p - 2) >= 0 ? 0 : -(p - 2))) + " " + u2;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Unites informatiques", mental: true,
    statement: "Convertir : " + n + " " + u1 + " = ? (en " + u2 + ")",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "En informatique, chaque echelle vaut 1000 : " + n + " " + u1 + " = " + correct + "."
  };
});

// === 186. Oppose d une somme (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 2, 4);
  var correct = "$-" + a + "-" + b + "x$";
  var e1 = "$-" + a + "+" + b + "x$";
  var e2 = "$" + a + "-" + b + "x$";
  var e3 = "$-" + (a + b) + "x$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Oppose d une somme", mental: true,
    statement: "Reduire : $-(" + a + "+" + b + "x)$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le signe $-$ distribue sur toute la parenthese : $-" + a + "-" + b + "x$."
  };
});

// === 187. Equation avec parentheses (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 4), b = ri(rng, 2, 4), c = ri(rng, -6, 6);
  while (c === 0) c = ri(rng, -6, 6);
  var x0 = ri(rng, -5, 5);
  var d = ri(rng, -9, 9);
  while (d === a * b) d = ri(rng, -9, 9);
  var e = a * (b * x0 + c) - d * x0;
  var correct = "$x=" + x0 + "$";
  var e1 = "$x=" + (x0 + 1) + "$";
  var e2 = "$x=" + (x0 - 1) + "$";
  var e3 = "$x=" + (-x0) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Equation avec parentheses", mental: true,
    statement: "Resoudre : $" + a + "(" + b + "x" + term(c) + ")=" + d + "x" + term(e) + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Developpement : $" + (a * b) + "x" + term(a * c) + "=" + d + "x" + term(e) + "$, donc $" + cx(a * b - d) + "=" + (e - a * c) + "$ et $x=" + x0 + "$."
  };
});

// === 188. Inequation quotient (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, -6, 6), b = ri(rng, 2, 4), c = ri(rng, -4, 4);
  var k = b * c - a;
  if (k === 0) return null;
  var correct = "$x>" + k + "$";
  var e1 = "$x<" + k + "$";
  var e2 = "$x>" + (-k) + "$";
  var e3 = "$x<" + (-k) + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Inequations et signe", subtype: "Inequation quotient", mental: true,
    statement: "Resoudre : $\\dfrac{x" + term(a) + "}{" + b + "}>" + c + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On multiplie par $" + b + ">0$ sans changer le sens : $x>" + k + "$."
  };
});

// === 189. Probleme de forfait (2nde/1ere) ===
T.push(function (rng) {
  var p = ri(rng, 2, 5), x = ri(rng, 5, 20), F = ri(rng, 2, 10) * 5;
  var T = F + p * x;
  var correct = "" + x;
  var e1 = "" + (x + 1);
  var e2 = "" + (x - 1);
  var e3 = "" + (T - F);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Resoudre un probleme", subtype: "Probleme de forfait", mental: true,
    statement: "Un forfait coute " + F + " EUR plus " + p + " EUR par kilometre. " + pick(rng, ["Josip", "Jean-Pierre", "Gunnar", "Didier"]) + " paye " + T + " EUR. Combien de kilometres a-t-il parcourus ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + T + "-" + F + "=" + (T - F) + "$ EUR de kilometrage, donc $" + (T - F) + "\\div " + p + "=" + x + "$ km."
  };
});

// === 190. Probleme d ages (2nde/1ere) ===
T.push(function (rng) {
  var p = ri(rng, 8, 15), d = ri(rng, 2, 5), n = ri(rng, 5, 10); var prenomA = pick(rng, ["Josip", "Jean-Pierre", "Gunnar", "Didier"]); var kinA = rng() < 0.5 ? "frere" : "soeur"; var posA = kinA === "frere" ? "son" : "sa";
  var val = p + d + n;
  var correct = "" + val;
  var e1 = "" + (p + n);
  var e2 = "" + (p + d);
  var e3 = "" + (d + n);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Resoudre un probleme", subtype: "Probleme d ages", mental: true,
    statement: prenomA + " a " + p + " ans, soit " + d + " ans de moins que " + posA + " " + kinA + ". Dans " + n + " ans, " + posA + " " + kinA + " aura :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: (kinA === "frere" ? "Frere" : "Soeur") + " aujourd hui : $" + p + "+" + d + "=" + (p + d) + "$ ans. Dans " + n + " ans : $" + (p + d) + "+" + n + "=" + val + "$ ans."
  };
});

// === 191. Antecedent par un quotient (1ere) ===
T.push(function (rng) {
  var v = ri(rng, 2, 9), x0 = ri(rng, 2, 9);
  var a = v * x0;
  var correct = "" + x0;
  var e1 = "" + (v * a);
  var e2 = fracStr(v, a);
  var e3 = "" + (-x0);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Images et antecedents", subtype: "Antecedent par un quotient", mental: true,
    statement: "$f(x)=\\dfrac{" + a + "}{x}$. L antecedent de $" + v + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On resout $\\dfrac{" + a + "}{x}=" + v + "$ : $" + a + "=" + v + "x$, donc $x=" + x0 + "$."
  };
});

// === 192. Position d un point et droite (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 3) * pick(rng, [1, -1]);
  var b = ri(rng, -4, 4);
  var p1 = null, p2 = null, xx;
  for (xx = -4; xx <= 4; xx++) {
    var yy = a * xx + b;
    if (yy >= -4 && yy <= 4) {
      if (p1 === null) p1 = [xx, yy];
      else if (p2 === null) p2 = [xx, yy];
    }
  }
  if (p2 === null) return null;
  var xp = ri(rng, -4, 4);
  var delta = pick(rng, [-2, -1, 1, 2]);
  var yp = a * xp + b + delta;
  if (yp > 4 || yp < -4) return null;
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, a, b, "#2563eb"));
  var correct = delta > 0 ? "Au-dessus de la droite" : "En dessous de la droite";
  var e1 = delta > 0 ? "En dessous de la droite" : "Au-dessus de la droite";
  var e3 = "Impossible a determiner sans l equation de la droite";
  var ch = buildChoices(rng, correct, e1, "Sur la droite", e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Position d un point", mental: true,
    statement: svg + "Le point $M(" + xp + " ; " + yp + ")$ est :",
    stmtOpen: svg + "Le point $M(" + xp + " ; " + yp + ")$ est-il au-dessus, sur ou en dessous de la droite ?",
    openAlt: delta > 0 ? ["au-dessus", "au dessus"] : ["en dessous", "dessous", "sous la droite"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite passe par $(" + p1[0] + " ; " + p1[1] + ")$ et $(" + p2[0] + " ; " + p2[1] + ")$, donc $y=" + cx(a) + term(b) + "$ ; pour $x=" + xp + "$, la droite est a l ordonnee $y=" + (a * xp + b) + "$, or $y_M=" + yp + (delta > 0 ? ">" : "<") + (a * xp + b) + "$ : $M$ est " + correct.toLowerCase() + "."
  };
});

// === 193. Point sur une droite cartesienne (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 3) * pick(rng, [1, -1]);
  var b = ri(rng, 1, 3) * pick(rng, [1, -1]);
  var xp = ri(rng, -4, 4), yp = ri(rng, -4, 4);
  var c = -a * xp - b * yp;
  var correct = "(" + xp + " ; " + yp + ")";
  var e1 = "(" + (xp + 1) + " ; " + yp + ")";
  var e2 = "(" + xp + " ; " + (yp + 1) + ")";
  var e3 = "(" + (xp - 1) + " ; " + yp + ")";
  if (a * (xp + 1) + b * yp + c === 0 || a * xp + b * (yp + 1) + c === 0 || a * (xp - 1) + b * yp + c === 0) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = "1ere";
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Point sur une droite cartesienne", mental: true,
    statement: "La droite d equation $" + a + "x" + (b >= 0 ? "+" + b : "" + b) + "y" + term(c) + "=0$ passe par le point :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $(" + xp + " ; " + yp + ")$ : $" + (a === 1 ? "" : (a === -1 ? "-" : a + "\\times")) + "(" + xp + ")" + (b === 1 ? "+" : (b === -1 ? "-" : term(b) + "\\times")) + "(" + yp + ")" + term(c) + "=0$. Le point est sur la droite."
  };
});

// === 194. Plus petit entier (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), k = ri(rng, 1, 9), r = ri(rng, 1, a - 1);
  var p = a * k + r;
  var correct = "" + (k + 1);
  var e1 = "" + k;
  var e2 = "" + (k + 2);
  var e3 = "" + (k - 1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Plus petit entier", mental: true,
    statement: "Quel est le plus petit entier $n$ tel que $" + a + "n-" + p + ">0$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + a + "n>" + p + "$ donne $n>" + decT(p / a, 3) + "$ : le plus petit entier est $" + (k + 1) + "$."
  };
});

// === 195. Position d une parabole (1ere) ===
T.push(function (rng) {
  var x1 = ri(rng, -6, 2), x2 = x1 + ri(rng, 2, 6);
  var up = rng() < 0.5;
  var correct = up ? "A l exterieur des racines" : "Entre les racines";
  var e1 = up ? "Entre les racines" : "A l exterieur des racines";
  var ch = buildChoices(rng, correct, e1, "Partout", "Nulle part");
  return {
    niveau: "1ere", theme: "Etude graphique", subtype: "Position d une parabole", mental: true,
    statement: "Une parabole coupe l axe des abscisses en $x=" + x1 + "$ et $x=" + x2 + "$. Elle est " + (up ? "en dessous" : "au-dessus") + " de l axe entre les deux racines. Alors $f(x)>0$ :",
    openAlt: up ? ["a l exterieur", "exterieur", "dehors"] : ["entre les racines", "entre", "a l interieur", "interieur"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: (up ? "Parabole tournee vers le haut : positive a l exterieur des racines." : "Parabole tournee vers le bas : positive entre les racines.")
  };
});

// === 215. Inequations par lecture graphique (1ere) ===
T.push(function (rng) {
  var withK = rng() < 0.3;
  var a, d, u, v, k, s1, s2;
  if (withK) {
    a = 1; d = 4;
    u = ri(rng, -4, 0);
    v = u + 4;
    k = -3;
    s1 = u + 1; s2 = u + 3;
  } else {
    a = pick(rng, [1, 2]);
    d = a === 2 ? 2 : pick(rng, [2, 4]);
    u = ri(rng, -4, 4 - d);
    v = u + d;
    k = 0;
    s1 = u; s2 = v;
  }
  var b = -a * (u + v);
  var cc = a * u * v;
  var c = svgCtx(-5, 5, -5, 5);
  var svg = svgGraph(c, svgParab2(c, a, b, cc, "#2563eb") + (k === 0 ? "" : svgHLine(c, k)));
  var strict = rng() < 0.5;
  var gt = rng() < 0.5;
  var intOpen = "]" + s1 + " ; " + s2 + "[", intClosed = "[" + s1 + " ; " + s2 + "]";
  var extOpen = "]-\\infty ; " + s1 + "[\\ \\cup\\ ]" + s2 + " ; +\\infty[";
  var extClosed = "]-\\infty ; " + s1 + "]\\ \\cup\\ [" + s2 + " ; +\\infty[";
  var inner = gt ? (strict ? extOpen : extClosed) : (strict ? intOpen : intClosed);
  var all = [intOpen, intClosed, extOpen, extClosed];
  var others = [];
  for (var i = 0; i < all.length; i++) { if (all[i] !== inner) others.push(all[i]); }
  var correct = "$" + inner + "$";
  var e1 = "$" + others[0] + "$";
  var e2 = "$" + others[1] + "$";
  var e3 = "$" + others[2] + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var op = gt ? (strict ? ">" : "\\ge ") : (strict ? "<" : "\\le ");
  return {
    niveau: pickNiv(rng), theme: "Etude graphique", subtype: "Inequations (lecture graphique)", mental: true,
    statement: svg + "La courbe represente une fonction $f$. L ensemble des solutions de l inequation $f(x)" + op + k + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La parabole coupe " + (k === 0 ? "l axe des abscisses" : "la droite $y=" + k + "$") + " en $x=" + s1 + "$ et $x=" + s2 + "$. Elle est " + (gt ? "au-dessus" : "en dessous") + " " + (gt ? "a l exterieur de ces abscisses" : "entre ces abscisses") + ", donc $S=" + inner + "$."
  };
});


// === 197. FCC et quartiles (1ere) ===
T.push(function (rng) {
  var q1 = ri(rng, 3, 12);
  var med = q1 + ri(rng, 1, 4);
  if (med > 13) return null;
  var q3 = med + ri(rng, 1, 4);
  var x0 = q1 - ri(rng, 1, 3);
  var x4 = q3 + ri(rng, 1, 3);
  var askMed = rng() < 0.5;
  var lvl = askMed ? 50 : 25;
  var svg = svgFCC(x0, q1, med, q3, x4, lvl);
  var correct, e1, e2, e3, corr;
  if (askMed) {
    correct = "" + med;
    e1 = "" + q1;
    e2 = "" + q3;
    e3 = "50";
    corr = "La mediane est la plus petite valeur dont la FCC atteint 50 % ; on lit l abscisse du point de la courbe d ordonnee 50 : $Me=" + med + "$.";
  } else {
    correct = "" + q1;
    e1 = "" + med;
    e2 = "" + q3;
    e3 = "25";
    corr = "$Q_1$ est la plus petite valeur dont la FCC atteint 25 % ; on lit l abscisse du point de la courbe d ordonnee 25 : $Q_1=" + q1 + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Lire des donnees", subtype: "FCC et quartiles", mental: true,
    statement: svg + "La courbe represente les frequences cumulees croissantes d une serie. " + (askMed ? "La mediane de la serie vaut :" : "Le premier quartile $Q_1$ vaut :"),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 198. Comparer deux urnes (2nde/1ere) ===
T.push(function (rng) {
  var pool = [[1, 2], [2, 4], [1, 3], [2, 6], [3, 8], [5, 8], [2, 3], [1, 4], [3, 4], [6, 8], [3, 5], [6, 10], [7, 10]];
  var i1 = ri(rng, 0, pool.length - 1);
  var i2 = ri(rng, 0, pool.length - 1);
  var same = rng() < 0.25;
  if (same) { var grp = pick(rng, [[0, 1], [2, 3], [8, 9], [10, 11]]); i1 = grp[0]; i2 = grp[1]; if (rng() < 0.5) { var ti = i1; i1 = i2; i2 = ti; } }
  else { while (i2 === i1 || pool[i1][0] / pool[i1][1] === pool[i2][0] / pool[i2][1]) i2 = ri(rng, 0, pool.length - 1); }
  var f1 = pool[i1][0] / pool[i1][1], f2 = pool[i2][0] / pool[i2][1];
  var correct = same ? "Les deux sont egales" : (f1 > f2 ? "L urne A" : "L urne B");
  var e1 = same ? "L urne A" : (f1 > f2 ? "L urne B" : "L urne A");
  var ch = same ? buildChoices(rng, correct, e1, "L urne B", "On ne peut pas savoir") : buildChoices(rng, correct, e1, "Les deux sont egales", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  var n1 = pool[i1][0], d1 = pool[i1][1], n2 = pool[i2][0], d2 = pool[i2][1];
  return {
    niveau: niv, theme: "Probabilites", subtype: "Comparer deux urnes", mental: true,
    statement: "Urne A : " + n1 + (n1 === 1 ? " boule rouge sur " : " boules rouges sur ") + d1 + ". Urne B : " + n2 + (n2 === 1 ? " boule rouge sur " : " boules rouges sur ") + d2 + ". Dans quelle urne la probabilite de tirer une boule rouge est-elle la plus grande ?",
    openAlt: same ? ["les deux", "egales", "egaux", "meme", "identiques"] : [f1 > f2 ? "A" : "B"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Urne A : $\\dfrac{" + n1 + "}{" + d1 + "}$ ; urne B : $\\dfrac{" + n2 + "}{" + d2 + "}$" + (same ? " : les deux probabilites sont egales." : ". La plus grande est celle de " + (f1 > f2 ? "l urne A" : "l urne B") + ".")
  };
});

// === 199. Tirage avec remise (1ere) ===
T.push(function (rng) {
  var r = ri(rng, 1, 3), n = ri(rng, 1, 4);
  var tot = r + n;
  var correct = "$" + fracStr(r * r, tot * tot) + "$";
  var e1 = "$" + fracStr(r, tot) + "$";
  var e2 = "$" + fracStr(2 * r, tot) + "$";
  var e3 = "$" + fracStr(r * r, tot) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites", subtype: "Tirage avec remise", mental: true,
    statement: "Une urne contient " + r + (r > 1 ? " boules rouges et " : " boule rouge et ") + n + (n > 1 ? " boules noires" : " boule noire") + ". On tire deux boules avec remise. La probabilite d obtenir deux rouges est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\dfrac{" + r + "}{" + tot + "}\\times\\dfrac{" + r + "}{" + tot + "}=\\dfrac{" + (r * r) + "}{" + (tot * tot) + "}$ (remise : l univers ne change pas)."
  };
});

// === 200. Loi des noeuds (1ere) ===
T.push(function (rng) {
  var pool = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];
  var pA = pick(rng, [0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75]);
  var pAB = pick(rng, pool);
  var pAnB = pick(rng, pool);
  var cA = Math.round((1 - pA) * 100) / 100;
  var cAB = Math.round((1 - pAB) * 100) / 100;
  var cAnB = Math.round((1 - pAnB) * 100) / 100;
  var kase = ri(rng, 0, 1);
  var correct, e1, e2, e3, lbl, corr;
  if (kase === 0) {
    correct = decT(cAB, 2);
    e1 = decT(cA, 2);
    e2 = decT(pAnB, 2);
    e3 = decT(cAnB, 2);
    lbl = { pA: decT(pA, 2), pAbar: decT(cA, 2), pAB: decT(pAB, 2), pABbar: "?", pAnB: decT(pAnB, 2), pAnBbar: decT(cAnB, 2) };
    corr = "Les branches issues d un meme noeud ont des probabilites de somme 1 : $P_A(\\overline{B})=1-P_A(B)=1-" + decT(pAB, 2) + "=" + correct + "$.";
  } else {
    correct = decT(cAnB, 2);
    e1 = decT(cA, 2);
    e2 = decT(pAB, 2);
    e3 = decT(cAB, 2);
    lbl = { pA: decT(pA, 2), pAbar: decT(cA, 2), pAB: decT(pAB, 2), pABbar: decT(cAB, 2), pAnB: decT(pAnB, 2), pAnBbar: "?" };
    corr = "Les branches issues d un meme noeud ont des probabilites de somme 1 : la branche demandee vaut $1-" + decT(pAnB, 2) + "=" + correct + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Loi des noeuds", mental: true,
    statement: svgTree(lbl) + "La probabilite de la branche marquee ? vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 201. Milieu d un segment (2nde/1ere) ===
T.push(function (rng) {
  // somme impaire et points ecartes d au moins 3 : le milieu tombe entre deux
  // graduations, il doit etre calcule et ne peut jamais etre lu sur l axe
  var xa = ri(rng, -9, 9);
  var xb = ri(rng, -9, 9);
  while (xb === xa || (xa + xb) % 2 === 0 || Math.abs(xb - xa) < 3) xb = ri(rng, -9, 9);
  var m = (xa + xb) / 2;
  var correct = decT(m, 1);
  var e1 = decT((xb - xa) / 2, 1);
  var e2 = "" + (xa + xb);
  var e3 = decT(m + 1, 1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var parA = xa < 0 ? "(" + xa + ")" : "" + xa;
  var parB = xb < 0 ? "(" + xb + ")" : "" + xb;
  return {
    niveau: niv, theme: "Reperage", subtype: "Milieu d un segment", mental: true,
    statement: svgAxePts(xa, xb) + "Quelle est l abscisse du milieu de $[AB]$ ?",
    openAlt: [fracStr(xa + xb, 2)],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Milieu $=\\dfrac{" + parA + "+" + parB + "}{2}=\\dfrac{" + (xa + xb) + "}{2}=" + decT(m, 1) + "$."
  };
});
// === 202. Volume d une pyramide (2nde/1ere) ===
T.push(function (rng) {
  var c = ri(rng, 2, 6);
  var h = pick(rng, [3, 6, 9, 12]);
  var V = c * c * (h / 3);
  var correct = "" + V;
  var e1 = "" + (c * c * h);
  var e2 = "" + (V + c);
  var e3 = "" + (c * (h / 3));
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d une pyramide", mental: true,
    statement: "Une pyramide a pour base un carre de cote " + c + " cm et pour hauteur " + h + " cm. Son volume vaut, en cm$^3$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$V=\\dfrac{B\\times h}{3}=\\dfrac{" + (c * c) + "\\times " + h + "}{3}=" + V + "$ cm$^3$."
  };
});

// === 203. Perimetre d un demi-disque (1ere) ===
T.push(function (rng) {
  var r = ri(rng, 2, 5);
  var correct = "$" + r + "\\pi+" + (2 * r) + "$";
  var e1 = "$" + r + "\\pi$";
  var e2 = "$" + (2 * r) + "\\pi$";
  var e3 = "$" + r + "\\pi+" + r + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Perimetres aires et volumes", subtype: "Perimetre d un demi-disque", mental: true,
    statement: "Un demi-disque a pour rayon " + r + " cm. Son perimetre (valeur exacte) est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Demi-cercle : $" + r + "\\pi$ ; diametre : $" + (2 * r) + "$. Perimetre $=" + r + "\\pi+" + (2 * r) + "$ cm."
  };
});

// === 204. Reciproque de Pythagore (2nde/1ere) ===
T.push(function (rng) {
  var isRect = rng() < 0.5;
  var tri;
  if (isRect) tri = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [7, 24, 25], [20, 21, 29]]);
  else tri = pick(rng, [[4, 5, 6], [5, 6, 7], [6, 7, 8], [4, 6, 7], [5, 7, 9], [6, 8, 9], [7, 9, 11], [8, 9, 12]]);
  var a = tri[0], b = tri[1], c = tri[2];
  var correct = isRect ? "Est rectangle" : "N est pas rectangle";
  var e1 = isRect ? "N est pas rectangle" : "Est rectangle";
  var ch = buildChoices(rng, correct, e1, "Est equilateral", "On ne peut pas savoir");
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Reciproque de Pythagore", mental: true,
    openOk: false,
    statement: svgTriangle(a, b, c) + "Le triangle represente est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On compare : $" + (a * a) + "+" + (b * b) + "=" + (a * a + b * b) + "$ et $" + c + "^{2}=" + (c * c) + "$. " + (isRect ? "Egaux : d apres la reciproque de Pythagore, le triangle est rectangle." : "Differents : le triangle n est pas rectangle.")
  };
});

// === 206. Calculer une duree (v = d/t) (2nde/1ere) ===
T.push(function (rng) {
  var t = pick(rng, [[0.5, "30 min", "2 h", "50 min", "15 min"], [1, "1 h", "30 min", "2 h", "1 h 30 min"], [1.5, "1 h 30 min", "40 min", "1 h 50 min", "2 h"], [2, "2 h", "30 min", "3 h", "1 h"], [2.5, "2 h 30 min", "24 min", "2 h 50 min", "3 h"]]);
  var v = pick(rng, t[0] === 1 ? [30, 45, 60, 90, 120] : [30, 60, 90, 120]);
  var d = v * t[0];
  if (d !== Math.floor(d)) return null;
  var correct = t[1];
  var e1 = t[2];
  var e2 = t[3];
  var e3 = t[4];
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Conversions d unites", subtype: "Calculer une duree (v = d/t)", mental: true,
    statement: "Un train roule a " + v + " km/h. Pour parcourir " + d + " km, il met :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$t=\\dfrac{" + d + "}{" + v + "}=" + decT(t[0], 1) + "$ h, soit " + correct + "."
  };
});

// === 207. Developper (x plus ou moins b)^2 (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 1, 9);
  var plus = rng() < 0.5;
  var correct, e1, e2, e3, stmt, corr;
  if (plus) {
    stmt = "Developper : $(x+" + b + ")^2$";
    correct = "x^2+" + (2 * b) + "x+" + (b * b);
    e1 = "x^2+" + (b * b);
    e2 = "x^2+" + cx(b) + "+" + (b * b);
    e3 = "x^2+" + (2 * b) + "x+" + (2 * b);
    corr = "Identite remarquable : $(a+b)^2=a^2+2ab+b^2$. Donc $(x+" + b + ")^2=x^2+" + (2 * b) + "x+" + (b * b) + "$.";
  } else {
    stmt = "Developper : $(x-" + b + ")^2$";
    correct = "x^2-" + (2 * b) + "x+" + (b * b);
    e1 = "x^2-" + (2 * b) + "x-" + (b * b);
    e2 = "x^2+" + (2 * b) + "x+" + (b * b);
    e3 = "x^2-" + (b * b);
    corr = "Identite remarquable : $(a-b)^2=a^2-2ab+b^2$. Donc $(x-" + b + ")^2=x^2-" + (2 * b) + "x+" + (b * b) + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Developper (x plus ou moins b)^2", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 208. Equation (x - a)^2 = b (2nde) ===
T.push(function (rng) {
  var a = ri(rng, 1, 9);
  var r = ri(rng, 2, 5);
  var b = r * r;
  var lo = a - r, hi = a + r;
  var correct = "x=" + lo + " ou x=" + hi;
  var e1 = "x=" + hi;
  var e2 = "x=" + r;
  var e3 = "x=" + (-a - r) + " ou x=" + (r - a);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "2nde", theme: "Equations", subtype: "Equation (x - a)^2 = b", mental: true,
    statement: "Resoudre : $(x-" + a + ")^2=" + b + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$(x-" + a + ")^2=" + b + "$, donc $x-" + a + "=" + r + "$ ou $x-" + a + "=-" + r + "$ : les solutions sont $x=" + lo + "$ et $x=" + hi + "$."
  };
});

// === 209. Tester une solution d une inequation (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 5);
  var L = ri(rng, -4, 4);
  var b = ri(rng, -9, 9);
  var c = a * L + b;
  var gt = rng() < 0.5;
  var valid = gt ? L + 1 : L - 1;
  var correct = "" + valid;
  var e1 = "" + L;
  var e2 = "" + (gt ? L - 1 : L + 1);
  var e3 = "" + (gt ? L - 2 : L + 2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var parV = valid < 0 ? "(" + valid + ")" : "" + valid;
  var parL = L < 0 ? "(" + L + ")" : "" + L;
  return {
    niveau: niv, theme: "Inequations et signe", subtype: "Tester une solution d une inequation", mental: true,
    openOk: false,
    statement: "Parmi ces nombres, lequel est solution de l inequation $" + cx(a) + term(b) + (gt ? ">" : "<") + c + "$ ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Pour $x=" + valid + "$ : $" + a + "\\times" + parV + term(b) + "=" + (a * valid + b) + (gt ? ">" : "<") + c + "$, c est bien une solution. Pour $x=" + L + "$ : $" + a + "\\times" + parL + term(b) + "=" + c + "$, ce n est pas une solution car l inequation est stricte."
  };
});

// === 210. Intersection de deux droites (2nde/1ere) ===
T.push(function (rng) {
  var a1 = ri(rng, 1, 5);
  var a2 = -ri(rng, 1, 5);
  var x0 = ri(rng, -4, 4);
  var y0 = ri(rng, -9, 9);
  var b1 = y0 - a1 * x0;
  var b2 = y0 - a2 * x0;
  if (b1 > 9 || b1 < -9 || b2 > 9 || b2 < -9) return null;
  var askAbs = rng() < 0.5;
  var correct, e1, e2, e3;
  if (askAbs) {
    if (x0 === 0) return null;
    correct = "" + x0;
    e1 = "" + (-x0);
    e2 = "" + y0;
    e3 = "" + (x0 + pick(rng, [-2, -1, 1, 2]));
  } else {
    if (y0 === 0) return null;
    correct = "" + y0;
    e1 = "" + (-y0);
    e2 = "" + x0;
    e3 = "" + (y0 + pick(rng, [-2, -1, 1, 2]));
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equation de courbe", subtype: "Intersection de deux droites", mental: true,
    statement: "Les droites $y=" + cx(a1) + term(b1) + "$ et $y=" + cx(a2) + term(b2) + "$ se coupent au point d " + (askAbs ? "abscisse" : "ordonnee") + " :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On resout $" + cx(a1) + term(b1) + "=" + cx(a2) + term(b2) + "$ : $" + cx(a1 - a2) + "=" + (b2 - b1) + "$, donc $x=" + x0 + "$ et $y=" + y0 + "$."
  };
});

// === 211. Effet d une transformation (2nde/1ere) ===
T.push(function (rng) {
  var dbl = rng() < 0.4;
  var k = ri(rng, 2, 5);
  var correct, e1, e2, e3, stmt, corr;
  if (dbl) {
    stmt = "Dans un magasin, on double tous les prix. Alors :";
    correct = "La moyenne, la mediane et l etendue sont multipliees par 2";
    e1 = "La moyenne et la mediane sont multipliees par 2, l etendue ne change pas";
    e2 = "La moyenne est multipliee par 2, la mediane et l etendue ne changent pas";
    e3 = "La moyenne, la mediane et l etendue augmentent de 2";
    corr = "Quand on double tous les prix, la moyenne, la mediane et l etendue sont multipliees par 2.";
  } else {
    stmt = "Dans un magasin, tous les prix augmentent de " + k + " EUR. Alors :";
    correct = "La moyenne et la mediane augmentent de " + k + ", l etendue ne change pas";
    e1 = "La moyenne, la mediane et l etendue augmentent de " + k;
    e2 = "La moyenne augmente de " + k + ", la mediane ne change pas";
    e3 = "La moyenne, la mediane et l etendue sont multipliees par " + k;
    corr = "Les prix augmentent tous de " + k + " EUR : la moyenne et la mediane augmentent de " + k + ". L etendue ne change pas car l ecart entre le plus haut et le plus bas prix reste le meme.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Indicateurs statistiques", subtype: "Effet d une transformation", mental: true,
    openOk: false,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 212. Probabilite conditionnelle depuis un tableau (2nde/1ere) ===
T.push(function (rng) {
  var q = ri(rng, 3, 6), p = ri(rng, 1, q - 1);
  while (gcd(p, q) !== 1) p = ri(rng, 1, q - 1);
  var m = ri(rng, 1, 5);
  var a = p * m, b = (q - p) * m;
  var c = ri(rng, 1, 8), d = ri(rng, 1, 8);
  var N = a + b + c + d;
  if (N > 40) return null;
  var correct = "$" + fracStr(a, a + b) + "$";
  var e1 = "$" + fracStr(a, N) + "$";
  var e2 = "$" + fracStr(b, a + b) + "$";
  var e3 = "$" + fracStr(c, a + b) + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Probabilite conditionnelle depuis un tableau", mental: true,
    statement: "Dans un groupe de " + N + " eleves : " + crossTab(a, b, c, d) + "On choisit au hasard un eleve qui fait du sport. La probabilite qu il fasse aussi de la musique est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Parmi les " + (a + b) + " eleves qui font du sport, " + a + " font aussi de la musique : la probabilite cherchee est $" + fracStr(a, a + b) + "$."
  };
});

// === 213. Effectif depuis une probabilite (2nde/1ere) ===
T.push(function (rng) {
  var p = pick(rng, [0.1, 0.15, 0.2, 0.25, 0.5, 0.75]);
  var N = 20 * ri(rng, 2, 20);
  var eff = Math.round(N * p);
  var p100 = Math.round(p * 100);
  var correct = "" + eff;
  var e1 = "" + p100;
  var e2 = "" + (N - eff);
  var e3 = "" + (N + p100);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Effectif depuis une probabilite", mental: true,
    statement: "Dans un lycee de " + N + " eleves, la probabilite qu un eleve choisi au hasard pratique la danse est " + decT(p, 2) + ". Le nombre d eleves qui pratiquent la danse est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + decT(p, 2) + "\\times" + N + "=" + eff + "$ : la probabilite donne la proportion de l effectif total."
  };
});

// === 214. Signe d un produit de facteurs du 1er degre (1ere) ===
T.push(function (rng) {
  var r1 = ri(rng, -6, 5);
  while (r1 === 0) r1 = ri(rng, -6, 5);
  var r2 = ri(rng, -6, 6);
  while (r2 <= r1 || r2 === 0) r2 = ri(rng, -6, 6);
  var gt = rng() < 0.5, strict = rng() < 0.5;
  var f1 = "(x" + term(-r2) + ")", f2 = "(x" + term(-r1) + ")";
  var intOpen = "]" + r1 + " ; " + r2 + "[", intClosed = "[" + r1 + " ; " + r2 + "]";
  var extOpen = "]-\\infty ; " + r1 + "[\\ \\cup\\ ]" + r2 + " ; +\\infty[";
  var extClosed = "]-\\infty ; " + r1 + "]\\ \\cup\\ [" + r2 + " ; +\\infty[";
  var inner = gt ? (strict ? extOpen : extClosed) : (strict ? intOpen : intClosed);
  var all = [intOpen, intClosed, extOpen, extClosed];
  var others = [];
  for (var i = 0; i < all.length; i++) { if (all[i] !== inner) others.push(all[i]); }
  var correct = "$" + inner + "$";
  var e1 = "$" + others[0] + "$";
  var e2 = "$" + others[1] + "$";
  var e3 = "$" + others[2] + "$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var corr;
  if (gt) {
    corr = "Un produit est positif quand ses deux facteurs ont le meme signe : $" + f1 + f2 + (strict ? ">" : "\\ge") + "0$ pour $x" + (strict ? "<" : "\\le") + " " + r1 + "$ ou $x" + (strict ? ">" : "\\ge") + " " + r2 + "$, donc $S=" + inner + "$.";
  } else {
    corr = "Un produit est negatif quand ses deux facteurs sont de signes contraires : $" + f1 + f2 + (strict ? "<" : "\\le") + "0$ pour $x$ entre $" + r1 + "$ et $" + r2 + "$, donc $S=" + inner + "$.";
  }
  return {
    niveau: "1ere", theme: "Inequations et signe", subtype: "Signe d un produit de facteurs du 1er degre", mental: true,
    statement: "Resoudre dans $\\mathbb{R}$ : $" + f1 + f2 + (gt ? (strict ? ">" : "\\ge") : (strict ? "<" : "\\le")) + "0$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 215. Expression depuis un tableau de signes (1ere) ===
T.push(function (rng) {
  var r1 = ri(rng, -6, 5);
  while (r1 === 0) r1 = ri(rng, -6, 5);
  var r2 = ri(rng, -6, 6);
  while (r2 <= r1 || r2 === 0 || r1 + r2 === 0) r2 = ri(rng, -6, 6);
  var up = rng() < 0.5;
  var f1 = "(x" + term(-r2) + ")", f2 = "(x" + term(-r1) + ")";
  var base = f1 + f2;
  var correct = up ? base : "-" + base;
  var e1 = "(x" + term(r2) + ")(x" + term(r1) + ")";
  var e2 = up ? "-" + base : base;
  var r3 = ri(rng, -6, 6);
  while (r3 === r1 || r3 === r2 || r3 === 0 || r3 === -r1 || r3 === -r2) r3 = ri(rng, -6, 6);
  var e3 = f1 + "(x" + term(-r3) + ")";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Inequations et signe", subtype: "Expression depuis un tableau de signes", mental: true,
    statement: svgSignTable(rng, r1, r2, up) + "Une expression possible de $f(x)$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$f$ s annule en $x=" + r1 + "$ et $x=" + r2 + "$, donc $f(x)=" + correct + "$. " + (up ? "Negatif entre les racines car le coefficient de $x^2$ est positif." : "Positif entre les racines car le coefficient de $x^2$ est negatif.")
  };
});

// === Tableau de signes d une fonction affine (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 1, 4) * pick(rng, [1, -1]);
  var r = ri(rng, -5, 5);
  while (r === 0) r = ri(rng, -5, 5);
  var b = -a * r;
  var negLeft = a > 0;
  var correct = svgSignTable(rng, r, null, negLeft);
  var r2 = r + pick(rng, [1, -1, 2, -2]);
  while (r2 === r || r2 === 0) r2 = r + ri(rng, 1, 3);
  var e1 = svgSignTable(rng, r, null, !negLeft);
  var e2 = svgSignTable(rng, r2, null, negLeft);
  var e3 = svgSignTable(rng, r - 3, r + 3, negLeft);
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Tableau de signes d une fonction affine", mental: true,
    openOk: false,
    statement: "$f$ est la fonction definie par $f(x)=" + cx(a) + term(b) + "$. Son tableau de signes est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$f(x)=0$ pour $x=" + r + "$. Comme $a=" + a + "$ est " + (a > 0 ? "positif, $f(x)$ est negatif avant $x=" + r + "$ et positif apres" : "negatif, $f(x)$ est positif avant $x=" + r + "$ et negatif apres") + "."
  };
});

// === Choisir le tableau de signes : affine ou second degre factorise (1ere) ===
T.push(function (rng) {
  var quad = rng() < 0.5;
  var correct, e1, e2, e3, stmt, corr;
  if (!quad) {
    var a = ri(rng, 1, 4) * pick(rng, [1, -1]);
    var r = ri(rng, -5, 5);
    while (r === 0) r = ri(rng, -5, 5);
    var b = -a * r;
    var negLeft = a > 0;
    correct = svgSignTable(rng, r, null, negLeft);
    var r2 = r + pick(rng, [1, -1, 2, -2]);
    while (r2 === r || r2 === 0) r2 = r + ri(rng, 1, 3);
    e1 = svgSignTable(rng, r, null, !negLeft);
    e2 = svgSignTable(rng, r2, null, negLeft);
    e3 = svgSignTable(rng, r - 3, r + 3, negLeft);
    stmt = "$f$ est la fonction definie par $f(x)=" + cx(a) + term(b) + "$. Son tableau de signes est :";
    corr = "$f(x)=0$ pour $x=" + r + "$. Comme $a=" + a + "$ est " + (a > 0 ? "positif, $f(x)$ est negatif avant $x=" + r + "$ et positif apres" : "negatif, $f(x)$ est positif avant $x=" + r + "$ et negatif apres") + ".";
  } else {
    var r1 = ri(rng, -5, 3);
    while (r1 === 0) r1 = ri(rng, -5, 3);
    var r2q = r1 + ri(rng, 2, 5);
    while (r2q === 0) r2q = r1 + ri(rng, 2, 5);
    var c = pick(rng, [1, -1]);
    var fa1 = "(x" + term(-r1) + ")", fa2 = "(x" + term(-r2q) + ")";
    var expr = c === 1 ? fa1 + fa2 : "-(" + fa1 + ")" + fa2;
    correct = svgSignTable(rng, r1, r2q, c === 1);
    e1 = svgSignTable(rng, r1, r2q, c !== 1);
    e2 = svgSignTable(rng, r1, null, c !== 1);
    e3 = svgSignTable(rng, r2q, null, c === 1);
    stmt = "$f$ est la fonction definie par $f(x)=" + expr + "$. Son tableau de signes est :";
    corr = "$f$ s annule en $x=" + r1 + "$ et $x=" + r2q + "$. Le coefficient de $x^2$ est " + (c === 1 ? "positif : $f(x)$ est positif a l exterieur des racines, negatif entre elles" : "negatif : $f(x)$ est negatif a l exterieur des racines, positif entre elles") + ".";
  }
  var ch2 = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Inequations et signe", subtype: "Choisir le tableau de signes", mental: true,
    openOk: false,
    statement: stmt,
    options: ch2.options, correctIndex: ch2.correctIndex,
    correction: corr
  };
});
// === 216. Nombre de solutions d une equation ax+b=cx+d (1ere) ===
T.push(function (rng) {
  var kase = ri(rng, 0, 2);
  var a, c, b, d, corr;
  if (kase === 0) {
    a = ri(rng, 1, 5); c = ri(rng, 1, 5);
    while (c === a) c = ri(rng, 1, 5);
    var x0 = ri(rng, -9, 9);
    while (x0 === 0 || x0 === 1) x0 = ri(rng, -9, 9);
    b = ri(rng, -9, 9);
    d = b + x0 * (a - c);
    if (d > 9 || d < -9) return null;
    corr = "Les coefficients de $x$ sont differents : une seule solution, $x=" + x0 + "$ (car $" + cx(a - c) + "=" + (d - b) + "$).";
  } else if (kase === 1) {
    a = ri(rng, 1, 5); c = a;
    b = ri(rng, -9, 9); d = ri(rng, -9, 9);
    while (d === b) d = ri(rng, -9, 9);
    corr = "Les deux membres ont le meme coefficient de $x$ mais des constantes differentes : $" + b + "\\ne" + d + "$, l egalite est impossible.";
  } else {
    a = ri(rng, 1, 5); c = a;
    b = ri(rng, -9, 9); d = b;
    corr = "Les deux membres sont identiques : l egalite est vraie pour tout $x$.";
  }
  var correct = kase === 0 ? "Une solution" : (kase === 1 ? "Aucune solution" : "Une infinite de solutions");
  var all = ["Aucune solution", "Une solution", "Une infinite de solutions", "Deux solutions"];
  var others = [];
  for (var i = 0; i < all.length; i++) { if (all[i] !== correct) others.push(all[i]); }
  var ch = buildChoices(rng, correct, others[0], others[1], others[2]);
  return {
    niveau: "1ere", theme: "Equations", subtype: "Nombre de solutions d une equation ax+b=cx+d", mental: true,
    statement: "L equation $" + cx(a) + term(b) + "=" + cx(c) + term(d) + "$ admet :",
    openAlt: kase === 1 ? ["aucune"] : (kase === 0 ? ["une", "1"] : ["infini", "infinite", "une infinite"]),
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 217. Equation reduite d une droite (lecture) (2nde/1ere) ===
// Annexe BO n.24 du 12/06/2025 : "Lire graphiquement l equation reduite d une droite"
// est mobilisable des la seconde (item en italique).
T.push(function (rng) {
  var niv = pickNiv(rng);
  var m = pick(rng, [-2, -1, 1, 2]);
  var p = ri(rng, -3, 3);
  while (p === 0) p = ri(rng, -3, 3);
  var c = svgCtx(-4, 4, -4, 4);
  var svg = svgGraph(c, svgLine(c, m, p, "#2563eb"));
  var correct = "y=" + cx(m) + term(p);
  var e1 = "y=" + cx(-m) + term(p);
  var e2 = "y=" + cx(m) + term(-p);
  var m2 = m / 2;
  var m2Txt = m2 === 0.5 ? "0,5x" : (m2 === -0.5 ? "-0,5x" : cx(m2));
  var e3 = "y=" + m2Txt + term(p);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: niv, theme: "Lecture graphique droites", subtype: "Equation reduite d une droite (lecture)", mental: true,
    statement: svg + "La droite representee a pour equation :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite passe par $(0 ; " + p + ")$, donc $p=" + p + "$ ; quand $x$ augmente de 1, $y$ " + (m > 0 ? "augmente" : "diminue") + " de " + Math.abs(m) + ", donc $y=" + cx(m) + term(p) + "$."
  };
});

// === 218. Evolutions successives : valeur finale (1ere) ===
T.push(function (rng) {
  var pool = [
    [5, 1, 20, 1], [20, 1, 5, 1], [10, 1, 20, 1], [20, 1, 10, 1], [20, 1, 25, 1], [25, 1, 20, 1],
    [10, 1, 10, -1], [10, -1, 10, 1], [20, 1, 20, -1], [20, -1, 20, 1],
    [5, 1, 20, -1], [20, -1, 5, 1], [10, 1, 20, -1], [20, -1, 10, 1],
    [20, 1, 5, -1], [5, -1, 20, 1], [20, 1, 10, -1], [10, -1, 20, 1],
    [20, 1, 25, -1], [25, -1, 20, 1], [10, 1, 10, 1], [20, 1, 20, 1],
    [5, -1, 20, -1], [20, -1, 5, -1], [10, -1, 20, -1], [20, -1, 10, -1],
    [20, -1, 25, -1], [25, -1, 20, -1], [10, -1, 10, -1], [20, -1, 20, -1]
  ];
  var pa = pick(rng, pool);
  var t1 = pa[0], u1 = pa[1], t2 = pa[2], u2 = pa[3];
  var cm1 = 1 + u1 * t1 / 100, cm2 = 1 + u2 * t2 / 100;
  var cmG = Math.round(cm1 * cm2 * 10000) / 10000;
  var P0 = 10 * ri(rng, 1, 10);
  var fin = Math.round(P0 * cmG * 100) / 100;
  var correct = decT(fin, 2) + " EUR";
  var e1 = P0 + " EUR";
  var e2 = decT(P0 - 0.1, 2) + " EUR";
  var e3 = decT(P0 + 0.1, 2) + " EUR";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var corrEnd = (u1 === u2) ? "Les taux ne s additionnent pas." : ((t1 === t2) ? "Une hausse et une baisse de meme taux ne se compensent pas." : "Une hausse et une baisse ne se compensent pas.");
  return {
    niveau: "1ere", theme: "Taux global d evolution", subtype: "Evolutions successives : valeur finale", mental: true,
    statement: "Un article coute " + P0 + " EUR. Son prix " + (u1 > 0 ? "augmente" : "diminue") + " de " + t1 + " % puis " + (u2 > 0 ? "augmente" : "diminue") + " de " + t2 + " %. Son prix final est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM global $=" + decT(cm1, 2) + "\\times" + decT(cm2, 2) + "=" + decT(cmG, 2) + "$, donc prix final $=" + P0 + "\\times" + decT(cmG, 2) + "=" + decT(fin, 2) + "$ EUR. " + corrEnd
  };
});

// === 219. Fraction vers decimal (2nde/1ere) ===
// Fusion des deux anciens generateurs (1ere "au millieme" + 2nde/1ere general) :
// pool commun, distracteurs uniques (inverse, x10, (p+1)/q), correction avec la
// forme n/1000 quand elle eclaircit la division.
T.push(function (rng) {
  var pool = [[1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 8], [3, 8], [5, 8], [7, 8], [1, 10], [3, 10], [7, 10], [9, 10], [1, 20], [9, 20], [13, 20], [17, 20], [1, 25], [2, 25], [3, 25], [7, 25], [1, 50], [3, 50], [7, 50], [11, 50]];
  var pa = pick(rng, pool);
  var num = pa[0], den = pa[1];
  var v = num / den;
  var correct = decT(v, 3);
  var e1 = decT(den / num, 3);
  var e2 = decT(v * 10, 3);
  var e3 = decT((num + 1) / den, 3);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Fraction vers decimal", mental: true,
    statement: "Donner l ecriture decimale de $\\dfrac{" + num + "}{" + den + "}$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Division : $" + num + "\\div " + den + "=" + decT(v, 3) + "$ (ou $\\dfrac{" + num + "}{" + den + "}=\\dfrac{" + (num * (1000 / den)) + "}{1000}$)."
  };
});

// === 220. Ordre de grandeur d une somme de puissances de 10 (1ere) ===
T.push(function (rng) {
  var a = ri(rng, -5, 8), b = ri(rng, -5, 8);
  while (Math.abs(a - b) < 2) b = ri(rng, -5, 8);
  var big = Math.max(a, b), small = Math.min(a, b);
  var diff = rng() < 0.5;
  var correct = "$10^{" + big + "}$";
  var e1 = "$10^{" + (a + b) + "}$";
  var e2 = "$10^{" + (big - small) + "}$";
  var e3 = "$10^{" + small + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Ordre de grandeur", subtype: "Ordre de grandeur d une somme de puissances de 10", mental: true,
    statement: "Le nombre $10^{" + big + "}" + (diff ? "-" : "+") + "10^{" + small + "}$ est environ egal a :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$10^{" + small + "}$ est negligeable devant $10^{" + big + "}$ : la " + (diff ? "difference" : "somme") + " est de l ordre de grandeur du plus grand terme."
  };
});


// === 222. Vraisemblance d un resultat (2nde/1ere) ===
T.push(function (rng) {
  var t = ri(rng, 10, 45);
  var base = 100 * ri(rng, 1, 9);
  var E = t * base / 100;
  var correct = "" + E;
  var e1 = "" + (E * 10);
  var e2 = decT(E / 100, 2);
  var e3 = "" + (E * 25);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  var refTxt, refNoun, refVal;
  if (t <= 12) { refTxt = "d un dixieme"; refNoun = "un dixieme"; refVal = base / 10; }
  else if (t <= 37) { refTxt = "d un quart"; refNoun = "un quart"; refVal = base / 4; }
  else { refTxt = "d une moitie"; refNoun = "une moitie"; refVal = base / 2; }
  return {
    niveau: niv, theme: "Ordre de grandeur", subtype: "Vraisemblance d un resultat", mental: true,
    openOk: false,
    statement: (rng() < 0.5 ? "Un eleve affirme que " : "Une eleve affirme que ") + t + " % de " + base + " vaut " + (E * 10) + ". Parmi ces resultats, le seul plausible est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: t + " % est proche " + refTxt + " : " + refNoun + " de " + base + " vaut " + refVal + ". Seul " + E + " a le bon ordre de grandeur."
  };
});

// === 223. Regles du produit (x fois x, fois 0, fois 1) (2nde/1ere) ===
T.push(function (rng) {
  var kase = ri(rng, 0, 3);
  var correct, e1, e2, e3, stmt, corr;
  if (kase === 0) {
    stmt = "Reduire : $x\\times x$";
    correct = "x^2";
    e1 = "2x";
    e2 = "x^3";
    e3 = "2x^2";
    corr = "$x\\times x=x^2$ (produit) : on ne confond pas $x\\times x$ et $x+x=2x$.";
  } else if (kase === 1) {
    var c1 = ri(rng, 1, 9);
    stmt = "Reduire : $x\\times 0+" + c1 + "$";
    correct = "" + c1;
    e1 = "x+" + c1;
    e2 = c1 + "x";
    e3 = "0";
    corr = "$x\\times 0=0$, donc il reste seulement $" + c1 + "$.";
  } else if (kase === 2) {
    var c2 = ri(rng, 1, 9);
    stmt = "Reduire : $x\\times 1+" + c2 + "$";
    correct = "x+" + c2;
    e1 = "x";
    e2 = "x+" + (c2 + 1);
    e3 = (c2 + 1) + "x";
    corr = "$x\\times 1=x$, donc $x+" + c2 + "$ : multiplier par 1 ne change rien.";
  } else {
    var m = ri(rng, 1, 2);
    var linTxt = m === 1 ? "x" : m + "x";
    stmt = "Reduire : $x\\times x+" + linTxt + "$";
    correct = "x^2+" + linTxt;
    e1 = (m + 1) + "x";
    e2 = "2x^2+" + linTxt;
    e3 = "x^3+" + linTxt;
    corr = "$x\\times x=x^2$ (produit) et $" + linTxt + "$ (somme) : on ne regroupe pas $x^2$ et $x$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Calcul litteral", subtype: "Regles du produit (x fois x, fois 0, fois 1)", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 224. Factoriser (facteur commun litteral) (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 5);
  var k = ri(rng, 2, 9);
  var b = a * k;
  var correct = a + "x(x+" + k + ")";
  var e1 = a + "(x+" + k + ")";
  var e2 = a + "x(x+" + b + ")";
  var e3 = a + "x^2(x+" + k + ")";
  if (hasDup(correct, e1, e2, e3)) return null;
  var vC = 4 * a + 2 * b, v1 = 2 * a + 2 * b, v2 = 4 * a + 2 * a * b, v3 = 8 * a + 4 * b;
  if (vC === v1 || vC === v2 || vC === v3) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Factoriser (facteur commun litteral)", mental: true,
    statement: "Factoriser au maximum : $" + a + "x^2+" + b + "x$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Facteur commun $" + a + "x$ : $" + a + "x^2+" + b + "x=" + a + "x(x+" + k + ")$."
  };
});

// === 225. Reconnaitre une fonction lineaire (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 1, 9);
  var correct = "$f(x)=" + a + "x$";
  var e1 = "$g(x)=" + a + "x+" + b + "$";
  var e2 = "$h(x)=" + a + "x^2$";
  var e3 = "$k(x)=\\dfrac{" + a + "}{x}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Reconnaitre une fonction lineaire", mental: true,
    openOk: false,
    statement: "Laquelle de ces fonctions est lineaire ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Une fonction lineaire s ecrit $f(x)=ax$ : sa droite representative passe par l origine."
  };
});

// === 226. Tableau de variations depuis la courbe (2nde/1ere) ===
// La question demande le tableau de variations sur la fenetre visible (bornes de la zone d abscisses montree, pas R tout entier) ; les propositions sont
// des tableaux traces en SVG. Parabole ou courbe a 2-4 variations (les cas a 4
// sont reserves a la 1re). Disponible aux deux niveaux (2nde : chapitre 16,
// 1ere : chapitre 21) et dans les deux modes de reponse.
T.push(function (rng) {
  var niv = pickNiv(rng);
  var kmax = niv === "1ere" ? 4 : 3;
  var isWave = rng() < 0.5;
  var svg, correct, e1, e2, e3, corr, ansOpen, openAlt, xL, xR;
  if (!isWave) {
    var a = pick(rng, [1, 2, -1, -2]);
    var h = ri(rng, -2, 2), kv = ri(rng, -3, 3);
    var c = parabWin(a, h, kv); xL = c.xmin; xR = c.xmax;
    svg = svgGraph(c, svgParabV(c, a, h, kv, "#2563eb"));
    var up = a > 0;
    correct = svgVarTable(h, kv, up, xL, xR);
    e1 = svgVarTable(h, kv, !up, xL, xR);
    e2 = svgVarTable(h + 1, kv, up, xL, xR);
    e3 = svgVarTable(h, kv + 1, up, xL, xR);
    var dirTxt = up ? "Decroissante sur $[" + xL + " ; " + h + "]$ puis croissante sur $[" + h + " ; " + xR + "]$" : "Croissante sur $[" + xL + " ; " + h + "]$ puis decroissante sur $[" + h + " ; " + xR + "]$";
    ansOpen = dirTxt + ", " + (up ? "minimum" : "maximum") + " $f(" + h + ")=" + kv + "$";
    openAlt = [(up ? "decroissante puis croissante" : "croissante puis decroissante") + ", " + (up ? "minimum " : "maximum ") + kv, up ? "decroissante puis croissante" : "croissante puis decroissante"];
    corr = "Sur $[" + xL + " ; " + xR + "]$, la parabole tournee vers le " + (up ? "haut" : "bas") + " change de sens en $x=" + h + "$ : $f$ est " + (up ? "decroissante puis croissante" : "croissante puis decroissante") + ", avec un " + (up ? "minimum" : "maximum") + " $f(" + h + ")=" + kv + "$.";
  } else {
    var k = ri(rng, 2, kmax);
    var pts = wavePts(rng, k);
    if (!waveMono(pts)) return null;
    var c2 = svgCtx(-5, 5, -5, 5); var tw0 = waveTan(pts, 0); var twl = waveTail(pts[0].x, pts[0].y, -tw0.x, -tw0.y, c2); var twn = waveTan(pts, pts.length - 1); var twr = waveTail(pts[pts.length - 1].x, pts[pts.length - 1].y, twn.x, twn.y, c2); xL = Math.ceil(twl.x - 0.001); xR = Math.floor(twr.x + 0.001);
    svg = svgGraph(c2, svgWave(c2, pts, "#2563eb"));
    var exts = [];
    for (var pi = 0; pi < pts.length; pi++) { if (pts[pi].ext) exts.push(pts[pi]); }
    correct = svgVarTableN(exts, null, xL, xR);
    var extsInv = [];
    for (var pi2 = 0; pi2 < exts.length; pi2++) extsInv.push({ x: exts[pi2].x, y: exts[pi2].y });
    e1 = svgVarTableN(extsInv, !(exts[0].y > 0), xL, xR);
    var extsS = [];
    for (var pi3 = 0; pi3 < exts.length; pi3++) extsS.push({ x: exts[pi3].x, y: exts[pi3].y });
    var jx = ri(rng, 0, exts.length - 1);
    extsS[jx].x = extsS[jx].x + (rng() < 0.5 ? 1 : -1);
    e2 = svgVarTableN(extsS, null, xL, xR);
    var extsV = [];
    for (var pi4 = 0; pi4 < exts.length; pi4++) extsV.push({ x: exts[pi4].x, y: exts[pi4].y });
    var jy = ri(rng, 0, exts.length - 1);
    extsV[jy].y = extsV[jy].y + (extsV[jy].y > 0 ? -1 : 1);
    e3 = svgVarTableN(extsV, null, xL, xR);
    var chunks = [];
    var valsT = [];
    var upv = exts[0].y > 0;
    chunks.push((upv ? "Croissante" : "Decroissante") + " sur $[" + xL + " ; " + exts[0].x + "]$");
    for (var ei = 0; ei < exts.length; ei++) {
      valsT.push("un " + (upv ? "maximum" : "minimum") + " $f(" + exts[ei].x + ")=" + exts[ei].y + "$");
      upv = !upv;
      var nextB = (ei + 1 < exts.length) ? "$[" + exts[ei].x + " ; " + exts[ei + 1].x + "]$" : "$[" + exts[ei].x + " ; " + xR + "]$";
      chunks.push((upv ? "Croissante" : "Decroissante") + " sur " + nextB);
    }
    ansOpen = chunks.join(", ") + ", avec " + valsT.join(", ");
    var seqD = [];
    var upv2 = exts[0].y > 0;
    for (var ei2 = 0; ei2 <= exts.length; ei2++) { seqD.push(upv2 ? "croissante" : "decroissante"); upv2 = !upv2; }
    var seqV = [];
    for (var ei3 = 0; ei3 < exts.length; ei3++) seqV.push((exts[ei3].y > 0 ? "maximum " : "minimum ") + exts[ei3].y);
    openAlt = [seqD.join(", ") + ", " + seqV.join(", "), seqD.join(", ")];
    var xsT = [];
    for (var ei4 = 0; ei4 < exts.length; ei4++) xsT.push("$x=" + exts[ei4].x + "$");
    corr = "La courbe change de sens en " + xsT.join(", ") + " : sur $[" + xL + " ; " + xR + "]$, de gauche a droite, $f$ est " + seqD.join(", ") + ", avec " + valsT.join(", ") + ".";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: niv, theme: (niv === "2nde" ? "Lecture graphique" : "Etude graphique"), subtype: "Tableau de variations (lecture graphique)", mental: true,
    statement: svg + "La courbe represente une fonction $f$ sur $[" + xL + " ; " + xR + "]$. Dresser le tableau de variations de $f$ :",
    ansOpen: ansOpen,
    openAlt: openAlt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: correct + "<br/>" + corr
  };
});

// === Tableau de signes depuis la courbe (2nde/1ere) ===
// La courbe (droite, parabole ou courbe a 2-4 variations) est donnee : on
// dresse son tableau de signes sur la fenetre visible (pas R tout entier). Les propositions sont des tableaux traces en
// SVG. Les cas a 4 variations sont reserves a la 1re. Disponible aux deux
// niveaux (2nde : chapitre 16, 1ere : chapitre 21) et dans les deux modes.
T.push(function (rng) {
  var niv = pickNiv(rng);
  var kmax = niv === "1ere" ? 4 : 3;
  var variant = ri(rng, 0, 2);
  var c = svgCtx(-5, 5, -5, 5); xL = c.xmin; xR = c.xmax;
  var svg, correct, e1, e2, e3, corr, ansOpen, openAlt, xL, xR;
  if (variant === 0) {
    var al = pick(rng, [1, 2, -1, -2]);
    var r = ri(rng, -3, 3);
    var bl = -al * r;
    svg = svgGraph(c, svgLine(c, al, bl, "#2563eb"));
    var upl = al > 0;
    correct = svgSignTable(rng, r, null, upl, xL, xR);
    e1 = svgSignTable(rng, r, null, !upl, xL, xR);
    e2 = svgSignTable(rng, r + 1, null, upl, xL, xR);
    e3 = svgSignTable(rng, r - 1, null, upl, xL, xR);
    ansOpen = (upl ? "Negatif sur $[" + xL + " ; " + r + "[$, positif sur $]" + r + " ; " + xR + "]$" : "Positif sur $[" + xL + " ; " + r + "[$, negatif sur $]" + r + " ; " + xR + "]$") + ", nulle en $x=" + r + "$";
    openAlt = [(upl ? "negatif puis positif" : "positif puis negatif") + ", nulle en " + r, upl ? "negatif puis positif" : "positif puis negatif"];
    corr = "La droite coupe l axe des abscisses en $x=" + r + "$ : sur $[" + xL + " ; " + xR + "]$, $f(x)$ est " + (upl ? "negatif avant puis positif apres" : "positif avant puis negatif apres") + " (coefficient " + (upl ? "positif" : "negatif") + ").";
  } else if (variant === 1) {
    var a = pick(rng, [1, 2, -1, -2]);
    var d = Math.abs(a) === 2 ? 2 : 2 * ri(rng, 1, 2);
    var u = ri(rng, -4, 4 - d);
    var v = u + d;
    var b = -a * (u + v);
    var cc = a * u * v;
    svg = svgGraph(c, svgParab2(c, a, b, cc, "#2563eb"));
    var up = a > 0;
    correct = svgSignTable(rng, u, v, !up, xL, xR);
    e1 = svgSignTable(rng, u, v, up, xL, xR);
    e2 = svgSignTable(rng, u + 1, v, !up, xL, xR);
    e3 = svgSignTable(rng, u, v + 1, !up, xL, xR);
    ansOpen = (up ? "Negatif sur $[" + xL + " ; " + u + "[$ et $]" + v + " ; " + xR + "]$, positif sur $]" + u + " ; " + v + "[$" : "Positif sur $[" + xL + " ; " + u + "[$ et $]" + v + " ; " + xR + "]$, negatif sur $]" + u + " ; " + v + "[$") + ", nulle en $x=" + u + "$ et $x=" + v + "$";
    openAlt = [(up ? "negatif, positif, negatif" : "positif, negatif, positif") + ", nuls en " + u + " et " + v, up ? "negatif, positif, negatif" : "positif, negatif, positif"];
    corr = "La parabole coupe l axe des abscisses en $x=" + u + "$ et $x=" + v + "$ : sur $[" + xL + " ; " + xR + "]$, $f(x)$ est " + (up ? "negatif a l exterieur des racines et positif entre elles" : "positif a l exterieur des racines et negatif entre elles") + ".";
  } else {
    var k = ri(rng, 2, kmax);
    var pts = wavePts(rng, k);
    if (!waveMono(pts)) return null;
    svg = svgGraph(c, svgWave(c, pts, "#2563eb")); var ts0 = waveTan(pts, 0); var tsl = waveTail(pts[0].x, pts[0].y, -ts0.x, -ts0.y, c); var tsn = waveTan(pts, pts.length - 1); var tsr = waveTail(pts[pts.length - 1].x, pts[pts.length - 1].y, tsn.x, tsn.y, c); xL = Math.ceil(tsl.x - 0.001); xR = Math.floor(tsr.x + 0.001);
    var zeros = [], exts = [];
    for (var pi = 0; pi < pts.length; pi++) { if (pts[pi].ext) exts.push(pts[pi]); else zeros.push(pts[pi].x); }
    var signs = [];
    var cur = (exts[0].y > 0) ? "&#8722;" : "+";
    for (var ci = 0; ci <= k + 1; ci++) { signs.push(cur); cur = (cur === "+") ? "&#8722;" : "+"; }
    correct = svgSignTableN(rng, zeros, signs, xL, xR);
    var invS = [];
    for (var ci2 = 0; ci2 < signs.length; ci2++) invS.push(signs[ci2] === "+" ? "&#8722;" : "+");
    e1 = svgSignTableN(rng, zeros, invS, xL, xR);
    var zs = [];
    for (var ci3 = 0; ci3 < zeros.length; ci3++) zs.push(zeros[ci3]);
    var jz = ri(rng, 0, zeros.length - 1);
    zs[jz] = zs[jz] + (rng() < 0.5 ? 1 : -1);
    e2 = svgSignTableN(rng, zs, signs, xL, xR);
    var fs = [];
    for (var ci4 = 0; ci4 < signs.length; ci4++) fs.push(signs[ci4]);
    var jf = ri(rng, 0, signs.length - 1);
    fs[jf] = fs[jf] === "+" ? "&#8722;" : "+";
    e3 = svgSignTableN(rng, zeros, fs, xL, xR);
    var boundsO = ["$[" + xL + " ; " + zeros[0] + "[$"];
    for (var bi = 0; bi < zeros.length - 1; bi++) boundsO.push("$]" + zeros[bi] + " ; " + zeros[bi + 1] + "[$");
    boundsO.push("$]" + zeros[zeros.length - 1] + " ; " + xR + "]$");
    var chunks = [];
    var si2 = 0;
    while (si2 < signs.length) {
      var sj = si2;
      while (sj + 1 < signs.length && signs[sj + 1] === signs[si2]) sj++;
      var seg = [];
      for (var qi = si2; qi <= sj; qi++) seg.push(boundsO[qi]);
      chunks.push((signs[si2] === "+" ? "Positif" : "Negatif") + " sur " + seg.join(" et "));
      si2 = sj + 1;
    }
    var zerosTx = [];
    for (var qi2 = 0; qi2 < zeros.length; qi2++) zerosTx.push("$x=" + zeros[qi2] + "$");
    ansOpen = chunks.join(", ") + ", nulle en " + zerosTx.join(", ");
    var seqT = [];
    for (var qi3 = 0; qi3 < signs.length; qi3++) seqT.push(signs[qi3] === "+" ? "positif" : "negatif");
    var zerosT2 = [];
    for (var qi4 = 0; qi4 < zeros.length; qi4++) zerosT2.push("" + zeros[qi4]);
    openAlt = [seqT.join(", ") + ", nuls en " + zerosT2.join(", "), seqT.join(", ")];
    corr = "La courbe coupe l axe des abscisses en " + zerosTx.join(", ") + " : sur $[" + xL + " ; " + xR + "]$, de gauche a droite, $f(x)$ est " + seqT.join(", ") + ".";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: niv, theme: (niv === "2nde" ? "Lecture graphique" : "Etude graphique"), subtype: "Tableau de signes (lecture graphique)", mental: true,
    statement: svg + "La courbe represente une fonction $f$ sur $[" + xL + " ; " + xR + "]$. Dresser le tableau de signes de $f$ :",
    ansOpen: ansOpen,
    openAlt: openAlt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: correct + "<br/>" + corr
  };
});

// === 227. Diagramme circulaire : lecture (2nde/1ere) ===
T.push(function (rng) {
  var total = rng() < 0.5 ? 360 : 180;
  var N = 12 * ri(rng, 5, 10);
  var angle = pick(rng, [30, 45, 60, 90, 120, 180]);
  if (angle >= total - 45) return null;
  if ((N * angle) % total !== 0) return null;
  var eff = N * angle / total;
  var rest = total - angle;
  var s1 = ri(rng, 15, rest - 30);
  var s2 = ri(rng, s1 + 15, rest - 15);
  var angles = [angle, s1, s2 - s1, rest - s2];
  var svg = svgPie(["A", "B", "C", "D"], angles, total);
  var correct = "" + eff;
  var d1 = eff * 2;
  var d2 = N - eff;
  if (d2 === eff) d2 = Math.round(eff / 2);
  var d3 = angle <= 90 ? Math.round(N * angle / 100) : Math.round(eff / 2);
  if (d1 > N || d1 === eff || d2 === eff || d3 === eff) return null;
  var e1 = "" + d1, e2 = "" + d2, e3 = "" + d3;
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Diagramme circulaire : lecture", mental: true,
    statement: svg + "Le diagramme " + (total === 360 ? "circulaire" : "semi-circulaire") + " represente les " + N + " eleves d un groupe. L effectif de la categorie A (secteur de $" + angle + "^{\\circ}$) est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$" + angle + "^{\\circ}$ sur $" + total + "^{\\circ}$ : $" + N + "\\times\\dfrac{" + angle + "}{" + total + "}=" + eff + "$ eleves."
  };
});

// === 228. Comparer deux boites a moustaches (1ere) ===
T.push(function (rng) {
  var xmax = 20, step = 2;
  var A = [];
  A.push(ri(rng, 0, 6));
  A.push(A[0] + ri(rng, 1, 4));
  A.push(A[1] + ri(rng, 1, 4));
  A.push(A[2] + ri(rng, 1, 4));
  A.push(A[3] + ri(rng, 1, 7));
  var B = [];
  B.push(ri(rng, 0, 6));
  B.push(B[0] + ri(rng, 2, 6));
  B.push(B[1] + ri(rng, 2, 6));
  B.push(B[2] + ri(rng, 2, 6));
  B.push(B[3] + ri(rng, 3, 10));
  if (A[4] > xmax || B[4] > xmax) return null;
  var byMed = rng() < 0.4;
  if (byMed) {
    if (A[2] === B[2]) return null;
  } else {
    if (!(B[4] - B[0] > A[4] - A[0] && B[3] - B[1] > A[3] - A[1])) return null;
  }
  var svg = svgBox2(A, B, xmax, step);
  var correct, e1, corr;
  if (byMed) {
    correct = A[2] > B[2] ? "La serie A" : "La serie B";
    e1 = A[2] > B[2] ? "La serie B" : "La serie A";
    corr = "La mediane de la serie A vaut " + A[2] + ", celle de la serie B vaut " + B[2] + " : c est la serie " + (A[2] > B[2] ? "A" : "B") + ".";
  } else {
    correct = "La serie B";
    e1 = "La serie A";
    corr = "Etendue : " + (B[4] - B[0]) + " contre " + (A[4] - A[0]) + " ; ecart interquartile : " + (B[3] - B[1]) + " contre " + (A[3] - A[1]) + ". La serie B est plus dispersee sur les deux criteres.";
  }
  var ch = buildChoices(rng, correct, e1, "Les deux autant", "On ne peut pas savoir");
  return {
    niveau: "1ere", theme: "Lire des donnees", subtype: "Comparer deux boites a moustaches", mental: true,
    statement: svg + (byMed ? "Parmi ces deux series, celle dont la mediane est la plus grande est :" : "Parmi ces deux series, la plus dispersee est :"),
    openAlt: [correct.charAt(correct.length - 1)],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 229. Moyenne par classes (1ere) ===
T.push(function (rng) {
  var c0 = 5 * ri(rng, 0, 5);
  var n1 = ri(rng, 1, 4), n2 = ri(rng, 1, 4);
  var m1 = c0 + 5, m2 = c0 + 15;
  var tot = n1 + n2;
  if ((n1 * m1 + n2 * m2) % tot !== 0) return null;
  var mean = (n1 * m1 + n2 * m2) / tot;
  var n1Txt = n1 === 1 ? "1 valeur" : n1 + " valeurs";
  var n2Txt = n2 === 1 ? "1 valeur" : n2 + " valeurs";
  var correct = "" + mean;
  var e1 = "" + (c0 + 10);
  var e2 = decT(c0 + 12.5, 1);
  var e3 = n2 > n1 ? "" + m2 : "" + m1;
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Indicateurs statistiques", subtype: "Moyenne par classes", mental: true,
    statement: "Une serie compte " + n1Txt + " dans $[" + c0 + " ; " + (c0 + 10) + "[$ et " + n2Txt + " dans $[" + (c0 + 10) + " ; " + (c0 + 20) + "[$. En prenant les centres de classes, la moyenne estimee est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$(" + n1 + "\\times" + m1 + "+" + n2 + "\\times" + m2 + ")\\div" + tot + "=" + (n1 * m1 + n2 * m2) + "\\div" + tot + "=" + mean + "$."
  };
});

// === 230. Validite d une probabilite (2nde/1ere) ===
T.push(function (rng) {
  // nombre valide : decimal en centiemes, fraction propre, ou borne 0/1
  var validNum = function () {
    var w = ri(rng, 0, 2);
    if (w === 0) return decT(ri(rng, 1, 99) / 100, 2);
    if (w === 1) { var den = ri(rng, 2, 12); return fracStr(ri(rng, 1, den - 1), den); }
    return pick(rng, ["0", "1"]);
  };
  // nombre invalide : negatif ou strictement superieur a 1
  var invalidNum = function () {
    var w = ri(rng, 0, 3);
    if (w === 0) return decT(1 + ri(rng, 1, 99) / 100, 2);
    if (w === 1) return decT(-ri(rng, 1, 99) / 100, 2);
    if (w === 2) { var den2 = ri(rng, 2, 9); return fracStr(ri(rng, den2 + 1, den2 * 2 - 1), den2); }
    return "-" + fracStr(ri(rng, 1, 3), pick(rng, [2, 4, 5]));
  };
  var mode = ri(rng, 0, 3);
  var correct, e1, e2, e3, stmt, corr;
  if (mode === 0 || mode === 3) {
    correct = validNum();
    e1 = invalidNum();
    e2 = invalidNum();
    while (e2 === e1) e2 = invalidNum();
    e3 = invalidNum();
    while (e3 === e1 || e3 === e2) e3 = invalidNum();
    if (mode === 0) {
      stmt = "Parmi ces nombres, lequel peut etre une probabilite ?";
    } else {
      var ctx = pick(rng, [
        "qu il pleuve demain",
        "de tirer un 6 avec un de a six faces",
        "que le bus du matin soit en retard",
        "de tirer une carte de pique dans un jeu de cartes"
      ]);
      stmt = "On note $p$ la probabilite " + ctx + ". Parmi ces valeurs, laquelle peut convenir pour $p$ ?";
    }
    corr = "Une probabilite est un nombre compris entre 0 et 1 (inclus). Les autres valeurs ne sont pas comprises entre 0 et 1.";
  } else if (mode === 1) {
    correct = invalidNum();
    e1 = validNum();
    e2 = validNum();
    while (e2 === e1) e2 = validNum();
    e3 = validNum();
    while (e3 === e1 || e3 === e2) e3 = validNum();
    stmt = "Parmi ces nombres, lequel ne peut PAS etre une probabilite ?";
    corr = "Une probabilite est un nombre compris entre 0 et 1 (inclus) : les trois autres valeurs conviennent. La reponse correcte, elle, n est pas comprise entre 0 et 1.";
  } else {
    correct = pick(rng, ["0 %", "10 %", "20 %", "25 %", "50 %", "75 %", "80 %", "100 %"]);
    var bad = shuf(rng, ["120 %", "150 %", "200 %", "-30 %", "350 %"]);
    e1 = bad[0]; e2 = bad[1]; e3 = bad[2];
    stmt = "Une probabilite peut s ecrire en pourcentage. Lequel de ces nombres peut etre une probabilite ?";
    corr = "Une probabilite est comprise entre 0 et 1, c est-a-dire entre 0 % et 100 %. Seule la valeur " + correct + " est dans cet intervalle.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Probabilites", subtype: "Validite d une probabilite", mental: true,
    openOk: false,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});
// === 231. Traduire une probabilite (1ere) ===
T.push(function (rng) {
  var ctx = pick(rng, [
    ["du sport", "de la musique", "S", "M"],
    ["du velo", "de la danse", "V", "D"],
    ["du latin", "de l espagnol", "L", "E"]
  ]);
  var p1 = 10 * ri(rng, 1, 9), p2 = 10 * ri(rng, 1, 9);
  var A = ctx[2], B = ctx[3];
  var kase = ri(rng, 0, 2);
  var cap = "$P(" + A + "\\cap " + B + ")$";
  var cup = "$P(" + A + "\\cup " + B + ")$";
  var cond = "$P_" + A + "(" + B + ")$";
  var pb = "$P(" + B + ")$";
  var correct, e1, e2, e3, corr, fin;
  if (kase === 0) {
    correct = cap; e1 = cup; e2 = cond; e3 = pb;
    fin = " ET " + ctx[1] + " se note :";
    corr = "ET se traduit par l intersection : " + cap + " ; sachant se traduirait par une probabilite conditionnelle.";
  } else if (kase === 1) {
    correct = cup; e1 = cap; e2 = cond; e3 = pb;
    fin = " OU " + ctx[1] + " se note :";
    corr = "OU se traduit par l union : " + cup + ".";
  } else {
    correct = cond; e1 = cap; e2 = cup; e3 = pb;
    fin = " sachant qu il fait " + ctx[0] + " se note :";
    corr = "Sachant se traduit par une probabilite conditionnelle : " + cond + ".";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites conditionnelles", subtype: "Traduire une probabilite", mental: true,
    statement: "Dans un lycee, " + p1 + " % des eleves font " + ctx[0] + " et, parmi eux, " + p2 + " % font aussi " + ctx[1] + ". La probabilite qu un eleve choisi au hasard fasse " + ctx[0] + fin,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// ============================================================
// CATALOGUE & GENERATION
// ============================================================

// ============================================================
// NOUVEAUX MODELES (revue prof : densification 1re ch 5 + alignement EAM)
// ============================================================

// === 231. Taux reciproque (1ere) ===
T.push(function (rng) {
  var pool = [[20, 25], [25, 20], [50, 100], [60, 150], [75, 300], [80, 400]];
  var pa = pick(rng, pool);
  var t = pa[0], tr = pa[1];
  var correct = "+" + tr + " %";
  var e1 = "+" + t + " %";
  var e2 = "-" + tr + " %";
  var e3 = "+" + (100 - t) + " %";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Evolution reciproque", subtype: "Taux reciproque", mental: false,
    statement: "Apres une baisse de " + t + " %, de quel pourcentage faut-il augmenter pour revenir au prix initial ?",
    openAlt: ["hausse de " + tr + " %"],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "CM de la baisse : $" + decT(1 - t / 100, 2) + "$ ; CM reciproque $=\\dfrac{1}{" + decT(1 - t / 100, 2) + "}=" + decT(1 + tr / 100, 2) + "$, soit une hausse de " + tr + " % (une hausse de " + t + " % ne suffirait pas)."
  };
});

// === 232. Coefficient reciproque (1ere) ===
T.push(function (rng) {
  var pool = [[0.5, 2], [0.8, 1.25], [0.25, 4], [0.4, 2.5], [1.25, 0.8], [2, 0.5], [4, 0.25]];
  var pa = pick(rng, pool);
  var cm = pa[0], rec = pa[1];
  var correct = decT(rec, 2);
  var e1 = decT(cm, 2);
  var e2 = decT(2 - cm, 2);
  var e3 = decT(rec + 0.5, 2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Evolution reciproque", subtype: "Coefficient reciproque", mental: false,
    statement: "Le prix d un article a ete multiplie par " + decT(cm, 2) + ". Par quel coefficient faut-il le multiplier pour revenir au prix initial ?",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Coefficient reciproque $=\\dfrac{1}{" + decT(cm, 2) + "}=" + decT(rec, 2) + "$ : multiplier par " + decT(rec, 2) + " ramene au prix initial."
  };
});

// === 233. Esperance d une loi simple (1ere) ===
T.push(function (rng) {
  // tirage avec retry interne : esperance entiere construite par design (E tire, v3 deduit)
  for (var attE = 0; attE < 25; attE++) {
    var v1 = ri(rng, -3, 6), v2 = ri(rng, -3, 6);
    while (v2 === v1) v2 = ri(rng, -3, 6);
    var a = ri(rng, 1, 4), b = ri(rng, 1, 4);
    while (a + b > 5) { a = ri(rng, 1, 4); b = ri(rng, 1, 4); }
    var c = 6 - a - b;
    var cands = [];
    for (var eE = -3; eE <= 6; eE++) {
      var numE = 6 * eE - a * v1 - b * v2;
      if (numE % c !== 0) continue;
      var v3E = numE / c;
      if (v3E < -3 || v3E > 6 || v3E === v1 || v3E === v2) continue;
      if (Math.max(v1, v2, v3E) <= 0 || Math.min(v1, v2, v3E) >= 0) continue;
      cands.push({ E: eE, v3: v3E });
    }
    if (cands.length === 0) continue;
    var pk = cands[Math.floor(rng() * cands.length)];
    var v3 = pk.v3, E = pk.E;
    var correct = "" + E;
    var e1 = "" + (v1 + v2 + v3);
    var e2 = "" + (E + 1);
    var e3 = "" + (E - 1);
    if (hasDup(correct, e1, e2, e3)) continue;
    var ch = buildChoices(rng, correct, e1, e2, e3);
    return {
      niveau: "1ere", theme: "Probabilites", subtype: "Esperance d une loi simple", mental: false,
      statement: "Une loi de probabilite donne les gains $" + v1 + "$, $" + v2 + "$ et $" + v3 + "$ de probabilites respectives $" + fracStr(a, 6) + "$, $" + fracStr(b, 6) + "$ et $" + fracStr(c, 6) + "$. L esperance de cette loi est :",
      options: ch.options, correctIndex: ch.correctIndex,
      correction: "$E=" + fracStr(a, 6) + "\\times(" + v1 + ")+" + fracStr(b, 6) + "\\times(" + v2 + ")+" + fracStr(c, 6) + "\\times(" + v3 + ")=" + E + "$."
    };
  }
  return null;
});

// === 234. Linearite de l esperance (1ere) ===
T.push(function (rng) {
  var e = ri(rng, 2, 9);
  var k = ri(rng, 2, 3);
  var c = pick(rng, [-3, -2, 2, 3, 5]);
  var val = k * e + c;
  var correct = "" + val;
  var e1 = "" + (k * e);
  var e2 = "" + (e + c);
  var e3 = "" + (k * (e + c));
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Probabilites", subtype: "Linearite de l esperance", mental: true,
    statement: "$E(X)=" + e + "$. Alors $E(" + k + "X" + term(c) + ")=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Linearite de l esperance : $E(aX+b)=a\\times E(X)+b=" + k + "\\times " + e + term(c) + "=" + val + "$."
  };
});

// === 235. Variance d une loi uniforme (1ere) ===
T.push(function (rng) {
  var n = pick(rng, [2, 3, 5]);
  var sum = 0, sum2 = 0, i;
  for (i = 1; i <= n; i++) { sum += i; sum2 += i * i; }
  var Ex = sum / n, Ex2 = sum2 / n;
  var V = Ex2 - Ex * Ex;
  var correct = n === 3 ? "$" + fracStr(2, 3) + "$" : "$" + decT(V, 2) + "$";
  var exs = decT(Ex, 2);
  var e2s = n === 3 ? fracStr(14, 3) : decT(Ex2, 2);
  var ex2s = n === 3 ? "4" : decT(Ex * Ex, 2);
  var vs = n === 3 ? fracStr(2, 3) : decT(V, 2);
  var e1 = "$" + exs + "$";
  var e2 = "$" + e2s + "$";
  var e3 = n === 3 ? "$\\sqrt{" + fracStr(2, 3) + "}$" : "$\\sqrt{" + decT(V, 2) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Indicateurs statistiques", subtype: "Variance d une loi uniforme", mental: false,
    statement: "Une variable aleatoire X suit la loi uniforme sur les entiers de 1 a " + n + ". La variance de X est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$E(X)=" + exs + "$ et $E(X^{2})=" + e2s + "$, donc $V(X)=E(X^{2})-[E(X)]^{2}=" + e2s + "-" + ex2s + "=" + vs + "$."
  };
});

// === 236. Distance entre deux points (2nde/1ere) ===
T.push(function (rng) {
  var trip = pick(rng, [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]]);
  var dx = trip[0], dy = trip[1], d = trip[2];
  var sx = pick(rng, [1, -1]), sy = pick(rng, [1, -1]);
  var xA = ri(rng, -3, 3), yA = ri(rng, -3, 3);
  var xB = xA + dx * sx, yB = yA + dy * sy;
  var dxA = xB - xA, dyA = yB - yA;
  var pA = dxA < 0 ? "(" + dxA + ")" : "" + dxA;
  var pB = dyA < 0 ? "(" + dyA + ")" : "" + dyA;
  var correct = "" + d;
  var e1 = "" + (dx + dy);
  var e2 = "" + (dx * dx + dy * dy);
  var e3 = "$\\sqrt{" + (dx + dy) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Reperage", subtype: "Distance entre deux points", mental: true,
    statement: "Dans un repere orthonorme, $A(" + xA + " ; " + yA + ")$ et $B(" + xB + " ; " + yB + ")$. La distance $AB$ vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$AB^{2}=" + pA + "^{2}+" + pB + "^{2}=" + (dx * dx + dy * dy) + "$, donc $AB=\\sqrt{" + (dx * dx + dy * dy) + "}=" + d + "$."
  };
});

// === 237. Volume d un pave droit (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 2, 9), c = ri(rng, 2, 9);
  if (a === b && b === c) return null;
  var V = a * b * c;
  var correct = "" + V;
  var e1 = "" + (2 * (a * b + b * c + c * a));
  var e2 = "" + (a + b + c);
  var e3 = "" + (a * b + b * c);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d un pave droit", mental: true,
    statement: "Un pave droit mesure " + a + " cm sur " + b + " cm sur " + c + " cm. Son volume vaut, en cm$^3$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$V=" + a + "\\times " + b + "\\times " + c + "=" + V + "$ cm$^3$."
  };
});

// === 238. Volume d une boule (2nde/1ere) ===
T.push(function (rng) {
  var r = pick(rng, [2, 3]);
  var vTxt = r === 3 ? "36" : "\\dfrac{" + (4 * r * r * r) + "}{3}";
  var correct = "$" + vTxt + "\\pi$ cm$^3$";
  var e1, e2, e3;
  if (r === 3) {
    e1 = "$27\\pi$ cm$^3$";
    e2 = "$9\\pi$ cm$^3$";
    e3 = "$108\\pi$ cm$^3$";
  } else {
    e1 = "$16\\pi$ cm$^3$";
    e2 = "$8\\pi$ cm$^3$";
    e3 = "$\\dfrac{16}{3}\\pi$ cm$^3$";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d une boule", mental: false,
    statement: "Une boule a pour rayon " + r + " cm. Son volume exact vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$V=\\dfrac{4}{3}\\pi r^{3}=\\dfrac{4}{3}\\pi\\times " + (r * r * r) + "=" + vTxt + "\\pi$ cm$^3$."
  };
});

// === 239. Lecture d un tableau de valeurs (2nde/1ere) ===
T.push(function (rng) {
  var xs = [], ys = [], seen = {}, i, j;
  for (i = 0; i < 4; i++) {
    var x = ri(rng, -3, 4);
    while (seen["x" + x]) x = ri(rng, -3, 4);
    seen["x" + x] = 1;
    xs.push(x);
  }
  var y0 = ri(rng, -5, 7);
  var k = ri(rng, 0, 3);
  ys[k] = y0;
  for (j = 0; j < 4; j++) {
    if (j === k) continue;
    var y = ri(rng, -5, 7);
    while (y === y0) y = ri(rng, -5, 7);
    ys[j] = y;
  }
  var t = "<table style='border-collapse:collapse;margin:6px auto'><tr><td style='border:1px solid #94a3b8;padding:1px 8px;text-align:center;background:#e2e8f0;font-weight:bold;color:#0f172a'>$x$</td>";
  for (i = 0; i < 4; i++) t += "<td style='border:1px solid #94a3b8;padding:1px 8px;text-align:center'>" + xs[i] + "</td>";
  t += "</tr><tr><td style='border:1px solid #94a3b8;padding:1px 8px;text-align:center;background:#e2e8f0;font-weight:bold;color:#0f172a'>$f(x)$</td>";
  for (i = 0; i < 4; i++) t += "<td style='border:1px solid #94a3b8;padding:1px 8px;text-align:center'>" + ys[i] + "</td>";
  t += "</tr></table>";
  var correct = "" + xs[k];
  var e1 = "" + y0;
  var e2 = "" + xs[(k + 1) % 4];
  var e3 = "" + xs[(k + 2) % 4];
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Images et antecedents", subtype: "Lecture d un tableau de valeurs", mental: true,
    statement: t + "Un tableau de valeurs de la fonction $f$ est donne. L antecedent de $" + y0 + "$ par $f$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Dans le tableau, $f(" + xs[k] + ")=" + y0 + "$ : l antecedent de $" + y0 + "$ par $f$ est $" + xs[k] + "$."
  };
});

// === 240. Intervalle et inequation (2nde/1ere) ===
T.push(function (rng) {
  var k = ri(rng, -5, 5);
  var strict = rng() < 0.5;
  var op = strict ? "<" : "\\le";
  var correct = strict ? "$]-\\infty ; " + k + "[$" : "$]-\\infty ; " + k + "]$";
  var e1 = strict ? "$]-\\infty ; " + k + "]$" : "$]-\\infty ; " + k + "[$";
  var e2 = "$[" + k + " ; +\\infty[$";
  var e3 = "$]" + k + " ; +\\infty[$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Inequations et signe", subtype: "Intervalle et inequation", mental: true,
    statement: "L ensemble des solutions de l inequation $x " + op + " " + k + "$ est :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: (strict ? "Inegalite stricte : la borne $" + k + "$ est exclue. " : "Inegalite large : la borne $" + k + "$ est incluse. ") + "Les solutions sont les nombres inferieurs a $" + k + "$ : $S=]-\\infty ; " + k + (strict ? "[" : "]") + "$."
  };
});

// === 241. Produit de notations scientifiques (2nde/1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9), b = ri(rng, 2, 9);
  while (b === a) b = ri(rng, 2, 9);
  var p = ri(rng, 1, 4) * pick(rng, [1, -1]), q = ri(rng, 1, 4) * pick(rng, [1, -1]);
  var m = a * b, e = p + q; var pS = p < 0 ? "(" + p + ")" : "" + p; var qS = q < 0 ? "(" + q + ")" : "" + q;
  if (m >= 10) { m = m / 10; e = e + 1; }
  var correct = "$" + decT(m, 1) + "\\times 10^{" + e + "}$";
  var e1 = "$" + decT(m, 1) + "\\times 10^{" + (e + 1) + "}$";
  var e2 = "$" + (a + b) + "\\times 10^{" + (p + q) + "}$";
  var e3 = "$" + decT(m, 1) + "\\times 10^{" + (p * q) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Nombres et ecritures", subtype: "Produit de notations scientifiques", mental: true,
    statement: "$(" + a + "\\times 10^{" + p + "})\\times(" + b + "\\times 10^{" + q + "})=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On multiplie les mantisses et on additionne les exposants : $" + a + "\\times " + b + "\\times 10^{" + pS + "+" + qS + "}" + (a * b >= 10 ? "=" + (a * b) + "\\times 10^{" + (p + q) + "}=" + decT(m, 1) + "\\times 10^{" + e + "}" : "") + "$."
  };
});


// === 243. Simplifier une racine carree (1ere) ===
T.push(function (rng) {
  var m = pick(rng, [2, 3, 5]);
  var k = ri(rng, 2, 6);
  var n = k * k * m;
  var correct = "$" + k + "\\sqrt{" + m + "}$";
  var e1 = "$" + (k * k) + "\\sqrt{" + m + "}$";
  var e2 = "$\\sqrt{" + m + "}$";
  var e3 = "$" + k + "\\sqrt{" + (m === 2 ? 3 : 2) + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Puissances", subtype: "Simplifier une racine carree", mental: true,
    statement: "Simplifier : $\\sqrt{" + n + "}$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$\\sqrt{" + n + "}=\\sqrt{" + (k * k) + "\\times " + m + "}=\\sqrt{" + (k * k) + "}\\times\\sqrt{" + m + "}=" + k + "\\sqrt{" + m + "}$."
  };
});

// === 244. Denominateur rationnel (1ere) ===
T.push(function (rng) {
  var k = pick(rng, [2, 3, 5, 6, 7]);
  var correct = "$\\dfrac{\\sqrt{" + k + "}}{" + k + "}$";
  var e1 = "$\\sqrt{" + k + "}$";
  var e2 = "$\\dfrac{1}{" + k + "}$";
  var e3 = "$" + k + "\\sqrt{" + k + "}$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Puissances", subtype: "Denominateur rationnel", mental: false,
    statement: "Ecrire $\\dfrac{1}{\\sqrt{" + k + "}}$ sans radical au denominateur :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "On multiplie numerateur et denominateur par $\\sqrt{" + k + "}$ : $\\dfrac{1}{\\sqrt{" + k + "}}=\\dfrac{\\sqrt{" + k + "}}{\\sqrt{" + k + "}\\times\\sqrt{" + k + "}}=\\dfrac{\\sqrt{" + k + "}}{" + k + "}$."
  };
});
// === 245. Volume d un cone (2nde/1ere) ===
T.push(function (rng) {
  var r = ri(rng, 2, 6);
  var h = pick(rng, [3, 6, 9, 12]);
  var k = r * r * h / 3;
  var correct = "$" + k + "\\pi$ cm$^3$";
  var e1 = "$" + (r * r * h) + "\\pi$ cm$^3$";
  var e2 = "$" + k + "$ cm$^3$";
  var e3 = "$" + (r * h / 3) + "\\pi$ cm$^3$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d un cone", mental: true,
    statement: "Un cone a pour rayon " + r + " cm et pour hauteur " + h + " cm. Son volume exact vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$V=\\dfrac{\\pi r^{2}h}{3}=\\dfrac{" + (r * r) + "\\times " + h + "}{3}\\times\\pi=" + k + "\\pi$ cm$^3$."
  };
});

// === 246. Volume d un prisme (2nde/1ere) ===
T.push(function (rng) {
  var tri = rng() < 0.5;
  var b = ri(rng, 2, 8), d = ri(rng, 2, 8), H = ri(rng, 2, 9);
  var B, correct, e1, e2, e3, stmt, corr;
  if (tri) {
    while ((b * d) % 2 !== 0) { b = ri(rng, 2, 8); d = ri(rng, 2, 8); }
    B = b * d / 2;
    correct = "" + (B * H);
    e1 = "" + (b * d * H);
    e2 = "" + ((b + d) * H);
    e3 = "" + (B + H);
    stmt = "Un prisme droit a pour base un triangle rectangle de cotes " + b + " cm et " + d + " cm, et pour hauteur " + H + " cm. Son volume vaut, en cm$^3$ :";
    corr = "Aire de la base : $B=\\dfrac{" + b + "\\times " + d + "}{2}=" + B + "$ cm$^2$. Volume : $V=B\\times H=" + B + "\\times " + H + "=" + (B * H) + "$ cm$^3$.";
  } else {
    B = b * d;
    correct = "" + (B * H);
    e1 = "" + ((b + d) * H);
    e2 = "" + (B + H);
    e3 = "" + (2 * (b + d) * H);
    stmt = "Un prisme droit a pour base un rectangle de longueur " + b + " cm et de largeur " + d + " cm, et pour hauteur " + H + " cm. Son volume vaut, en cm$^3$ :";
    corr = "Aire de la base : $B=" + b + "\\times " + d + "=" + B + "$ cm$^2$. Volume : $V=B\\times H=" + B + "\\times " + H + "=" + (B * H) + "$ cm$^3$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Volume d un prisme", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 247. Factoriser (carre parfait) (2nde/1ere) ===
T.push(function (rng) {
  var b = ri(rng, 2, 12);
  var plus = rng() < 0.5;
  var sgn = plus ? "+" : "-";
  var expr = "x^{2}" + sgn + (2 * b) + "x+" + (b * b);
  var correct = "$(x" + sgn + b + ")^{2}$";
  var e1 = "$(x" + (plus ? "-" : "+") + b + ")^{2}$";
  var e2 = "$(x+" + b + ")(x-" + b + ")$";
  var e3 = "$" + expr + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Factoriser (carre parfait)", mental: true,
    statement: "Factoriser : $" + expr + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Le terme du milieu vaut $2\\times " + b + "\\times x=" + (2 * b) + "x$ et le dernier terme $" + (b * b) + "=" + b + "^{2}$ : on reconnait un carre parfait. $" + expr + "=" + correct.substring(1, correct.length - 1) + "$."
  };
});

// === 248. Substitution (2nde/1ere) ===
T.push(function (rng) {
  var x = ri(rng, 2, 6) * pick(rng, [1, -1]);
  var a = ri(rng, 2, 4);
  var b = ri(rng, -6, 6);
  var c = a * x + b;
  var d = a * ri(rng, 2, 3);
  var e = ri(rng, -9, 9);
  while (e === 0) e = ri(rng, -9, 9);
  var correct = "" + (d * x + e);
  var e1 = "" + (d * x - e);
  var e2 = "" + (d * c + e);
  var e3 = "" + (d * x + b);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Substitution", mental: true,
    statement: "Si $" + a + "x" + term(b) + "=" + c + "$, alors $" + cx(d) + term(e) + "=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "De $" + a + "x" + term(b) + "=" + c + "$, on tire $x=" + ((c - b) / a) + "$. Donc $" + cx(d) + term(e) + "=" + d + "\\times(" + x + ")" + term(e) + "=" + correct + "$."
  };
});

// === 249. Substitution (fraction) (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 6);
  var p = ri(rng, 1, a - 1);
  while (gcd(p, a) !== 1) p = ri(rng, 1, a - 1);
  var sgn = pick(rng, [1, -1]);
  var b = ri(rng, -9, 9);
  var c = sgn * p + b;
  var d = ri(rng, 2, 9);
  while (d % a === 0) d = ri(rng, 2, 9);
  var e = ri(rng, -9, 9);
  while (e === 0) e = ri(rng, -9, 9);
  var num = e * a + sgn * d * p;
  if (num === 0 || sgn * d * p - e * a === 0 || b * a + sgn * d * p === 0) return null;
  var correct = fracStr(num, a);
  var e1 = fracStr(sgn * d * p - e * a, a);
  var e2 = "" + (d * c + e);
  var e3 = fracStr(b * a + sgn * d * p, a);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Equations", subtype: "Substitution (fraction)", mental: true,
    statement: "Si $" + a + "x" + term(b) + "=" + c + "$, alors $" + cx(d) + term(e) + "=$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "De $" + a + "x" + term(b) + "=" + c + "$, on tire $x=" + fracStr(sgn * p, a) + "$. Donc $" + cx(d) + term(e) + "=" + d + "\\times\\left(" + fracStr(sgn * p, a) + "\\right)" + term(e) + "=" + correct + "$."
  };
});

// === 250. Fonctions de reference (1ere) ===
// Comparer A et B par encadrement de n (cahier 1re ch 6, Spé) :
// difference affine (A-B de signe constant) ou carre vs identite.
T.push(function (rng) {
  var affine = rng() < 0.5; var cn = function (v) { return v === 1 ? "n" : v + "n"; };
  var correct, e1, e2, e3, stmt, corr;
  if (affine) {
    var m = ri(rng, 1, 3);
    var k = m + 1;
    var lo = ri(rng, 2, 9);
    var hi = lo + 1;
    var low = rng() < 0.5;
    var bnd = low ? lo : hi;
    var q = ri(rng, 2, 9);
    var p = q + bnd;
    stmt = "On pose $A=" + p + "-" + cn(k) + "$ et $B=" + q + "-" + cn(m) + "$, avec $" + lo + "<n<" + hi + "$. Alors :";
    correct = low ? "$A<B$" : "$A>B$";
    e1 = low ? "$A>B$" : "$A<B$";
    e2 = "$A=B$";
    e3 = "On ne peut pas savoir";
    corr = "$A-B=(" + p + "-" + q + ")-(" + k + "-" + m + ")n=" + bnd + "-n$. Comme $" + lo + "<n<" + hi + "$, on a $" + bnd + "-n" + (low ? "<0" : ">0") + "$, donc $A" + (low ? "<" : ">") + "B$.";
  } else {
    var kk = ri(rng, 1, 4);
    var pp = ri(rng, 5, 20);
    var big = rng() < 0.5;
    var clo = big ? 1 : 0;
    var chi = big ? 5 : 1;
    stmt = "On pose $A=" + pp + "-" + (kk === 1 ? "" : kk) + "n^{2}$ et $B=" + pp + "-" + cn(kk) + "$, avec $" + clo + "<n<" + chi + "$. Alors :";
    correct = big ? "$A<B$" : "$A>B$";
    e1 = big ? "$A>B$" : "$A<B$";
    e2 = "$A=B$";
    e3 = "On ne peut pas savoir";
    corr = "Sur $" + clo + "<n<" + chi + "$, on a $n^{2}" + (big ? ">" : "<") + "n$, donc $-" + (kk === 1 ? "" : kk) + "n^{2}" + (big ? "<" : ">") + "-" + cn(kk) + "$ : $A" + (big ? "<" : ">") + "B$.";
  }
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Comparer deux nombres", subtype: "Fonctions de reference", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 251. Inequation racine carree (1ere) ===
T.push(function (rng) {
  var a = ri(rng, 2, 9);
  var strict = rng() < 0.5;
  var op = strict ? "<" : "\\le";
  var cl = strict ? "[" : "]";
  var correct = "$[0 ; " + (a * a) + cl + "$";
  var e1 = "$]-\\infty ; " + (a * a) + cl + "$";
  var e2 = "$[0 ; " + a + cl + "$";
  var e3 = "$[0 ; \\sqrt{" + a + "}" + cl + "$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Inequations et signe", subtype: "Inequation racine carree", mental: true,
    statement: "Resoudre dans $[0 ; +\\infty[$ : $\\sqrt{x}" + op + a + "$",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La racine carree n est definie que pour $x\\ge 0$. De plus, comme tous les nombres en jeu sont positifs, $\\sqrt{x}" + op + a + "$ s ecrit aussi $x" + op + (a * a) + "$. Donc $S=" + correct.substring(1, correct.length - 1) + "$."
  };
});

// === 252. Somme de puissances (1ere) ===
T.push(function (rng) {
  var v2 = rng() < 0.5;
  var correct, e1, e2, e3, stmt, corr;
  if (!v2) {
    var b = pick(rng, [2, 3, 4, 5, 10]);
    var n = ri(rng, 2, 5);
    stmt = "$" + b + "^{" + n + "}+" + b + "^{" + n + "}=$";
    correct = "$2\\times " + b + "^{" + n + "}$";
    e1 = "$" + b + "^{" + (2 * n) + "}$";
    e2 = "$" + (2 * b) + "^{" + n + "}$";
    e3 = "$2\\times " + b + "^{" + (n + 1) + "}$";
    corr = "C est deux fois la meme puissance : $" + b + "^{" + n + "}+" + b + "^{" + n + "}=2\\times " + b + "^{" + n + "}$ (les exposants ne s additionnent pas).";
  } else {
    var k = pick(rng, [2, 3, 4]);
    var n2 = ri(rng, 2, 5);
    var C = k * n2 + 1;
    var base = 1;
    for (var i = 0; i < k; i++) base = base * 2;
    stmt = "Sachant que $" + base + "^{n}+" + base + "^{n}=2^{" + C + "}$, la valeur de $n$ est :";
    correct = "" + n2;
    e1 = "" + (n2 + 1);
    e2 = "" + (n2 - 1);
    e3 = "" + (C - 1);
    corr = "$" + base + "^{n}=2^{" + k + "n}$, donc $" + base + "^{n}+" + base + "^{n}=2\\times 2^{" + k + "n}=2^{" + k + "n+1}$. Ainsi $" + k + "n+1=" + C + "$, soit $n=" + n2 + "$.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Puissances", subtype: "Somme de puissances", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 253. Relation d evolution (1ere) ===
T.push(function (rng) {
  var t = pick(rng, [5, 10, 15, 20, 25, 80]);
  var cm = 1 + t / 100;
  var correct = "$A(n+1)=A(n)\\times\\left(1+\\dfrac{" + t + "}{100}\\right)$";
  var e1 = "$A(n+1)=A(n)+" + t + "$";
  var e2 = "$A(n+1)=A(n)\\times\\dfrac{" + t + "}{100}$";
  var e3 = "$A(n+1)=A(n)+\\dfrac{" + t + "}{100}$";
  var ch = buildChoices(rng, correct, e1, e2, e3);
  return {
    niveau: "1ere", theme: "Taux d evolution", subtype: "Relation d evolution", mental: true,
    statement: "Le nombre d adherents d un club augmente de " + t + " % par an. $A(n)$ designe le nombre d adherents l annee $n$. Alors :",
    options: ch.options, correctIndex: ch.correctIndex,
    ansOpen: correct,
    openAlt: ["$A(n+1)=A(n)+\\dfrac{" + t + "}{100}\\times A(n)$", "$A(n+1)=A(n)\\times " + decT(cm, 2) + "$", "$A(n+1)=" + decT(cm, 2) + "A(n)$"],
    correction: "Augmenter de " + t + " %, c est multiplier par $1+\\dfrac{" + t + "}{100}=" + decT(cm, 2) + "$ : $A(n+1)=A(n)\\times " + decT(cm, 2) + "$."
  };
});

// === 254. Aire d un demi-disque (2nde/1ere) ===
T.push(function (rng) {
  var r = pick(rng, [4, 6, 8, 10]);
  var k = r * r / 2;
  var correct = "$" + k + "\\pi$ cm$^2$";
  var e1 = "$" + (r * r) + "\\pi$ cm$^2$";
  var e2 = "$" + r + "\\pi$ cm$^2$";
  var e3 = "$" + (r / 2) + "\\pi$ cm$^2$";
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Aire d un demi-disque", mental: true,
    statement: "Un demi-disque a pour rayon " + r + " cm. Son aire exacte vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$A=\\dfrac{\\pi r^{2}}{2}=\\dfrac{" + (r * r) + "}{2}\\times\\pi=" + k + "\\pi$ cm$^2$."
  };
});
// === 255. Angle remarquable : hypotenuse (2nde/1ere) ===
T.push(function (rng) {
  var v = ri(rng, 0, 2);
  var s, ang, side, hypLen, correct, e1, e2, e3, corr;
  if (v === 0) {
    s = ri(rng, 2, 12); ang = 30; side = "oppose"; hypLen = 2 * s;
    correct = "" + hypLen;
    e1 = s % 2 === 0 ? "" + (s / 2) : "$\\dfrac{" + s + "}{2}$";
    e2 = "" + s;
    e3 = "$" + s + "\\sqrt{3}$";
    corr = "Angle remarquable : $\\sin(30^{\\circ})=\\dfrac{1}{2}$. Le cote oppose mesure " + s + " cm, donc l hypotenuse vaut $2\\times " + s + "=" + hypLen + "$ cm.";
  } else if (v === 1) {
    s = ri(rng, 2, 12); ang = 60; side = "adjacent"; hypLen = 2 * s;
    correct = "" + hypLen;
    e1 = s % 2 === 0 ? "" + (s / 2) : "$\\dfrac{" + s + "}{2}$";
    e2 = "" + s;
    e3 = "$" + s + "\\sqrt{3}$";
    corr = "Angle remarquable : $\\cos(60^{\\circ})=\\dfrac{1}{2}$. Le cote adjacent mesure " + s + " cm, donc l hypotenuse vaut $2\\times " + s + "=" + hypLen + "$ cm.";
  } else {
    s = ri(rng, 2, 10); ang = 45; side = "oppose"; hypLen = s * Math.sqrt(2);
    correct = "$" + s + "\\sqrt{2}$ cm";
    e1 = "$" + s + "\\sqrt{3}$ cm";
    e2 = s % 2 === 0 ? "$" + (s / 2) + "\\sqrt{2}$ cm" : "$\\dfrac{" + s + "}{2}\\sqrt{2}$ cm";
    e3 = "" + (2 * s) + " cm";
    corr = "Angle remarquable : $\\sin(45^{\\circ})=\\dfrac{\\sqrt{2}}{2}$. Le cote oppose mesure " + s + " cm, donc l hypotenuse vaut $" + s + "\\sqrt{2}$ cm.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Angle remarquable : hypotenuse", mental: true,
    statement: svgTriRemark(ang, hypLen, side, s) + "La longueur marquee ? vaut :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 256. Double Pythagore (2nde/1ere) ===
T.push(function (rng) {
  var tri = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20], [7, 24, 25], [20, 21, 29]]);
  var a = tri[0], b = tri[1], hyp = tri[2];
  var d = rng() < 0.5 ? a : b;
  var e = d === a ? b : a;
  var correct = "" + e;
  var e1 = "" + (hyp - d);
  var e2 = "" + hyp;
  var e3 = "" + Math.round(Math.sqrt(hyp * hyp + d * d));
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Pythagore Thales trigonometrie", subtype: "Double Pythagore", mental: true,
    statement: svgDoubleTri(a, b, d) + "Le triangle $ABC$ est rectangle en $B$ et le triangle $AFC$ est rectangle en $F$. On donne $AB=" + a + "$ cm, $BC=" + b + "$ cm et $AF=" + d + "$ cm. La longueur $FC$ vaut, en cm :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Dans $ABC$ rectangle en $B$ : $AC^{2}=AB^{2}+BC^{2}=" + a + "^{2}+" + b + "^{2}=" + (a * a + b * b) + "$, donc $AC=\\sqrt{" + (a * a + b * b) + "}=" + hyp + "$ cm. Puis dans $AFC$ rectangle en $F$ : $FC^{2}=AC^{2}-AF^{2}=" + (hyp * hyp) + "-" + (d * d) + "=" + (hyp * hyp - d * d) + "$, donc $FC=\\sqrt{" + (hyp * hyp - d * d) + "}=" + e + "$ cm."
  };
});
// Familles de sous-types : regroupement pedagogique calque sur les "A retenir"
// des cahiers (2 a 5 familles par chapitre). L UI affiche les familles au premier
// niveau et les sous-types au second ; genSession garde sa semantique exacte.
// === Audit BO n.24 du 12/06/2025 (session 2027) : ajouts ===

// 252. Coefficient directeur depuis les coordonnees de deux points (2nde/1ere)
// Annexe BO : "Determiner le coefficient directeur d une droite a partir des
// coordonnees de deux de ses points" - absent du moteur avant l audit.
T.push(function (rng) {
  var m = ri(rng, -3, 3); if (m === 0) m = 1;
  var dx = ri(rng, 1, 3);
  var x1 = ri(rng, -2, 2), x2 = x1 + dx;
  var p = ri(rng, -4, 4);
  var y1 = m * x1 + p, y2 = m * x2 + p;
  var dy = y2 - y1;
  var correct = "" + m;
  var e1 = "" + (m + 1), e2 = "" + (m - 1), e3 = "" + dy;
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Fonctions affines", subtype: "Coefficient directeur (deux points)", mental: true,
    statement: "$d$ est une droite passant par $A(" + x1 + " ; " + y1 + ")$ et $B(" + x2 + " ; " + y2 + ")$. Son coefficient directeur est :",
    ansOpen: correct,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Coefficient directeur $=\\\\dfrac{y_B-y_A}{x_B-x_A}=\\\\dfrac{" + dy + "}{" + dx + "}=" + m + "$."
  };
});

// 253. Identifier une droite d equation donnee parmi des figures (2nde/1ere)
// Annexe BO : "Tracer une droite donnee par son equation reduite" - version QCM
// lisible (choisir la figure), le trac e pur etant ecarte comme dans les cahiers.
T.push(function (rng) {
  var m = pick(rng, [-2, -1, 1, 2]);
  var p = ri(rng, -3, 3);
  while (p === 0) p = ri(rng, -3, 3);
  var c = svgCtx(-4, 4, -4, 4);
  function fig(a, b) {
    return svgGraph(c, svgLine(c, a, b, "#2563eb") + "<text x='10' y='20' font-size='16' fill='#334155' font-weight='bold'>(d)</text>");
  }
  var e1 = fig(-m, p), e2 = fig(m, -p), e3 = fig(m, p + (p > 0 ? -1 : 1));
  var correct = fig(m, p);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lecture graphique droites", subtype: "Identifier la droite (equation)", mental: true,
    statement: "Laquelle de ces droites a pour equation reduite $y=" + cx(m) + term(p) + "$ ?",
    openOk: false,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "La droite cherchee coupe l axe des ordonnees a l ordonnee $" + p + "$ et, quand $x$ augmente de 1, $y$ " + (m > 0 ? "augmente" : "diminue") + " de " + Math.abs(m) + "."
  };
});

// 254. Montrer que puis conclure : forme factorisee puis produit nul (2nde/1ere)
// Esprit sujets zero : "montrer que f(x) = ... puis en deduire les solutions".
// En QCM, la partie "montrer" devient une verification que l eleve peut faire
// de tete (substitution d une racine), la question porte sur la deduction.
T.push(function (rng) {
  var a = ri(rng, 1, 4), b = ri(rng, 1, 4);
  if (a === b) b = a + 1;
  var s = a + b, pp = a * b;
  var fTxt = "x^2" + (s >= 0 ? "+" : "-") + Math.abs(s) + "x" + term(pp);
  var factTxt = "(x" + term(-a) + ")(x" + term(-b) + ")";
  var correct = "x=" + a + " et x=" + b;
  var e1 = "x=" + (-a) + " et x=" + (-b);
  var e2 = "x=" + s + " et x=" + pp;
  var e3 = "x=" + a + " et x=" + (-b);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Equations", subtype: "Montrer que puis conclure (equation)", mental: true,
    statement: "$f(x)=" + fTxt + "$. Verifier que $f(" + a + ")=0$, puis en deduire les solutions de $f(x)=0$ :",
    ansOpen: "x=" + a + " et x=" + b,
    openAlt: ["x=" + b + " et x=" + a, "x=" + a + " ; x=" + b, "x=" + b + " ; x=" + a, "" + a + " et " + b, "" + b + " et " + a],
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$f(" + a + ")=" + a + "^2" + term(s) + "\\times " + a + term(pp) + "=0$ : $f(" + a + ")=0$, la forme factorisee $f(x)=" + factTxt + "$ est valide. Equation produit nul : $x=" + a + "$ ou $x=" + b + "$."
  };
});

// 255. Montrer que puis conclure : identite remarquable et calcul mental (2nde/1ere)
T.push(function (rng) {
  var k = ri(rng, 2, 4);
  var base = pick(rng, [10, 20, 50]);
  var big = base * base - k * k;
  var nA = base - k, nB = base + k;
  var correct = "" + big;
  var e1 = "" + (base * base + k * k);
  var e2 = "" + (big + 2 * k * base);
  var e3 = "" + (big - 1);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Developper et factoriser", subtype: "Montrer que puis conclure (identites)", mental: true,
    statement: "Verifier que $" + nA + " \\times " + nB + "=(" + base + "-" + k + ")(" + base + "+" + k + ")$, puis en deduire la valeur de $" + nA + " \\times " + nB + "$ :",
    ansOpen: "" + big,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "Identite $(a-b)(a+b)=a^2-b^2$ avec $a=" + base + "$ et $b=" + k + "$ : $" + nA + " \\times " + nB + "=" + base + "^2-" + k + "^2=" + base * base + "-" + k * k + "=" + big + "$."
  };
});

var SUBTYPE_FAMILIES = {
  "Proportions": [
    ["Tableaux de proportionnalite", ["Quatrieme proportionnelle", "Tableau de proportionnalite"]],
    ["Proportions en pourcentage", ["Proportion en pourcentage", "Complement de proportions"]],
    ["Totaux et proportions composees", ["Retrouver le total", "Proportion d une proportion"]]
  ],
  "Pourcentages": [
    ["Prendre un pourcentage", ["Pourcentage d une quantite", "Pourcentage du complement", "Pourcentage d un pourcentage"]],
    ["Retrouver la reference", ["Retrouver le taux", "Retrouver le prix initial"]]
  ],
  "Taux d evolution": [
    ["Coefficient multiplicateur", ["Coefficient multiplicateur", "CM vers taux", "CM repete"]],
    ["Appliquer une evolution", ["Appliquer une evolution", "Taux d evolution"]],
    ["Relations d evolution", ["Relation d evolution"]]
  ],
  "Taux global d evolution": [
    ["Coefficients globaux", ["CM global (evolutions successives)", "CM global (trois evolutions)"]],
    ["Valeur finale et evolutions opposees", ["Evolutions opposees", "Evolutions successives : valeur finale"]]
  ],
  "Evolution reciproque": [
    ["Taux et coefficients reciproques", ["Evolution reciproque", "Taux reciproque (hausse)", "Taux reciproque", "Coefficient reciproque"]]
  ],
  "Comparer deux nombres": [
    ["Comparer des fractions", ["Comparer des fractions", "Comparaison sans calcul"]],
    ["Ranger et encadrer", ["Ranger dans l ordre croissant", "Exploiter une inegalite"]],
    ["Comparer par le calcul", ["Signe de la difference", "Fonctions de reference"]]
  ],
  "Fractions": [
    ["Sommes et differences", ["Somme de fractions", "Priorites operatoires"]],
    ["Produits, quotients et inverses", ["Produit de fractions", "Quotient de fractions", "Inverse d une fraction", "Fraction a etage"]],
    ["Simplifier et decomposer", ["Simplifier une fraction", "Decomposition entier + fraction", "Egalite de fractions"]],
    ["Fractions et quantites", ["Fraction d une quantite", "Retrouver le tout"]]
  ],
  "Puissances": [
    ["Regles sur les puissances", ["Produit de puissances de 10", "Quotient de puissances de 10", "Puissance de puissance", "Produit meme exposant", "Regrouper les exposants"]],
    ["Calculer des puissances", ["Evaluer une puissance", "Calcul mele", "Somme de puissances"]],
    ["Puissances de 10 et encadrements", ["Encadrer par puissances de 10", "Exposant decimal manquant", "Exposant litteral"]],
    ["Racines carrees", ["Produit de racines carrees", "Simplifier une racine carree", "Denominateur rationnel"]]
  ],
  "Nombres et ecritures": [
    ["Notation scientifique", ["Notation scientifique", "Scientifique vers decimal", "Comparer des scientifiques", "Produit de notations scientifiques"]],
    ["Decimaux, fractions et pourcentages", ["Decimal vers fraction", "Fraction vers decimal", "Decomposition canonique", "Pourcentage et ecritures"]]
  ],
  "Ordre de grandeur": [
    ["Ordres de grandeur", ["Ordre de grandeur d un produit", "Ordre de grandeur d un quotient", "Ordre de grandeur d une somme de puissances de 10"]],
    ["Estimer et controler", ["Unite adaptee", "Estimer un pourcentage", "Vraisemblance d un resultat"]]
  ],
  "Conversions d unites": [
    ["Longueurs, masses et aires", ["Longueurs et masses", "Aires"]],
    ["Volumes et contenances", ["Volumes et contenances"]],
    ["Durees et vitesses", ["Durees", "Vitesses", "Calculer une duree (v = d/t)"]],
    ["Unites informatiques", ["Unites informatiques"]]
  ],
  "Calcul litteral": [
    ["Reduire, evaluer et regles de calcul", ["Reduction", "Evaluer une expression", "Oppose d une somme", "Regles du produit (x fois x, fois 0, fois 1)"]],
    ["Traduire en expression", ["Phrase vers expression", "Composer une expression", "Longueur en fonction de x"]],
    ["Programmes et parentheses", ["Programme de calcul", "Supprimer des parentheses"]],
    ["Distributivite", ["Distributivite simple", "Coefficient fractionnaire"]]
  ],
  "Developper et factoriser": [
    ["Developper", ["Developper (x+p)(x+q)", "Double distributivite", "Developper (x plus ou moins b)^2", "Expression composee"]],
    ["Factoriser", ["Factoriser (difference de carres)", "Factoriser (facteur commun)", "Factoriser (facteur commun litteral)", "Factoriser (carre parfait)", "Montrer que puis conclure (identites)"]],
    ["Calcul mental et quotients", ["Difference de deux carres", "Quotient litteral"]]
  ],
  "Equations": [
    ["Equations du premier degre", ["Equation du premier degre", "Equation avec parentheses", "Nombre de solutions d une equation ax+b=cx+d", "Parametre en pourcentage"]],
    ["Equations produit et quotient", ["Equation produit nul", "Equation quotient", "Factorisation puis produit nul", "Montrer que puis conclure (equation)"]],
    ["Equations avec carres", ["Equation x^2 = a", "Equation (x - a)^2 = b"]],
    ["Tester et substituer", ["Tester une solution", "Substitution", "Substitution (fraction)"]]
  ],
  "Inequations et signe": [
    ["Resoudre une inequation", ["Resoudre une inequation", "Intervalle et inequation", "Tester une solution d une inequation"]],
    ["Signe d une expression", ["Signe de ax+b", "Signe d un produit de facteurs du 1er degre", "Expression depuis un tableau de signes", "Choisir le tableau de signes"]],
    ["Carre et racine", ["Inequation x^2 et a", "Inequation racine carree"]],
    ["Quotients", ["Inequation quotient"]]
  ],
  "Isoler une variable": [
    ["Transposer une formule", ["Transposition de formule", "Dimension depuis une formule"]],
    ["Applications numeriques", ["Application numerique", "Isoler puis calculer"]]
  ],
  "Resoudre un probleme": [
    ["Mise en equation", ["Choisir la modelisation", "Prix en fonction de lettres"]],
    ["Problemes a etapes", ["Fraction d un reste", "Probleme de forfait", "Probleme d ages"]]
  ],
  "Images et antecedents": [
    ["Images et antecedents par le calcul", ["Calculer une image", "Antecedents d une valeur", "Vocabulaire image antecedent", "Image d une fraction", "Antecedent par un quotient"]],
    ["Tableaux de valeurs", ["Lecture d un tableau de valeurs"]]
  ],
  "Lecture graphique": [
    ["Lecture sur droites", ["Image par lecture graphique", "Antecedent par lecture graphique", "Ordonnee a l origine (lecture)", "Zero d une droite (lecture)", "Signe selon le graphique", "Coordonnees du point marque"]],
    ["Paraboles", ["Sommet d une parabole", "Nombre d antecedents (parabole)", "Image sur une parabole", "Antecedents sur une parabole"]],
    ["Tableaux de signes et variations", ["Tableau de variations (lecture graphique)", "Tableau de signes (lecture graphique)"]]
  ],
  "Equation de courbe": [
    ["Points et courbes", ["Ordonnee a l origine", "Intersection avec un axe", "Appartenance a une courbe", "Position d un point", "Point sur une droite cartesienne"]],
    ["Droites et intersections", ["Intersection de deux droites"]]
  ],
  "Fonctions affines": [
    ["Images et antecedents", ["Image par une fonction affine", "Antecedent par une fonction affine"]],
    ["Expression d une fonction affine", ["Coefficient directeur", "Coefficient directeur (deux points)", "Equation reduite de droite", "Reconnaitre une fonction affine", "Expression depuis deux images", "Reconnaitre une fonction lineaire"]],
    ["Variations et entiers", ["Sens de variation", "Plus grand entier", "Plus petit entier"]],
    ["Signes", ["Signe depuis deux valeurs", "Tableau de signes d une fonction affine"]]
  ],
  "Lecture graphique droites": [
    ["Lire une droite", ["Coefficient directeur (lecture)", "Equation reduite d une droite (lecture)", "Identifier la droite (equation)", "Comparer deux droites"]]
  ],
  "Etude graphique": [
    ["Variations et extrema", ["Variations et comparaison", "Maximum d une fonction"]],
    ["Signes et solutions", ["Signes et solutions", "Inequations (lecture graphique)"]],
    ["Paraboles", ["Position d une parabole"]],
    ["Tableaux de signes et variations", ["Tableau de variations (lecture graphique)", "Tableau de signes (lecture graphique)"]]
  ],
  "Indicateurs statistiques": [
    ["Moyennes", ["Moyenne", "Moyenne ponderee", "Moyenne par classes", "Valeur manquante"]],
    ["Mediane et rangs", ["Mediane", "Rang de la mediane"]],
    ["Dispersion et frequence", ["Etendue", "Variance d une loi uniforme", "Frequence"]],
    ["Comparer des series", ["Comparer deux series", "Effet d une transformation"]]
  ],
  "Lire des donnees": [
    ["Diagrammes circulaires", ["Angle d un secteur", "Effectif total depuis un secteur", "Diagramme circulaire : lecture"]],
    ["Diagrammes en barres et histogrammes", ["Comparer des barres", "Diagramme en barres : lecture", "Diagramme en barres : total", "Lire un histogramme"]],
    ["Quartiles et boites", ["Ecart interquartile", "Lecture des quartiles", "FCC et quartiles", "Comparer deux boites a moustaches"]],
    ["Nuages de points", ["Lire un nuage de points"]]
  ],
  "Probabilites": [
    ["Probabilites simples", ["Probabilite simple", "Evenement contraire", "Validite d une probabilite"]],
    ["Union, intersection et conditionnelles", ["Union (incompatibles)", "Intersection (independance)", "Intersection et tableau croise", "Probabilite conditionnelle depuis un tableau"]],
    ["Lois de probabilite", ["Completer une loi", "Esperance d une loi simple", "Linearite de l esperance", "Effectif depuis une probabilite"]],
    ["Experiences composees", ["Somme de deux des", "Denombrer une experience composee", "Tirage avec remise", "Comparer deux urnes"]]
  ],
  "Probabilites conditionnelles": [
    ["Probabilites conditionnelles", ["Probabilite conditionnelle", "Calculer une conditionnelle", "Traduire une probabilite"]],
    ["Arbres et intersections", ["Intersection et conditionnelle", "Partition (arbre)", "Loi des noeuds"]],
    ["Tirages sans remise", ["Tirage sans remise"]]
  ],
  "Reperage": [
    ["Droite graduee", ["Situer un nombre", "Abscisse et graduation", "Lire une abscisse (droite graduee)"]],
    ["Coordonnees", ["Coordonnees d un point", "Milieu d un segment", "Distance entre deux points"]]
  ],
  "Perimetres aires et volumes": [
    ["Perimetres", ["Perimetre d un rectangle", "Perimetre d un triangle", "Perimetre d un demi-disque", "Cote d un carre", "Longueur d un rectangle"]],
    ["Aires", ["Aire d un rectangle", "Aire d un triangle", "Aire d un disque", "Aire d un demi-disque"]],
    ["Volumes", ["Volume d un cylindre", "Volume d une pyramide", "Volume d un pave droit", "Volume d une boule", "Volume d un cone", "Volume d un prisme"]],
    ["Figures et conversions", ["Conversion dans un calcul", "Comparer des figures"]]
  ],
  "Pythagore Thales trigonometrie": [
    ["Pythagore", ["Pythagore : troisieme cote", "Pythagore valeur exacte", "Reciproque de Pythagore", "Double Pythagore"]],
    ["Thales", ["Thales : longueur manquante"]],
    ["Trigonometrie", ["Rapport trigonometrique", "Angle remarquable", "Angle remarquable : hypotenuse"]]
  ]
};
function subtypeFamilies(theme) { return SUBTYPE_FAMILIES[theme] || []; }

// === 257. Lire un histogramme (2nde/1ere) - BO : lire un graphique, un histogramme ===
T.push(function (rng) {
  var k = ri(rng, 4, 5);
  var amp = pick(rng, [2, 5, 10]);
  var counts = [], tot = 0, i;
  for (i = 0; i < k; i++) { var c = ri(rng, 2, 9); counts.push(c); tot += c; }
  var bounds = [];
  for (i = 0; i <= k; i++) bounds.push(i * amp);
  var svg = svgHist(bounds, counts);
  var mode = ri(rng, 0, 2);
  var correct, e1, e2, e3, stmt, corr;
  if (mode === 0) {
    var ci = ri(rng, 0, k - 1);
    correct = "" + counts[ci];
    e1 = "" + (counts[ci] + 1);
    e2 = "" + (counts[ci] - 1);
    e3 = "" + counts[(ci + 1) % k];
    stmt = svg + "L histogramme represente une serie statistique. Quel est l effectif de la classe $[" + bounds[ci] + " ; " + bounds[ci + 1] + "[$ ?";
    corr = "On lit la hauteur de la barre de la classe $[" + bounds[ci] + " ; " + bounds[ci + 1] + "[$ sur l axe des effectifs : " + counts[ci] + ".";
  } else if (mode === 1) {
    correct = "" + tot;
    e1 = "" + (tot + amp);
    e2 = "" + (tot - counts[0]);
    e3 = "" + (tot + 2);
    stmt = svg + "L histogramme represente une serie statistique. L effectif total est :";
    corr = "On additionne les effectifs de toutes les classes : " + counts.join(" + ") + " = " + tot + ".";
  } else {
    var mi = 0;
    for (i = 1; i < k; i++) { if (counts[i] > counts[mi]) mi = i; }
    var nmax = 0;
    for (i = 0; i < k; i++) { if (counts[i] === counts[mi]) nmax++; }
    if (nmax > 1) return null;
    correct = "$[" + bounds[mi] + " ; " + bounds[mi + 1] + "[$";
    e1 = "$[" + bounds[(mi + 1) % k] + " ; " + bounds[(mi + 1) % k + 1] + "[$";
    e2 = "$[" + bounds[(mi + 2) % k] + " ; " + bounds[(mi + 2) % k + 1] + "[$";
    e3 = "On ne peut pas savoir";
    stmt = svg + "L histogramme represente une serie statistique. La classe modale est :";
    corr = "La classe modale est celle de plus grand effectif : $[" + bounds[mi] + " ; " + bounds[mi + 1] + "[$, avec un effectif de " + counts[mi] + ".";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Lire un histogramme", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 258. Lire un nuage de points (2nde/1ere) - BO : courbe, nuage de points (diagramme cartesien) ===
T.push(function (rng) {
  var n = ri(rng, 8, 12);
  var pts = [], seen = {}, i;
  while (pts.length < n) {
    var x = ri(rng, -4, 4), y = ri(rng, -4, 4);
    var key = x + "," + y;
    if (seen[key]) continue;
    seen[key] = 1;
    pts.push([x, y]);
  }
  var c = svgCtx(-5, 5, -5, 5);
  var mode = ri(rng, 0, 1);
  var correct, e1, e2, e3, stmt, corr, inner = "";
  if (mode === 0) {
    var mi = ri(rng, 0, pts.length - 1);
    var mx = pts[mi][0], my = pts[mi][1];
    for (i = 0; i < pts.length; i++) {
      if (i === mi) continue;
      inner += "<circle cx='" + svgPX(c, pts[i][0]) + "' cy='" + svgPY(c, pts[i][1]) + "' r='4' fill='#3b82f6'/>";
    }
    inner += "<circle cx='" + svgPX(c, mx) + "' cy='" + svgPY(c, my) + "' r='5' fill='#dc2626'/>";
    inner += "<text x='" + svgPX(c, mx) + "' y='" + (svgPY(c, my) - 10) + "' font-size='15' fill='#dc2626' text-anchor='middle'>M</text>";
    correct = "(" + mx + " ; " + my + ")";
    e1 = "(" + my + " ; " + mx + ")";
    e2 = "(" + (-mx) + " ; " + my + ")";
    e3 = "(" + mx + " ; " + (-my) + ")";
    stmt = svgGraph(c, inner) + "Le nuage de points represente une serie de mesures. Les coordonnees du point $M$ sont :";
    corr = "On lit l abscisse puis l ordonnee du point $M$ sur les axes gradues : $M(" + mx + " ; " + my + ")$.";
  } else {
    var cnt = 0;
    for (i = 0; i < pts.length; i++) {
      inner += "<circle cx='" + svgPX(c, pts[i][0]) + "' cy='" + svgPY(c, pts[i][1]) + "' r='4' fill='#3b82f6'/>";
      if (pts[i][1] > 0) cnt++;
    }
    if (cnt === 0 || cnt === n) return null;
    correct = "" + cnt;
    e1 = "" + (cnt + 1);
    e2 = "" + (n - cnt);
    e3 = "" + (cnt - 1);
    stmt = svgGraph(c, inner) + "Le nuage de points represente une serie de mesures. Combien de points ont une ordonnee positive ?";
    corr = "Les points d ordonnee positive sont ceux au-dessus de l axe des abscisses : il y en a " + cnt + ".";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Lire des donnees", subtype: "Lire un nuage de points", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 259. Perimetre d un triangle (2nde/1ere) - BO : perimetres (polygone) ===
T.push(function (rng) {
  var rect = rng() < 0.5;
  var a, b, hyp, P, correct, e1, e2, e3, stmt, corr;
  if (rect) {
    var tri = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20]]);
    a = tri[0]; b = tri[1]; hyp = tri[2];
    P = a + b + hyp;
    correct = "" + P;
    e1 = "" + (a + b);
    e2 = "" + (P + 2);
    e3 = "" + (2 * (a + b));
    stmt = "Un triangle rectangle a pour cotes de l angle droit " + a + " cm et " + b + " cm. Son perimetre vaut, en cm :";
    corr = "L hypotenuse au carre vaut $" + a + "^{2}+" + b + "^{2}=" + (a * a + b * b) + "$, donc l hypotenuse mesure $" + hyp + "$ cm. Perimetre : $" + a + "+" + b + "+" + hyp + "=" + P + "$ cm.";
  } else {
    a = ri(rng, 3, 12); b = ri(rng, 3, 12); hyp = ri(rng, 3, 12);
    while (a + b <= hyp || a + hyp <= b || b + hyp <= a) { a = ri(rng, 3, 12); b = ri(rng, 3, 12); hyp = ri(rng, 3, 12); }
    P = a + b + hyp;
    correct = "" + P;
    e1 = "" + (a + b);
    e2 = "" + (P + 2);
    e3 = "" + (P - 2);
    stmt = "Un triangle a pour cotes " + a + " cm, " + b + " cm et " + hyp + " cm. Son perimetre vaut, en cm :";
    corr = "Le perimetre est la somme des trois cotes : $" + a + "+" + b + "+" + hyp + "=" + P + "$ cm.";
  }
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Perimetre d un triangle", mental: true,
    statement: stmt,
    options: ch.options, correctIndex: ch.correctIndex,
    correction: corr
  };
});

// === 260. Aire d un rectangle (2nde/1ere) - BO : aires (rectangle) ===
T.push(function (rng) {
  var l = ri(rng, 2, 9), L = l + ri(rng, 1, 9);
  var A = L * l;
  var correct = "" + A;
  var e1 = "" + (2 * (L + l));
  var e2 = "" + (L + l);
  var e3 = "" + (A + 2);
  if (hasDup(correct, e1, e2, e3)) return null;
  var ch = buildChoices(rng, correct, e1, e2, e3);
  var niv = pickNiv(rng);
  return {
    niveau: niv, theme: "Perimetres aires et volumes", subtype: "Aire d un rectangle", mental: true,
    statement: "Un rectangle a pour longueur " + L + " cm et pour largeur " + l + " cm. Son aire vaut, en cm$^2$ :",
    options: ch.options, correctIndex: ch.correctIndex,
    correction: "$A=L\\times l=" + L + "\\times " + l + "=" + A + "$ cm$^2$."
  };
});
// Course aux nombres : pool de sous-types mentaux transversaux (rubrique
// d ouverture des cahiers), 10 questions en mode reponse courte.
var COURSE_SUBS = ["Somme de fractions", "Fraction d une quantite", "Pourcentage d une quantite", "Complement de proportions", "Produit de puissances de 10", "Quotient de puissances de 10", "Longueurs et masses", "Durees", "Ordre de grandeur d un produit", "Unite adaptee", "Moyenne", "Etendue", "Probabilite simple", "Evenement contraire", "Reduction", "Evaluer une expression", "Calculer une image", "Equation du premier degre", "Coefficient multiplicateur", "Perimetre d un rectangle", "Aire d un triangle", "Volume d un pave droit"];
// genCourse : n questions (defaut 10, max 20) ouvertes, sous-types distincts du pool
function genCourse(niveau, seed, count) {
  var n = count || 10;
  if (n < 2) n = 2;
  if (n > 20) n = 20;
  var cat = buildCatalog();
  var okm = openOkMap();
  var sm = subtypeMap();
  var pool = [];
  for (var cs = 0; cs < COURSE_SUBS.length; cs++) {
    var sub = COURSE_SUBS[cs], found = false;
    for (var th in cat[niveau]) {
      if (found || !cat[niveau].hasOwnProperty(th)) continue;
      var arr = cat[niveau][th];
      for (var i2 = 0; i2 < arr.length; i2++) {
        if (found) break;
        if (!okm[arr[i2]]) continue;
        if (sm[arr[i2]][sub]) { pool.push({ idx: arr[i2], sub: sub }); found = true; }
      }
    }
  }
  var order = shuf(makeRng(seed), pool);
  var questions = [], seenStmt = {}, qi = 0;
  while (questions.length < n && qi < order.length) {
    var pick = order[qi];
    qi++;
    var subMap = {};
    subMap[pick.sub] = 1;
    var g = genOne(pick.idx, niveau, null, seed * 31 + qi * 1013, subMap, "open");
    if (g && !seenStmt[g.statement]) { questions.push(g); seenStmt[g.statement] = 1; }
  }
  return questions;
}
var CHAPTERS = {
  "2nde": [
    { titre: "1. Calculer avec des proportions", themes: ["Proportions"] },
    { titre: "2. Calculer avec des pourcentages", themes: ["Pourcentages"] },
    { titre: "3. Passer du pourcentage au coefficient (et inversement)", themes: ["Taux d evolution"] },
    { titre: "4. Comparer deux nombres", themes: ["Comparer deux nombres"] },
    { titre: "5. Effectuer des operations entre des fractions simples", themes: ["Fractions"] },
    { titre: "6. Effectuer des operations sur les puissances", themes: ["Puissances"] },
    { titre: "7. Passer d une ecriture d un nombre a une autre", themes: ["Nombres et ecritures"] },
    { titre: "8. Estimer un ordre de grandeur", themes: ["Ordre de grandeur"] },
    { titre: "9. Effectuer des conversions d unites", themes: ["Conversions d unites"] },
    { titre: "10. Effectuer un calcul litteral elementaire", themes: ["Calcul litteral"] },
    { titre: "11. Developper, factoriser", themes: ["Developper et factoriser"] },
    { titre: "12. Resoudre une equation", themes: ["Equations"] },
    { titre: "13. Resoudre une inequation", themes: ["Inequations et signe"] },
    { titre: "14. Isoler une variable et calculer", themes: ["Isoler une variable"] },
    { titre: "15. Resoudre un probleme", themes: ["Resoudre un probleme"] },
    { titre: "16. Determiner des images et des antecedents", themes: ["Images et antecedents", "Lecture graphique"] },
    { titre: "17. Exploiter une equation de courbe", themes: ["Equation de courbe"] },
    { titre: "18. Travailler avec les fonctions affines", themes: ["Fonctions affines", "Lecture graphique droites"] },
    { titre: "19. Calculer et interpreter des indicateurs statistiques", themes: ["Indicateurs statistiques"] },
    { titre: "20. Representer et lire des donnees statistiques", themes: ["Lire des donnees"] },
    { titre: "21. Calculer des probabilites", themes: ["Probabilites"] },
    { titre: "22. Se reperer dans un plan ou sur une droite", themes: ["Reperage"] },
    { titre: "23. Calculer des perimetres, des aires, des volumes", themes: ["Perimetres aires et volumes"] },
    { titre: "24. Calculer avec Pythagore, Thales et la trigonometrie", themes: ["Pythagore Thales trigonometrie"] }

  ],
  "1ere": [
    { titre: "1. Calculer avec des proportions", themes: ["Proportions"] },
    { titre: "2. Calculer avec des pourcentages", themes: ["Pourcentages"] },
    { titre: "3. Calculer et utiliser un taux d evolution", themes: ["Taux d evolution"] },
    { titre: "4. Determiner un taux global d evolution", themes: ["Taux global d evolution"] },
    { titre: "5. Determiner une evolution reciproque", themes: ["Evolution reciproque"] },
    { titre: "6. Comparer deux nombres", themes: ["Comparer deux nombres"] },
    { titre: "7. Effectuer des operations entre des fractions simples", themes: ["Fractions"] },
    { titre: "8. Effectuer des operations sur les puissances", themes: ["Puissances"] },
    { titre: "9. Passer d une ecriture d un nombre a une autre", themes: ["Nombres et ecritures"] },
    { titre: "10. Estimer un ordre de grandeur", themes: ["Ordre de grandeur"] },
    { titre: "11. Effectuer des conversions d unites", themes: ["Conversions d unites"] },
    { titre: "12. Effectuer un calcul litteral elementaire", themes: ["Calcul litteral"] },
    { titre: "13. Developper, factoriser", themes: ["Developper et factoriser"] },
    { titre: "14. Resoudre une equation", themes: ["Equations"] },
    { titre: "15. Resoudre une inequation : signe d une expression", themes: ["Inequations et signe"] },
    { titre: "16. Isoler une variable et calculer", themes: ["Isoler une variable"] },
    { titre: "17. Resoudre un probleme", themes: ["Resoudre un probleme"] },
    { titre: "18. Determiner des images et des antecedents", themes: ["Images et antecedents", "Lecture graphique"] },
    { titre: "19. Exploiter une equation de courbe", themes: ["Equation de courbe"] },
    { titre: "20. Travailler avec les fonctions affines", themes: ["Fonctions affines", "Lecture graphique droites"] },
    { titre: "21. Resoudre et etudier graphiquement", themes: ["Etude graphique"] },
    { titre: "22. Calculer et interpreter des indicateurs statistiques", themes: ["Indicateurs statistiques"] },
    { titre: "23. Representer et lire des donnees statistiques", themes: ["Lire des donnees"] },
    { titre: "24. Calculer des probabilites", themes: ["Probabilites"] },
    { titre: "25. Calculer avec des probabilites conditionnelles", themes: ["Probabilites conditionnelles"] },
    { titre: "26. Reperer dans un plan ou sur une droite", themes: ["Reperage"] },
    { titre: "27. Calculer des perimetres, des aires, des volumes", themes: ["Perimetres aires et volumes"] },
    { titre: "28. Calculer avec Pythagore, Thales et la trigonometrie", themes: ["Pythagore Thales trigonometrie"] }




  ]
};

function buildCatalog() {
  var cat = { "2nde": {}, "1ere": {} };
  for (var i = 0; i < T.length; i++) {
    var seen = {};
    for (var att = 0; att < 40; att++) {
      var r2 = makeRng(9999 + i * 7 + att * 131);
      var sample = T[i](r2);
      if (sample && !seen[sample.niveau]) {
        seen[sample.niveau] = true;
        var nv = sample.niveau, th = sample.theme;
        if (!cat[nv][th]) cat[nv][th] = [];
        cat[nv][th].push(i);
      }
    }
  }
  return cat;
}

function chaptersForLevel(niv) { return CHAPTERS[niv] || []; }

function themesForChapters(niv, chaps) {
  var res = [], seen = {}, all = CHAPTERS[niv] || [];
  for (var c = 0; c < all.length; c++) {
    var sel = false;
    for (var q = 0; q < chaps.length; q++) { if (chaps[q] === all[c].titre) { sel = true; break; } }
    if (!sel) continue;
    var ths = all[c].themes;
    for (var i = 0; i < ths.length; i++) { if (!seen[ths[i]]) { seen[ths[i]] = true; res.push(ths[i]); } }
  }
  return res;
}

function themesForLevel(cat, niv) {
  var res = [], seen = {}, all = CHAPTERS[niv] || [];
  for (var c = 0; c < all.length; c++) {
    var ths = all[c].themes;
    for (var i = 0; i < ths.length; i++) {
      var th = ths[i];
      if (!seen[th] && cat[niv][th] && cat[niv][th].length > 0) { seen[th] = true; res.push(th); }
    }
  }
  return res;
}

// Sous-types : cartographie des types de questions par template (echantillonne, mis en cache)
var SUBTYPE_CACHE = null;
function subtypeMap() {
  if (SUBTYPE_CACHE) return SUBTYPE_CACHE;
  var m = [];
  for (var i = 0; i < T.length; i++) {
    m[i] = {};
    for (var att = 0; att < 25; att++) {
      var rngS = makeRng(90000 + i * 131 + att * 37);
      var qS = T[i](rngS);
      if (qS && qS.subtype) m[i][qS.subtype] = 1;
    }
  }
  SUBTYPE_CACHE = m;
  return m;
}
// Mode reponse courte : cartographie des templates utilisables sans propositions.
// Un template openOk:false garde ses donnees ou sa reponse dans les propositions :
// il est exclu des seances en mode reponse courte.
var OPEN_OK_CACHE = null;
function openOkMap() {
  if (OPEN_OK_CACHE) return OPEN_OK_CACHE;
  var m = [];
  for (var i = 0; i < T.length; i++) {
    m[i] = true;
    for (var att = 0; att < 30; att++) {
      var s = T[i](makeRng(70000 + i * 17 + att * 7));
      if (s) { if (s.openOk === false) m[i] = false; break; }
    }
  }
  OPEN_OK_CACHE = m;
  return m;
}
// Normalisation d affichage : supprime les coefficients 1 (1x -> x, -1x -> -x, 1y -> y)
function nz(s) {
  return ("" + s).replace(/(^|[^0-9.,])1x/g, "$1x").replace(/(^|[^0-9.,])1y/g, "$1y");
}
function genOne(templateIndex, niveau, theme, seedKey, subtypes, mode) {
  if (mode === "open" && openOkMap()[templateIndex] === false) return null;
  for (var att = 0; att < 40; att++) {
    var rng = makeRng(seedKey + att * 7919);
    var q = T[templateIndex](rng);
    if (!q) continue;
    if (q.niveau !== niveau) continue;
    if (theme && q.theme !== theme) continue;
    if (subtypes && !subtypes[q.subtype]) continue;
    if (!q.options || q.options.length !== 4) continue;
    if (q.correctIndex < 0 || q.correctIndex > 3) continue;
    var seen = {}, uniq = true;
    for (var k = 0; k < 4; k++) {
      if (seen[q.options[k]]) { uniq = false; break; }
      seen[q.options[k]] = true;
    }
    if (!uniq) continue;
    for (var on = 0; on < q.options.length; on++) q.options[on] = nz(q.options[on]);
    q.statement = fmtNb(nz(q.statement));
    q.correction = fmtNb(nz(q.correction));
    for (var iz = 0; iz < q.options.length; iz++) q.options[iz] = fmtNb(nz(q.options[iz]));
    if (mode === "open") {
      if (q.stmtOpen) q.statement = fmtNb(nz(q.stmtOpen));
      q.answer = fmtNb(nz(q.ansOpen ? q.ansOpen : q.options[q.correctIndex]));
      if (q.openAlt) {
        var alts = [];
        for (var ia = 0; ia < q.openAlt.length; ia++) alts.push(fmtNb(nz(q.openAlt[ia])));
        q.answerAlt = alts;
      } else {
        q.answerAlt = null;
      }
    }
    return q;
  }
  return null;
}

// Domaines pedagogiques (7) : utilises pour equilibrer une seance en
// themes varies (calcul, proportion, algebre, fonction, stats, proba, geo).
var THEME_DOMAINS = {
  "Proportions": "proportion", "Pourcentages": "proportion",
  "Taux d evolution": "proportion", "Taux global d evolution": "proportion",
  "Evolution reciproque": "proportion",
  "Comparer deux nombres": "calcul", "Fractions": "calcul", "Puissances": "calcul",
  "Nombres et ecritures": "calcul", "Ordre de grandeur": "calcul",
  "Conversions d unites": "calcul",
  "Calcul litteral": "algebre", "Developper et factoriser": "algebre",
  "Equations": "algebre", "Inequations et signe": "algebre",
  "Isoler une variable": "algebre", "Resoudre un probleme": "algebre",
  "Images et antecedents": "fonction", "Equation de courbe": "fonction",
  "Fonctions affines": "fonction", "Lecture graphique": "fonction",
  "Lecture graphique droites": "fonction", "Etude graphique": "fonction",
  "Indicateurs statistiques": "stats", "Lire des donnees": "stats",
  "Probabilites": "proba", "Probabilites conditionnelles": "proba",
  "Reperage": "geo", "Perimetres aires et volumes": "geo",
  "Pythagore Thales trigonometrie": "geo"
};
function themeDomain(th) { return THEME_DOMAINS[th] || "autre"; }

// count : nombre de questions voulu (2 a 6 ; defaut 4 si absent ou hors plage)
function genSession(niveau, themes, seed, subtypes, mode, count) {
  var nQ = count || 4; if (nQ < 2) nQ = 2; if (nQ > 6) nQ = 6; var okm = mode === "open" ? openOkMap() : null;
  var cat = buildCatalog();
  var chosen = themes.length ? themes : themesForLevel(cat, niveau);
  if (chosen.length === 0) return [];
  var questions = [];
  var used = {};
  var seenStmt = {};
  var domUsed = {};
  var qi = 0;
  // rotation dependant de la graine : les jours successifs explorent des chapitres differents
  var off = (seed * 7) % chosen.length;
  while (questions.length < nQ && qi < 300) {
    qi++;
    var th = chosen[(off + qi - 1) % chosen.length];
    // Equilibrage des domaines : tant qu un domaine inutilise reste disponible
    // dans la selection, on avance (de maniere deterministe) plutot que de
    // empiler deux questions du meme domaine.
    if (domUsed[themeDomain(th)]) {
      for (var probe = 1; probe < chosen.length; probe++) {
        var thAlt = chosen[(off + qi - 1 + probe) % chosen.length];
        if (!domUsed[themeDomain(thAlt)]) { th = thAlt; qi += probe; break; }
      }
    }
    var cands = [];
    var arr = cat[niveau][th] || [];
    if (subtypes) {
      var sm = subtypeMap();
      var arrF = [];
      for (var j0 = 0; j0 < arr.length; j0++) {
        var okS = false;
        var subsJ = sm[arr[j0]];
        if (subsJ) { for (var st in subsJ) { if (subsJ.hasOwnProperty(st) && subtypes[st]) { okS = true; break; } } }
        if (okS) arrF.push(arr[j0]);
      }
      arr = arrF;
    }
    if (okm) {
      var arrO = [];
      for (var j1 = 0; j1 < arr.length; j1++) { if (okm[arr[j1]]) arrO.push(arr[j1]); }
      arr = arrO;
    }
    for (var j = 0; j < arr.length; j++) {
      if (!used[arr[j]]) cands.push({ idx: arr[j], th: th });
    }
    if (cands.length === 0) {
      for (var j2 = 0; j2 < arr.length; j2++) cands.push({ idx: arr[j2], th: th });
    }
    if (cands.length === 0) continue;
    var rSel = makeRng(seed + qi * 131);
    var obj = cands[Math.floor(rSel() * cands.length)];
    var q = genOne(obj.idx, niveau, th, seed * 31 + qi * 1013, subtypes, mode);
    if (q && !seenStmt[q.statement]) { questions.push(q); used[obj.idx] = true; seenStmt[q.statement] = true; domUsed[themeDomain(th)] = true; }
  }
  var extra = 0;
  while (questions.length < nQ && extra < 300) {
    extra++;
    var th2 = chosen[(off + extra) % chosen.length];
    var arr2 = cat[niveau][th2] || [];
    if (subtypes) {
      var sm = subtypeMap();
      var arrF2 = [];
      for (var j0b = 0; j0b < arr2.length; j0b++) {
        var okS2 = false;
        var subsJ2 = sm[arr2[j0b]];
        if (subsJ2) { for (var st2 in subsJ2) { if (subsJ2.hasOwnProperty(st2) && subtypes[st2]) { okS2 = true; break; } } }
        if (okS2) arrF2.push(arr2[j0b]);
      }
      arr2 = arrF2;
    }
    if (okm) {
      var arrO2 = [];
      for (var j2b = 0; j2b < arr2.length; j2b++) { if (okm[arr2[j2b]]) arrO2.push(arr2[j2b]); }
      arr2 = arrO2;
    }
    if (!arr2.length) continue;
    var rSel2 = makeRng(seed + extra * 911);
    var idx2 = arr2[Math.floor(rSel2() * arr2.length)];
    var q2 = genOne(idx2, niveau, th2, seed * 17 + extra * 503, subtypes, mode);
    if (q2 && !seenStmt[q2.statement]) { questions.push(q2); seenStmt[q2.statement] = true; }
  }
  return questions;
}

// ============================================================
// TESTS (lances par cscript)
// ============================================================
