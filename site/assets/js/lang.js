/* MR Ders Kiti — dil seçimi (Türkçe / English), üst çubuğun sağında (arama düğmesinin eski yeri).
   Seçim <html data-lang="tr|en"> özniteliğine yazılır ve tarayıcıda hatırlanır; varsayılan Türkçe. Öznitelik <head> içinde
   konur ki sayfa açılırken yanlış dil bir an görünmesin. Değişince window'a "mr-lang" olayı gider.
   Yalnız Manâ sayfası (index.qmd) İngilizceye çevrilidir: çerçeveleri mana.css, görsel yazılarını manaL seçer;
   diğer sayfalar Türkçe kalır. */
(function () {
  var KEY = "mrkit.lang", root = document.documentElement;
  function stored() { try { return localStorage.getItem(KEY) === "en" ? "en" : "tr"; } catch (e) { return "tr"; } }
  root.setAttribute("data-lang", stored());

  function set(l) {
    root.setAttribute("data-lang", l);
    try { localStorage.setItem(KEY, l); } catch (e) {}
    var ev;
    try { ev = new CustomEvent("mr-lang", { detail: l }); }
    catch (e) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("mr-lang", false, false, l); }
    window.dispatchEvent(ev);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var bar = document.querySelector("#quarto-header .navbar-container");
    if (!bar) return;
    var sel = document.createElement("select");
    sel.className = "form-select form-select-sm mr-lang";
    sel.setAttribute("aria-label", "Dil / Language");
    sel.innerHTML = '<option value="tr" lang="tr">Türkçe</option><option value="en" lang="en">English</option>';
    sel.value = root.getAttribute("data-lang") === "en" ? "en" : "tr";
    sel.addEventListener("change", function () { set(sel.value); });
    bar.appendChild(sel);
  });
})();
