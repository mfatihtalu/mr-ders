/* MR Ders Kiti — üst menüde hangi bağlantının aktif olduğunu düzeltir.
   Sitede tek bir kenar çubuğu var ve ilk öğesi harita.qmd; Quarto bu yüzden her sayfayı o çubuğa bağlı sayıp derleme sırasında
   "Öğrenme Haritası"nı her sayfada aktif işaretler. Burada aktif bağlantı açılan sayfanın adresinden yeniden seçilir:
   menüdeki bir sayfaysa kendi bağlantısı (giriş sayfası index = Mana), modül sayfasıysa (öğrenme haritasının parçası) "Öğrenme Haritası". */
(function () {
  function norm(u) {
    return new URL(u, location.href).pathname.replace(/index\.html$/, "");
  }
  document.addEventListener("DOMContentLoaded", function () {
    var links = Array.prototype.slice.call(document.querySelectorAll("#quarto-header .navbar-nav .nav-link[href]"));
    if (!links.length) return;
    var here = norm(location.href), pick = null, map = null;
    links.forEach(function (a) {
      var p = norm(a.getAttribute("href"));   // Quarto bağlantıyı "../index.html" ya da "http://…/" olarak yazabilir
      if (p === here) pick = a;
      if (/\/harita\.html$/.test(p)) map = a; // Öğrenme Haritası (harita.qmd)
    });
    if (!pick && /\/modules\//.test(location.pathname)) pick = map;
    links.forEach(function (a) {
      var on = a === pick;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  });
})();
