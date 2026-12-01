/* Kılavuz davranışları: mobil menü ve bölüm takibi. İçerik değişikliği için index.html yeterlidir. */
(function () {
  var body = document.body;
  var btn = document.getElementById("menuBtn");
  var links = Array.prototype.slice.call(document.querySelectorAll(".side a[href^='#']"));
  if (btn) btn.addEventListener("click", function () { body.classList.toggle("nav-open"); });
  links.forEach(function (a) { a.addEventListener("click", function () { body.classList.remove("nav-open"); }); });

  var map = {};
  links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
  var sections = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!("IntersectionObserver" in window) || !sections.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) { a.classList.remove("on"); });
      var a = map[e.target.id];
      if (a) a.classList.add("on");
    });
  }, { rootMargin: "-80px 0px -70% 0px", threshold: 0 });
  sections.forEach(function (s) { io.observe(s); });
})();
