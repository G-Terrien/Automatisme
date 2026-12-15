// Assemblage HTML avec ADODB.Stream (gere l'UTF-8 correctement)
function readUtf8(path) {
  var s = new ActiveXObject("ADODB.Stream");
  s.Type = 2;
  s.Charset = "utf-8";
  s.Open();
  s.LoadFromFile(path);
  var txt = s.ReadText();
  s.Close();
  return txt;
}
function writeUtf8(path, content) {
  var s = new ActiveXObject("ADODB.Stream");
  s.Type = 2;
  s.Charset = "utf-8";
  s.Open();
  s.WriteText(content);
  s.SaveToFile(path, 2);
  s.Close();
}

var tpl = readUtf8("_ui_template.html");
var eng = readUtf8("_engine_only.js");
var out = tpl.split("%%ENGINE%%").join(eng);
writeUtf8("automatismes.html", out);
WScript.Echo("HTML assemble: " + out.length + " chars");
WScript.Echo("  template: " + tpl.length + " | moteur: " + eng.length);
WScript.Echo("  placeholder present avant: " + (tpl.indexOf("%%ENGINE%%") >= 0));
WScript.Echo("  placeholder present apres: " + (out.indexOf("%%ENGINE%%") >= 0));
