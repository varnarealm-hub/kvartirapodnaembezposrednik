// Готовите страници не знаят как се казва последният билд. Намираме го в началната страница и пускаме приложението.
(function () {
  var add = function (from, tag) { var el = document.createElement(tag); for (var i = 0; i < from.attributes.length; i++) el.setAttribute(from.attributes[i].name, from.attributes[i].value); document.head.appendChild(el); return el }
  fetch('/', { credentials: 'same-origin' }).then(function (r) { return r.text() }).then(function (t) {
    var d = new DOMParser().parseFromString(t, 'text/html')
    // стилът на билда застава до готовия; старият си тръгва, щом новият е тук
    var css = d.querySelector('link[rel="stylesheet"][href*="/assets/"]')
    if (css) add(css, 'link').onload = function () { var s = document.getElementById('stil'); if (s) s.remove() }
    d.querySelectorAll('link[rel="modulepreload"], script[type="module"][src]').forEach(function (x) { add(x, x.tagName.toLowerCase()) })
  }).catch(function () { /* страницата се чете и без приложението */ })
})()
