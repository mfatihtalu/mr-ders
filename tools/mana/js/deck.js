// Dil: <html data-lang="en"> ise İngilizce, yoksa Türkçe (site geneli dil seçimi: site/assets/js/lang.js).
// Görsel betikleri yazıları her karede manaL('Türkçe', 'English') ya da manaL([Türkçe, English]) ile seçer.
window.manaLang = function () { return document.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'tr'; };
window.manaL = function (tr, en) {
  if (Array.isArray(tr)) { en = tr[1]; tr = tr[0]; }
  return window.manaLang() === 'en' ? en : tr;
};
(function () {
  var deck = document.getElementById('mana-deck'); if (!deck) return;
  deck.classList.add('mana-js');
  var slides = Array.prototype.slice.call(deck.querySelectorAll('.mana-slide'));
  var cnt = deck.querySelector('.mana-count');
  var prev = deck.querySelector('.mana-prev'), next = deck.querySelector('.mana-next');
  var cur = -1;
  function idx(h) { for (var i = 0; i < slides.length; i++) if ('#' + slides[i].id === h) return i; return -1; }
  function go(i, keepHash) {
    i = Math.max(0, Math.min(slides.length - 1, i)); if (i === cur) return; cur = i;
    slides.forEach(function (s, j) { s.classList.toggle('on', j === i); });
    cnt.textContent = (i + 1) + ' / ' + slides.length;
    if (!keepHash) history.replaceState(null, '', '#' + slides[i].id);
  }
  // ileri/geri döngülü: ilk sayfada "Önceki" son sayfaya, son sayfada "Sonraki" ilk sayfaya gider
  function step(d) { var n = slides.length; go(((cur + d) % n + n) % n); }
  prev.addEventListener('click', function () { step(-1); });
  next.addEventListener('click', function () { step(1); });
  function follow(g) {
    if (g.dataset.go) { var k = idx('#' + g.dataset.go); if (k >= 0) go(k); }
    else if (g.dataset.href) location.href = g.dataset.href;
  }
  function band(b) {                       // alttaki İsimler şeridi: tıklayınca açılır, yine tıklayınca kapanır
    var open = !b.classList.contains('open');
    b.classList.toggle('open', open); b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  deck.addEventListener('click', function (e) {
    var b = e.target.closest('.mana-band'); if (b) { band(b); return; }
    var g = e.target.closest('.mana-link'); if (g) follow(g);
  });
  deck.addEventListener('keydown', function (e) {
    if (!e.target.closest || (e.key !== 'Enter' && e.key !== ' ')) return;
    var b = e.target.closest('.mana-band'), g = e.target.closest('.mana-link');
    if (b || g) { e.preventDefault(); e.stopPropagation(); if (b) band(b); else follow(g); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) return;
    var k = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (k) { step(k); e.preventDefault(); }
    else if (e.key === 'Home') { go(0); e.preventDefault(); }
    else if (e.key === 'End') { go(slides.length - 1); e.preventDefault(); }
  });
  window.addEventListener('hashchange', function () { var k = idx(location.hash); if (k >= 0) go(k, true); });
  var x0 = null;
  deck.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  deck.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  });
  // dil: düğme yazıları ve destenin lang özniteliği (çerçeveler .mana-tr / .mana-en ile CSS'te seçilir)
  function lang() {
    var en = window.manaLang() === 'en';
    deck.setAttribute('lang', en ? 'en' : 'tr');
    prev.textContent = en ? '← Previous' : '← Önceki'; prev.setAttribute('aria-label', en ? 'Previous page' : 'Önceki sayfa');
    next.textContent = en ? 'Next →' : 'Sonraki →'; next.setAttribute('aria-label', en ? 'Next page' : 'Sonraki sayfa');
  }
  window.addEventListener('mr-lang', lang);
  lang();
  var k0 = idx(location.hash); go(k0 < 0 ? 0 : k0, k0 < 0);
})();
