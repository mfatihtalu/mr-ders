/* MR Ders Kiti — sol "İçindekiler" kenar çubuğunu göster/gizle (≥992px; dar ekranda Quarto'nun kendi düğmesi var).
   Site açıldığında çubuk gizlidir (kullanıcı isteği). Düğmeyle açılırsa o oturum boyunca (sekme kapanana dek) sayfalar
   arasında açık kalır: tercih sessionStorage'da tutulur. Sınıf <html>'e <head> içinde eklenir ki sayfa açılırken çubuk
   bir an görünüp kaybolmasın. */
(function () {
  var KEY = "mrkit.sidebarHidden", CLS = "mr-sidebar-hidden", root = document.documentElement;
  var shown = false;
  try { shown = sessionStorage.getItem(KEY) === "0"; } catch (e) {}
  if (!shown) root.classList.add(CLS);

  function sync(btn) {
    var hidden = root.classList.contains(CLS);
    btn.setAttribute("aria-expanded", String(!hidden));
    btn.title = hidden ? "İçindekileri göster" : "İçindekileri gizle";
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
      try { sessionStorage.setItem(KEY, hidden ? "1" : "0"); } catch (e) {}
      sync(btn);
      window.dispatchEvent(new Event("resize"));   // Plotly/canvas simülasyonları yeni genişliğe uysun
    });
    bar.insertBefore(btn, bar.firstChild);
    sync(btn);
  });
})();
