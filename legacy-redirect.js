// Alte Links (Rechnung, Tisch-QR, Magic-Link) laufen weiter über die bisherige Seite.
(function () {
  var q = new URLSearchParams(location.search);
  if (q.get("receipt")) location.replace("/#/beleg/" + encodeURIComponent(q.get("receipt")));
  else if (q.get("table") && q.get("r")) location.replace("/#/tisch/" + encodeURIComponent(q.get("r")) + "/" + encodeURIComponent(q.get("table")));
  else if (q.get("table")) location.replace("/legacy.html" + location.search + location.hash);
})();

