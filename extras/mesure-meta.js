/* Mesure publicitaire Meta (pixel) — La Référence Courtage, 02/12/2026.

   Posé sur toutes les pages par generer-site.py (copié depuis extras/ à la
   racine du site), mais il n'agit QUE sur les pages d'arrivée des publicités
   listées dans PAGES. Ailleurs il ne fait rien : ni bandeau, ni pixel.

   Le simulateur immobilier (/simulateur/) a son propre pixel et son propre
   bandeau (CONFIG.META_PIXEL, posé par faire-simulateur.py). Les deux partagent
   la même mémoire du choix (`galaxie_pub` dans localStorage) : un visiteur qui
   a répondu sur une page n'est pas redemandé sur l'autre.

   Le pixel n'est chargé que si le visiteur l'accepte. Refuser ne casse rien :
   la demande part de toute façon, seule la mesure publicitaire est perdue.

   Les pages appellent `window.lrcMeta(nom, params)` au moment d'une demande
   envoyée ; sans consentement, l'appel ne fait rien. */
(function () {
  var PIXEL = '1158730677091342';   // identifiant du jeu de données Meta de La Référence Courtage
  var PAGES = ['/prendre-rendez-vous/', '/simulateur-regroupement/'];

  var chemin = location.pathname.replace(/index\.html$/, '');
  if (chemin.slice(-1) !== '/') chemin += '/';
  var actif = !!PIXEL && PAGES.some(function (p) { return chemin.indexOf(p) === 0; })
              && !/[?&]w3f=off\b/.test(location.search);

  var pret = false;
  function memo(k, v) {
    try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); }
    catch (e) { return null; }
  }
  function charger() {
    if (pret || !actif) return;
    pret = true;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
      (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL);
    fbq('track', 'PageView');
  }

  /* Un identifiant par événement : si un jour le serveur envoie le même
     événement par l'API Conversions, Meta ne le comptera pas deux fois. */
  window.lrcMeta = function (nom, params) {
    if (!pret || !window.fbq) return;
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '-' + nom;
    var standard = ['Lead', 'Schedule', 'SubmitApplication', 'Contact'].indexOf(nom) >= 0;
    fbq(standard ? 'track' : 'trackCustom', nom, params || {}, { eventID: id });
  };

  if (!actif) return;
  var choix = memo('galaxie_pub');
  if (choix === 'oui') { charger(); return; }
  if (choix === 'non') return;

  function bandeau() {
    var st = document.createElement('style');
    st.textContent =
      '.lrc-cnb{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#fff;border-top:1px solid #E3E9EE;' +
      'box-shadow:0 -4px 24px rgba(21,56,78,.12);padding:14px 20px calc(14px + env(safe-area-inset-bottom,0px));' +
      'display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap;font-family:inherit}' +
      '.lrc-cnb p{margin:0;font-size:13px;color:#4A6575;line-height:1.45;max-width:620px}' +
      '.lrc-cnb b{color:#15384E}' +
      '.lrc-cnb span{display:flex;gap:9px;flex:0 0 auto}' +
      '.lrc-cnb button{padding:10px 17px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;' +
      'border:1.5px solid #D5DEE5;background:#fff;color:#15384E;font-family:inherit}' +
      '.lrc-cnb button.oui{background:#1D5B78;border-color:#1D5B78;color:#fff}';
    document.head.appendChild(st);
    var b = document.createElement('div');
    b.className = 'lrc-cnb';
    b.setAttribute('role', 'region');
    b.setAttribute('aria-label', 'Mesure publicitaire');
    b.innerHTML = '<p>Nous mesurons l’efficacité de nos publicités. ' +
      '<b>Le site fonctionne à l’identique si vous refusez</b>, et votre demande ' +
      'nous parvient dans tous les cas.</p>' +
      '<span><button type="button" data-r="non">Refuser</button>' +
      '<button type="button" class="oui" data-r="oui">Accepter</button></span>';
    document.body.appendChild(b);
    /* le bandeau ne doit pas cacher le bas de la page (bouton d'envoi) */
    var marge = function () { document.body.style.paddingBottom = b.offsetHeight + 'px'; };
    marge(); addEventListener('resize', marge);
    b.addEventListener('click', function (e) {
      var r = e.target && e.target.getAttribute && e.target.getAttribute('data-r');
      if (!r) return;
      memo('galaxie_pub', r);
      b.remove(); document.body.style.paddingBottom = '';
      removeEventListener('resize', marge);
      if (r === 'oui') charger();
    });
  }
  if (document.body) bandeau();
  else document.addEventListener('DOMContentLoaded', bandeau);
})();
