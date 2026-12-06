/* MR Ders Kiti — sol "Öğrenme Haritası" kenar çubuğunu göster/gizle (≥992px; dar ekranda Quarto'nun kendi düğmesi var).
   Tercih tarayıcıda hatırlanır; sınıf <html>'e <head> içinde eklenir ki sayfa açılırken çubuk bir an görünüp kaybolmasın. */
(function () {
  var KEY = "mrkit.sidebarHidden", CLS = "mr-sidebar-hidden", root = document.documentElement;
  try { if (localStorage.getItem(KEY) === "1") root.classList.add(CLS); } catch (e) {}

  function sync(btn) {
    var hidden = root.classList.contains(CLS);
    btn.setAttribute("aria-expanded", String(!hidden));
    btn.title = hidden ? "Öğrenme Haritasını göster" : "Öğrenme Haritasını gizle";
    btn.setAttribute("aria-label", btn.title);
    btn.querySelector("i").className = "bi " + (hidden ? "bi-layout-sidebar" : "bi-layout-sidebar-inset");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var bar = document.querySelector("#quarto-header .navbar-container");
    if (!bar || !document.getElementById("quarto-sidebar")) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "mr-sidebar-toggle"; btn.setAttribute("aria-controls", "quarto-sidebar");
    btn.innerHTML = '<i class="bi" aria-hidden="true"></i>';
    btn.addEventListener("click", function () {
      var hidden = root.classList.toggle(CLS);
      try { localStorage.setItem(KEY, hidden ? "1" : "0"); } catch (e) {}
      sync(btn);
      window.dispatchEvent(new Event("resize"));   // Plotly/canvas simülasyonları yeni genişliğe uysun
    });
    bar.insertBefore(btn, bar.firstChild);
    sync(btn);
  });
})();
