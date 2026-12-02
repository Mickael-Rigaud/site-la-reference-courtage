
/* Mesure d'audience sans cookie (12/10/2026).
   Envoie au CRM du groupe la page, la provenance et le type d'écran, et rien
   d'autre : aucun cookie, rien d'enregistré sur l'appareil, aucun identifiant.
   Une « visite » est une arrivée depuis l'extérieur du site. Posé en tête du
   script pour qu'une erreur plus bas ne l'empêche jamais de partir. */
(function () {
  try {
    var hote = location.hostname.replace(/^www\./, "");
    if (hote !== "lareferencecourtage.fr" || navigator.webdriver || !navigator.sendBeacon) return;
    var ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) { ref = ""; }
    var interne = ref === hote;
    var utm = "";
    try { utm = new URLSearchParams(location.search).get("utm_source") || ""; } catch (e) { utm = ""; }
    var l = window.innerWidth || 1200;
    navigator.sendBeacon("https://qnidmkufauzguultdmky.supabase.co/functions/v1/site-visite",
      new Blob([JSON.stringify({
        s: hote, p: location.pathname, r: interne ? "" : ref, u: utm, e: !interne,
        a: l < 768 ? "mobile" : (l < 1100 ? "tablette" : "ordinateur")
      })], { type: "text/plain" }));
  } catch (e) { /* une mesure perdue ne doit jamais gêner la page */ }
})();

  // Chaque rubrique est une page à part entière : plus rien à afficher ou
  // masquer au clic. Restent les anciennes adresses en ancre, qui ont circulé
  // pendant que le site n'était qu'une page — on les renvoie au bon endroit.
  const ANCIENNES = {
    accueil: '/', apropos: '/nous-rejoindre/', recrutement: '/nous-rejoindre/',
    partenariat: '/partenariat/', rdv: '/prendre-rendez-vous/',
    simulateur: '/simulateur/', mentions: '/mentions-legales/',
    'pret-immobilier': '/pret-immobilier/', assurance: '/assurance-emprunteur/',
    regroupement: '/regroupement-de-credits/', 'pret-pro': '/financement-professionnel/',
  };
  const ancre = (location.hash || '').slice(1);
  if (ancre && ANCIENNES[ancre] && location.pathname === '/') {
    location.replace(ANCIENNES[ancre]);
  }

  document.querySelector('.burger').addEventListener('click', function() {
    /* ⚠ ON REMESURE L'ENTÊTE ICI, ET PAS SEULEMENT AU CHARGEMENT. Relevé sur
       le site en ligne le 01/12/2026 : l'entête faisait 87,3 px et `--nav-h`
       en annonçait 77. Le panneau part de `top: 100%` de la barre mais sa
       hauteur vaut `100dvh - var(--nav-h)` : il dépassait de 9 px sous le bas
       de l'écran et le dernier bouton s'en allait hors champ.
       C'est au moment d'ouvrir que la valeur compte, pas avant. */
    setNavHeight();
    const open = document.getElementById('nav-links').classList.toggle('open');
    /* La page se fige derrière le panneau, et la barre reprend sa hauteur
       pleine pour que le panneau commence juste dessous. */
    document.documentElement.classList.toggle('nav-ouvert', open);
    if (open) document.documentElement.classList.remove('nav-compact');
    else syncNav();
    this.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // Le site n'a qu'une seule tenue : celle du plein soleil.
  // On neutralise le thème sombre que l'hôte ou l'OS pourrait imposer
  // aux champs de formulaire et aux barres de défilement.
  const root = document.documentElement;
  const forceLight = () => {
    if (root.style.colorScheme !== 'light') root.style.colorScheme = 'light';
  };
  forceLight();
  new MutationObserver(forceLight).observe(root, { attributes: true, attributeFilter: ['style', 'data-theme'] });

  // ---------- Le menu s'efface au-dessus du hero ----------
  const navEl = document.querySelector('.nav');
  /* ⚠ ON MESURE LA HAUTEUR AU REPOS, pas celle du moment. `--nav-h` sert au
     décalage négatif du hero et au point de départ du panneau du menu : mesurée
     pendant que la barre est resserrée (ce qui arrive dès qu'on redimensionne
     en ayant défilé), elle vaudrait 20 px de moins et le hero remonterait
     d'autant. */
  const setNavHeight = () => {
    const resserre = root.classList.contains('nav-compact');
    /* ⚠ COUPER LA TRANSITION AVANT DE LIRE. Retirer `nav-compact` lance une
       transition du rembourrage de 9 vers 16 px (`.nav-inner`), et la lecture
       synchrone qui suit rend la valeur de DÉPART — donc la hauteur compacte.
       Mesuré le 01/12/2026 : `--nav-h` valait 73 px pour une barre de 87, et
       le panneau du menu, calé dessus, commençait 14 px trop haut et glissait
       derrière la barre. */
    const inner = navEl.querySelector('.nav-inner');
    const gardee = inner ? inner.style.transition : '';
    if (inner) inner.style.transition = 'none';
    if (resserre) root.classList.remove('nav-compact');
    if (inner) void inner.offsetHeight;
    document.documentElement.style.setProperty('--nav-h', navEl.offsetHeight + 'px');
    if (resserre) root.classList.add('nav-compact');
    if (inner) { void inner.offsetHeight; inner.style.transition = gardee; }
  };
  const syncNav = () => {
    const surAccueil = !!document.getElementById('page-accueil');
    const enHaut = window.scrollY < 40;
    document.documentElement.classList.toggle('nav-over', surAccueil && enHaut);
    /* ⚠ MÊME SEUIL QUE `nav-over`, pour qu'il n'existe aucune fenêtre où la
       barre serait à la fois transparente et resserrée.
       ⚠ ET JAMAIS QUAND LE MENU EST OUVERT : le panneau part de `--nav-h`,
       la hauteur au repos ; une barre resserrée le ferait commencer 20 px
       trop bas et laisserait une bande de page visible au-dessus. */
    const menuOuvert = document.getElementById('nav-links').classList.contains('open');
    document.documentElement.classList.toggle('nav-compact', !enHaut && !menuOuvert);
  };
  setNavHeight();
  syncNav();
  window.addEventListener('resize', () => { setNavHeight(); syncNav(); });
  window.addEventListener('scroll', syncNav, { passive: true });
  /* ⚠ CHANGER DE PAGE REND LA PAGE AU DÉFILEMENT. Le verrou est posé à
     l'ouverture du panneau ; sans cette ligne, naviguer depuis le panneau le
     laisserait en place et la page resterait figée. Elle est ici et pas dans
     la fonction de routage, parce que `generer-site.py` remplace ce bloc-là
     en entier : elle n'y serait jamais partie en production. */
  document.addEventListener('claude:page', () => {
    document.documentElement.classList.remove('nav-ouvert');
    syncNav();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setNavHeight);

  // ---------- Le fil de la frise se dessine ----------
  const frise = document.querySelector('.process');
  if (frise) {
    if ('IntersectionObserver' in window) {
      const fo = new IntersectionObserver((es, obs) => {
        es.forEach(e => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-drawn');
          obs.unobserve(e.target);
        });
      }, { threshold: 0.25 });
      fo.observe(frise);
      setTimeout(() => frise.classList.add('is-drawn'), 2500);
    } else {
      frise.classList.add('is-drawn');
    }
  }

  // ---------- Les encadrés « Aujourd'hui / Après » (piste E, 26/11/2026) ----------
  // ⚠ LE MONTANT RESTE ÉCRIT D'UN SEUL TENANT DANS LE HTML (« 795&nbsp;€ ») :
  // `verifier_bareme.py` le cherche tel quel. Le compteur le réécrit pendant
  // l'animation et remet exactement le texte d'origine à la fin.
  (() => {
    const cas = document.querySelectorAll('.regroup-cas, .rgp-cas');
    if (!cas.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fmt = new Intl.NumberFormat('fr-FR');
    const compter = (el) => {
      const origine = el.innerHTML;
      const fin = parseInt(el.textContent.replace(/\D/g, ''), 10);
      const de = +el.dataset.de;
      if (!(fin > 0) || !(de > 0)) return;
      const t0 = performance.now() + 1200, duree = 1300;
      el.textContent = fmt.format(de) + '\u00A0€';
      const pas = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / duree));
        const e = 1 - Math.pow(1 - p, 3);
        if (p < 1) {
          el.textContent = fmt.format(Math.round(de + (fin - de) * e)) + '\u00A0€';
          requestAnimationFrame(pas);
        } else {
          el.innerHTML = origine;
        }
      };
      requestAnimationFrame(pas);
      // ⚠ FILET : si l'onglet passe en arrière-plan, requestAnimationFrame
      // s'arrête et le compte resterait figé sur un montant intermédiaire —
      // une mensualité fausse. La minuterie repose le texte d'origine.
      setTimeout(() => { el.innerHTML = origine; }, 1200 + duree + 400);
    };
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('joue');
        entry.target.querySelectorAll('.rcas-montant[data-de]').forEach(compter);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.4 });
    cas.forEach((el) => io.observe(el));
  })();

  // ---------- Le cas chiffré de l'assurance : les montants se comptent ----------
  // ⚠ 21 DESCEND DEPUIS 38, IL NE MONTE PAS DEPUIS ZÉRO : c'est la
  //   substitution elle-même qui se joue à l'écran. Un compte depuis zéro
  //   n'aurait rien montré d'autre qu'un chiffre qui défile.
  // ⚠ ET LA LARGEUR NE BOUGE PAS : les deux valeurs ont deux chiffres, et le
  //   montant d'après part de 38 — donc rien ne se déplace à côté.
  const animerAssurance = (cas) => {
    const champs = [...cas.querySelectorAll('b[data-vers]')];
    if (!champs.length) return;
    const pastille = cas.querySelector('.as-gain');
    let fini = 0;
    champs.forEach((champ, rang) => {
      const nb = champ.querySelector('.as-nb');
      const vers = parseInt(champ.dataset.vers, 10);
      const depuis = champ.dataset.depuis ? parseInt(champ.dataset.depuis, 10) : 0;
      const arrivee = nb.textContent;        // « 21 € », espace insécable comprise
      const duree = 650, attente = rang * 480;
      const ecrire = (v) => { nb.textContent = v + '\u00A0\u20AC'; };
      ecrire(depuis);
      setTimeout(() => requestAnimationFrame((t0) => {
        const pas = (t) => {
          const k = Math.min(1, (t - t0) / duree);
          if (k < 1) {
            ecrire(Math.round(depuis + (vers - depuis) * (1 - Math.pow(1 - k, 3))));
            requestAnimationFrame(pas);
          } else {
            nb.textContent = arrivee;
            if (++fini === champs.length && pastille) pastille.classList.add('is-pop');
          }
        };
        requestAnimationFrame(pas);
      }), attente);
      // ⚠ LE FILET. Les minuteries tournent quand `requestAnimationFrame` ne
      //   tourne pas. Sans lui, un rendu suspendu laisse un montant
      //   intermédiaire affiché — vu le 26/11 sur la page regroupement, où
      //   « 459 € » est resté à la place de 723. Sur un montant d'assurance,
      //   ce serait un chiffre faux.
      setTimeout(() => {
        if (nb.textContent === arrivee) return;
        nb.textContent = arrivee;
        if (pastille) pastille.classList.add('is-pop');
      }, attente + duree + 400);
    });
  };

  // ---------- Le chemin de la frise se dessine ----------
  const tracerChemin = (svg) => {
    const trace = svg.querySelector('path');
    if (!trace || !trace.getTotalLength) return;
    const L = trace.getTotalLength();
    trace.style.strokeDasharray = L;
    trace.style.strokeDashoffset = L;
    trace.classList.add('is-drawn');
    requestAnimationFrame(() => requestAnimationFrame(() => { trace.style.strokeDashoffset = '0'; }));
  };


  // ---------- Page Financement professionnel : la frise se parcourt ----------
  // Mickael, 30/11 : « la page vit en permanence » et « de l'interaction ».
  // Le repère avance seul d'étape en étape ; un clic prend la main et arrête
  // la boucle sur l'étape choisie.
  //
  // ⚠ POSER UNE CLASSE, PAS UNE ANIMATION CSS. Une `@keyframes` sur `.fp-num`
  //   battrait le `transform` du survol — le défaut réparé ce matin sur la
  //   page Assurance. Une classe reste dans la cascade normale.
  //
  // ⚠ ET RIEN N'EST CACHÉ EN ATTENDANT SON TOUR : si ce bloc ne s'exécute pas,
  //   la frise reste lisible et complète, simplement sans repère mobile.
  (() => {
    const frise = document.querySelector('.fp-frise');
    if (!frise) return;
    const etapes = [...frise.children];
    if (!etapes.length) return;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0, minuteur = null, fige = false;

    const poser = (n) => {
      i = (n + etapes.length) % etapes.length;
      etapes.forEach((li, k) => li.classList.toggle('is-actif', k === i));
    };
    const avancer = () => poser(i + 1);
    const demarrer = () => {
      if (fige || reduit || minuteur) return;
      minuteur = setInterval(avancer, 2200);
    };
    const arreter = () => { clearInterval(minuteur); minuteur = null; };

    // le visiteur prend la main : la boucle ne repart pas
    const choisir = (k) => { fige = true; arreter(); frise.classList.add('est-fige'); poser(k); };
    etapes.forEach((li, k) => {
      li.addEventListener('click', () => choisir(k));
      const b = li.querySelector('button.fp-num');
      if (b) b.addEventListener('focus', () => choisir(k));
    });

    // la boucle s'interrompt sous la souris, pour laisser lire
    frise.addEventListener('mouseenter', arreter);
    frise.addEventListener('mouseleave', demarrer);

    if (reduit || !('IntersectionObserver' in window)) return;
    // elle ne tourne que quand la frise est à l'écran : inutile d'animer
    // une section que personne ne regarde
    new IntersectionObserver((entrees) => {
      entrees.forEach(e => { if (e.isIntersecting) { poser(0); demarrer(); } else arreter(); });
    }, { threshold: 0.3 }).observe(frise);
  })();

  // ---------- Page Prêt immobilier et page Conseils (27/11/2026) ----------
  (() => {
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

    // l'ouverture : les quatre offres arrivent dans le désordre, puis se trient
    const scene = document.querySelector('.pi-hc-scene');
    if (scene && !reduit && 'IntersectionObserver' in window) {
      // repartir du désordre SANS animer ce retour en arrière
      const cartes = scene.querySelectorAll('.pi-hc-carte, .pi-hc-carte em');
      cartes.forEach((c) => { c.style.transition = 'none'; });
      scene.classList.remove('trie');
      void scene.offsetWidth;
      cartes.forEach((c) => { c.style.transition = ''; });
      const vu = new IntersectionObserver((es, obs) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        setTimeout(() => scene.classList.add('trie'), 700);
        obs.disconnect();
      }), { threshold: 0.3 });
      vu.observe(scene);
      // filet : trié quoi qu'il arrive au bout de trois secondes
      setTimeout(() => scene.classList.add('trie'), 3000);
    }

    // le simulateur de l'ouverture : même formule que celui de l'accueil
    const piM = document.getElementById('pi-montant');
    if (piM) {
      const $ = (id) => document.getElementById(id);
      const calc = () => {
        const P = +$('pi-montant').value, n = +$('pi-duree').value * 12, r = +$('pi-taux').value / 1200;
        const m = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
        $('pi-montant-v').textContent = fmt.format(P) + ' €';
        $('pi-duree-v').textContent = $('pi-duree').value + ' ans';
        $('pi-taux-v').textContent = (+$('pi-taux').value).toFixed(2).replace('.', ',') + ' %';
        $('pi-mens').textContent = fmt.format(Math.round(m));
      };
      ['pi-montant', 'pi-duree', 'pi-taux'].forEach((k) => $(k).addEventListener('input', calc));
      calc();
    }

    // les logos : écrits une fois dans le HTML, dupliqués ici pour défiler
    const rangs = document.querySelector('.pi-rangs');
    if (rangs && !reduit) {
      const rang = rangs.querySelector('.pi-rang');
      const originaux = [...rang.children];
      const copie = (li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); return c; };
      originaux.forEach((li) => rang.appendChild(copie(li)));
      const second = document.createElement('ul');
      second.className = 'pi-rang inverse';
      second.setAttribute('aria-hidden', 'true');
      const melange = originaux.slice(6).concat(originaux.slice(0, 6));
      melange.concat(melange).forEach((li) => second.appendChild(copie(li)));
      rangs.appendChild(second);
      rangs.classList.add('defile');
    }

    // ⚠ LE COMPTEUR REPOSE SA VALEUR PAR MINUTERIE : si l'onglet passe en
    // arrière-plan, requestAnimationFrame s'arrête et « 100+ » resterait
    // figé sur un nombre intermédiaire.
    const compter = (el) => {
      const fin = +el.dataset.compte, t0 = performance.now();
      const pas = (t) => {
        const p = Math.min(1, (t - t0) / 1400);
        el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
      setTimeout(() => { el.textContent = fin; }, 1900);
    };
    const vus = document.querySelectorAll('.pi-vu, .pi-banques-tete');
    if (vus.length && !reduit && 'IntersectionObserver' in window) {
      let repondu = false;
      const io = new IntersectionObserver((es, obs) => {
        repondu = true;
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('vu');
          e.target.querySelectorAll('[data-compte]').forEach(compter);
          obs.unobserve(e.target);
        });
      }, { threshold: 0.2 });
      vus.forEach((el) => io.observe(el));
      // filet : si l'observateur reste muet (onglet ouvert en arrière-plan,
      // rendu suspendu), tout est montré. S'il a répondu, on le laisse faire :
      // les sections plus bas garderont leur animation pour le défilement.
      setTimeout(() => { if (!repondu) vus.forEach((el) => el.classList.add('vu')); }, 3000);
    }

    // « En chiffres » : les deux curseurs recalculent avec la formule du simulateur
    const c1e = document.getElementById('pi-c1-ei');
    if (c1e) {
      const $c = (id) => document.getElementById(id);
      const eur = (v) => fmt.format(Math.round(v)) + '\u00A0€';
      const mensu = (P, t, a) => { const i = t / 1200, n = a * 12; return P * i / (1 - Math.pow(1 + i, -n)); };
      const recalc = () => {
        const e = +c1e.value, base = mensu(300000, 4.15, 25), neg = mensu(300000, 4.15 - e, 25);
        $c('pi-c1-e').textContent = e.toFixed(2).replace('.', ',');
        $c('pi-c1-r').textContent = eur((Math.round(base) - Math.round(neg)) * 300);
        $c('pi-c1-m').textContent = eur(neg);
        $c('pi-c1-b2').style.setProperty('--w', (neg / base * 100).toFixed(1) + '%');
        const r = +$c('pi-c1-vi').value, i = 3.95 / 1200;
        $c('pi-c1-v').textContent = eur(r);
        $c('pi-c1-c').textContent = eur(Math.round(r * 0.35 * (1 - Math.pow(1 + i, -300)) / i / 1000) * 1000);
      };
      ['pi-c1-ei', 'pi-c1-vi'].forEach((k) => $c(k).addEventListener('input', recalc));
    }

    // les filtres de la page Conseils
    const filtres = document.querySelectorAll('.pc-filtre');
    filtres.forEach((b) => b.addEventListener('click', () => {
      filtres.forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
      const f = b.dataset.f;
      document.querySelectorAll('#page-conseils [data-cat]').forEach((c) => {
        c.hidden = !(f === 'Tous' || c.dataset.cat === f);
      });
    }));
  })();

  // ---------- Page Nous rejoindre, version 2 (30/11/2026) ----------
  (() => {
    const racine = document.getElementById('nr-lecteur');
    if (!racine) return;
    const fmt = new Intl.NumberFormat('fr-FR');
    const $ = (id) => document.getElementById(id);
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduit) document.querySelectorAll('#page-recrutement svg').forEach((s) => s.pauseAnimations && s.pauseAnimations());
    // ⚠ CHAQUE COMPTEUR REPOSE SA VALEUR FINALE PAR MINUTERIE : si l'onglet
    // passe en arrière-plan, requestAnimationFrame s'arrête et le montant
    // resterait figé sur un chiffre intermédiaire.
    const compte = (el, de, a, ms, suffixe) => {
      if (reduit) { el.textContent = fmt.format(a) + suffixe; return; }
      const t0 = performance.now();
      const pas = (t) => {
        const p = Math.max(0, Math.min(1, (t - t0) / ms));
        el.textContent = fmt.format(Math.round(de + (a - de) * (1 - Math.pow(1 - p, 3)))) + suffixe;
        if (p < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
      setTimeout(() => { el.textContent = fmt.format(a) + suffixe; }, ms + 300);
    };
    // le calculateur (piste A, 30/11/2026) : à chaque niveau, un nombre de
    // filleuls et un nombre MOYEN de dossiers par an pour chacun, × une
    // rémunération moyenne par dossier commune × le taux du niveau (barème
    // Pretto Galaxie 5 / 4 / 2 / 1 / 0,5 %). Sans le parrainage (+ 1 %),
    // retiré du calculateur le 30/11/2026 : il prêtait à confusion.
    const NB = [2, 2, 0, 0, 0], DOS = [24, 24, 24, 24, 24], MAXI = [12, 60, 60, 60, 60], TX = [0.05, 0.04, 0.02, 0.01, 0.005];
    let dernier = 10800;
    const euros = (v) => fmt.format(v) + ' €';
    const calc = () => {
      const e = +$('nr-e').value;
      $('nr-e-v').textContent = euros(e) + ' HT';
      let tot = 0;
      NB.forEach((n, i) => {
        const m = Math.round(n * DOS[i] * e * TX[i]); tot += m;
        $('nr-c' + i).textContent = n; $('nr-d' + i).textContent = DOS[i]; $('nr-m' + i).textContent = euros(m);
        $('nr-m' + i).parentElement.classList.toggle('zero', !n);
      });
      document.querySelectorAll('.nr-calc [data-niv]').forEach((b) => {
        const k = b.dataset.niv, q = b.dataset.quoi;
        const v = q === 'd' ? DOS[k] : NB[k];
        const min = q === 'd' ? 2 : 0, max = q === 'd' ? 80 : MAXI[k];
        b.disabled = +b.dataset.d < 0 ? v <= min : v >= max;
      });
      compte($('nr-r'), dernier, tot, 450, ' €'); dernier = tot;
    };
    document.querySelectorAll('.nr-calc [data-niv]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.niv, q = b.dataset.quoi, d = +b.dataset.d;
      if (q === 'd') DOS[k] = Math.max(2, Math.min(80, DOS[k] + 2 * d));
      else NB[k] = Math.max(0, Math.min(MAXI[k], NB[k] + d));
      calc();
      const l = b.closest('.nr-pas'); l.classList.remove('bump'); void l.offsetWidth; l.classList.add('bump');
    }));
    $('nr-e').addEventListener('input', calc);
    // le lecteur sur 5 ans : le scénario publié par Pretto Galaxie, à la lettre
    const ANS = [[1], [2, 2], [3, 4, 3], [3, 6, 6, 3], [3, 6, 9, 6, 3]];
    const TOT = [3600, 12000, 24000, 34200, 40500];
    // ⚠ LE DÉTAIL PAR NIVEAU EST RECALCULÉ, PAS RECOPIÉ : nombre de courtiers
    // × 60 000 € × taux du niveau, plus 1 % de parrainage sur les filleuls
    // directs (dans ce scénario, tous venus par vous). La somme retombe sur
    // les totaux publiés par Pretto Galaxie, et on le vérifie à l'ouverture.
    const PROD = 60000, TAUX = [0.05, 0.04, 0.02, 0.01, 0.005], PCT = ['5 %', '4 %', '2 %', '1 %', '0,5 %'];
    const detail = (k) => ANS[k].map((nb, i) => nb * PROD * TAUX[i]);
    ANS.forEach((_, k) => { const s = detail(k).reduce((x, y) => x + y, 0) + ANS[k][0] * PROD * 0.01; if (Math.round(s) !== TOT[k]) console.error('Nous rejoindre : le détail de l’année ' + (k + 1) + ' ne retombe pas sur le total publié'); });
    const org = $('nr-org'); let totPrec = 0, minuterie = null, anPrec = -1;
    // ⚠ LENT EXPRÈS (30/11/2026, Élodie : « on voit les chiffres défiler mais
    // on ne comprend pas de quoi il s'agit ») : une phrase raconte l'année,
    // les nouveaux niveaux s'allument, et chaque année reste 3,6 s à l'écran.
    const DUREE = 3600;
    const RECIT = [
      'Vous faites venir votre premier filleul et vous l’accompagnez.',
      'Deux filleuls directs, qui accompagnent chacun un courtier : votre niveau 2 démarre.',
      'Trois filleuls directs, quatre courtiers au niveau 2, et déjà trois au niveau 3.',
      'Votre organisation descend jusqu’au niveau 4 : 18 courtiers.',
      'Cinq niveaux et 27 courtiers dans votre organisation.',
    ];
    const recit = $('nr-recit');
    const montrer = (k) => {
      recit.classList.add('change');
      setTimeout(() => { recit.innerHTML = '<b>Année ' + (k + 1) + '</b> ' + RECIT[k]; recit.classList.remove('change'); }, reduit ? 0 : 250);
      document.querySelectorAll('.nr-annees [data-an]').forEach((b) => b.classList.toggle('on', +b.dataset.an === k));
      const d = detail(k);
      let html = '';
      for (let i = 0; i < 5; i++) {
        const nb = ANS[k][i] || 0;
        const neuf = nb && anPrec >= 0 && anPrec < k && !ANS[anPrec][i];
        html += '<div class="nr-rang' + (nb ? '' : ' vide') + (neuf ? ' neuf' : '') + '"><span>Niveau ' + (i + 1) + '<small>' + PCT[i] + '</small></span><div class="nr-points">'
          + (nb ? Array.from({ length: nb }, (_, j) => '<i style="animation-delay:' + (.3 + i * .35 + j * .07).toFixed(2) + 's"></i>').join('') : '<em>pas encore</em>')
          + '</div><b>' + (nb ? fmt.format(d[i]) + ' €' : '—') + '</b></div>';
      }
      html += '<div class="nr-rang parrain"><span>Parrainage<small>1 % des filleuls venus par vous</small></span><div class="nr-points"></div><b>'
        + fmt.format(ANS[k][0] * PROD * 0.01) + ' €</b></div>';
      org.innerHTML = html;
      const c = ANS[k].reduce((x, y) => x + y, 0);
      $('nr-tot-l').textContent = 'par an en année ' + (k + 1) + ' · ' + c + ' courtier' + (c > 1 ? 's' : '') + ' dans votre organisation';
      compte($('nr-tot'), totPrec, TOT[k], 1600, ' €'); totPrec = TOT[k]; anPrec = k;
    };
    racine.style.setProperty('--duree', DUREE + 'ms');
    const jouer = () => {
      clearInterval(minuterie); totPrec = 0; anPrec = -1;
      if (reduit) { montrer(4); return; }
      racine.classList.add('joue'); montrer(0);
      let k = 0;
      minuterie = setInterval(() => { k++; if (k > 4) { clearInterval(minuterie); racine.classList.remove('joue'); return; } montrer(k); }, DUREE);
    };
    document.querySelectorAll('.nr-annees [data-an]').forEach((b) => b.addEventListener('click', () => { clearInterval(minuterie); racine.classList.remove('joue'); montrer(+b.dataset.an); }));
    $('nr-play').addEventListener('click', jouer);
    montrer(4);
    calc();
    // la conversation : les bulles arrivent l'une après l'autre
    const tel = document.querySelector('.nr-tel');
    const tape = tel.querySelector('.nr-tape');
    const bulles = () => {
      const b = tel.querySelectorAll('.nr-bulle');
      b.forEach((x) => { x.style.opacity = '0'; x.style.transform = 'translateY(10px)'; });
      b.forEach((x, i) => setTimeout(() => { x.style.opacity = '1'; x.style.transform = 'none'; }, 400 + i * 1300));
      tape.style.display = '';
      setTimeout(() => { tape.style.display = 'none'; }, 400 + b.length * 1300);
    };
    // les arrivées
    const vus = document.querySelectorAll('#page-recrutement .nr-vu, #page-recrutement .nr-bento');
    const allumer = (el) => {
      el.classList.add('vu');
      if (el === racine) jouer();
      if (el === tel) bulles();
      if (el.classList.contains('nr-bento')) el.querySelectorAll('[data-compte]').forEach((s) => compte(s, 0, +s.dataset.compte, 1200, ''));
    };
    if (reduit || !('IntersectionObserver' in window)) { tape.style.display = 'none'; return; }
    let repondu = false;
    const io = new IntersectionObserver((es, obs) => {
      repondu = true;
      es.forEach((e) => { if (e.isIntersecting) { allumer(e.target); obs.unobserve(e.target); } });
    }, { threshold: 0.3 });
    vus.forEach((el) => io.observe(el));
    // filet : si l'observateur reste muet, tout est montré, bulles comprises
    setTimeout(() => { if (!repondu) { vus.forEach((el) => el.classList.add('vu')); tape.style.display = 'none'; } }, 3000);
  })();

  // ---------- Page Partenariat, refaite le 30/11/2026 ----------
  (() => {
    const page = document.getElementById('page-partenariat');
    const pan = document.getElementById('pt-panneau');
    if (!page || !pan) return;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduit) page.querySelectorAll('svg').forEach((s) => s.pauseAnimations && s.pauseAnimations());
    // le sélecteur de métiers : le panneau du métier 1 est écrit dans la page,
    // le script ne fait que le remplacer au clic (et défiler seul tant qu'on
    // n'a rien touché, une fois la section à l'écran)
    let M = [];
    try { M = JSON.parse(pan.dataset.metiers || '[]'); } catch (e) { M = []; }
    const bts = [...page.querySelectorAll('.pt-choix [data-m]')];
    const montrer = (i) => {
      const m = M[i]; if (!m) return;
      pan.classList.remove('change'); void pan.offsetWidth; pan.classList.add('change');
      pan.innerHTML = '<span class="pt-tag">' + m.t + '</span><h3>' + m.h + '</h3><p>' + m.p + '</p><ul>' + m.l.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
      pan.setAttribute('aria-labelledby', 'pt-o' + i);
      bts.forEach((b) => b.setAttribute('aria-selected', +b.dataset.m === i ? 'true' : 'false'));
    };
    let auto = null, k = 0;
    bts.forEach((b) => b.addEventListener('click', () => { clearInterval(auto); auto = null; montrer(+b.dataset.m); }));
    // le compteur des banques : 100+ dans la page, compté une fois à l'arrivée
    const cent = document.getElementById('pt-cent');
    const compter = () => {
      if (reduit) return;
      const t0 = performance.now();
      const pas = (t) => { const p = Math.min(1, (t - t0) / 1200); cent.textContent = Math.round(100 * (1 - Math.pow(1 - p, 3))) + '+'; if (p < 1) requestAnimationFrame(pas); };
      requestAnimationFrame(pas);
      setTimeout(() => { cent.textContent = '100+'; }, 1600);
    };
    const vus = page.querySelectorAll('.nr-vu');
    if (reduit || !('IntersectionObserver' in window)) return;
    let repondu = false;
    const io = new IntersectionObserver((es, obs) => {
      repondu = true;
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        obs.unobserve(e.target);
        if (e.target === pan && !auto && bts.length) auto = setInterval(() => { k = (k + 1) % bts.length; montrer(k); }, 6000);
        else if (e.target === cent) compter();
        else e.target.classList.add('vu');
      });
    }, { threshold: 0.3 });
    [...vus, pan, cent].forEach((el) => io.observe(el));
    // filet : si l'observateur reste muet, la frise est montrée entière
    setTimeout(() => { if (!repondu) vus.forEach((el) => el.classList.add('vu')); }, 3000);
  })();

  // ---------- Arrivées au défilement ----------
  const risers = document.querySelectorAll('.rise');
  // ⚠ LE FILET DE RÉVÉLATION POSE AUSSI LES ÉTATS FINAUX. Sans cela, un
  //   onglet laissé en arrière-plan afficherait les deux montants mais
  //   garderait la pastille à `scale(0)`, donc invisible.
  const revealAll = () => {
    risers.forEach(el => el.classList.add('is-in'));
    document.querySelectorAll('.as-gain').forEach(p => p.classList.add('is-pop'));
  };
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('reveal');
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const siblings = [...entry.target.parentElement.children].filter(el => el.classList.contains('rise'));
        entry.target.style.transitionDelay = Math.min(siblings.indexOf(entry.target), 6) * 70 + 'ms';
        entry.target.classList.add('is-in');
        // le cas chiffré de l'assurance compte ses montants
        if (entry.target.classList.contains('as-cas')) animerAssurance(entry.target);
        // les frises dessinent leur chemin en arrivant. On ne le trace pas
        // quand le chemin est masqué (colonne étroite) : il n'y a rien à voir.
        // ⚠ TROIS PAGES ONT UNE FRISE, avec leur propre préfixe : regroupement
        //   (.rgp-frise), assurance (.as-frise) et financement professionnel
        //   (.fp-frise, ajoutée le 30/11/2026). Le jour où une quatrième
        //   arrive, une ligne de plus dans ce tableau suffit.
        for (const [cf, cc] of [['rgp-frise', '.rgp-chemin'], ['as-frise', '.as-chemin'],
                                ['fp-frise', '.fp-chemin']]) {
          if (!entry.target.classList.contains(cf)) continue;
          const svg = entry.target.parentElement.querySelector(cc);
          if (svg && getComputedStyle(svg).display !== 'none') tracerChemin(svg);
        }
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    risers.forEach(el => io.observe(el));
    // filet de sécurité : si l'observateur reste muet (onglet ouvert en arrière-plan,
    // rendu suspendu), on montre tout au bout de deux secondes et demie.
    setTimeout(revealAll, 2500);
  }

  // Adresse du worker Cloudflare : agenda Google et envoi des e-mails.
  // Chaîne vide : les formulaires fonctionnent seuls, sans vérifier les
  // disponibilités, sans créer d’événement et sans rien envoyer.
  const RDV_API = 'https://rdv-la-reference-courtage.lareferencecourtage.workers.dev';

  // une adresse est demandée dans les deux formulaires : c’est par là que
  // partent la confirmation du rendez-vous et l’accusé de candidature
  const estEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  const MSG_EMAIL_RDV = 'Merci d’indiquer une adresse e-mail valide : c’est là que part votre confirmation.';
  const MSG_RGPD = 'Merci de cocher la case : sans votre accord, '
    + 'nous ne pouvons pas traiter votre demande.';

  /* ⚠ LES TROIS FORMULAIRES SONT EN `novalidate` : le navigateur ne vérifie
     aucun `required`. C'est donc ici — et nulle part ailleurs — que l'envoi
     est retenu tant que la case n'est pas cochée. */
  function consentementDonne(form) {
    const boite = form.querySelector('.form-consent');
    const coche = form.querySelector('input[id$="-rgpd"]');
    if (!coche || coche.checked) { if (boite) boite.classList.remove('manque'); return true; }
    /* On désigne la case elle-même : un message sous le bouton laisse le
       visiteur chercher ce qui manque, surtout sur un téléphone où la case
       est hors de l'écran. */
    if (boite) {
      boite.classList.add('manque');
      boite.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    coche.focus({ preventScroll: true });
    return false;
  }
  /* Ce qui part au serveur avec la demande. Un consentement réduit à `true`
     ne prouve rien : il faut savoir à QUOI la personne a consenti, et QUAND.
     Le libellé est relu dans la page — pas recopié ici — pour qu'il ne
     puisse pas diverger de ce qu'elle avait sous les yeux. */
  function traceConsentement(form) {
    const etiquette = form.querySelector('.form-consent label');
    return {
      donne: true,
      date: new Date().toISOString(),
      texte: etiquette ? etiquette.textContent.replace(/\s+/g, ' ').trim() : '',
    };
  }

  /* La mise en avant s'efface dès que le visiteur coche, sans attendre un
     deuxième envoi. */
  document.addEventListener('change', (e) => {
    const c = e.target;
    if (c && c.matches && c.matches('input[id$="-rgpd"]') && c.checked) {
      const b = c.closest('.form-consent');
      if (b) b.classList.remove('manque');
    }
  });

  // ---------- Prise de rendez-vous ----------
  (() => {

    const modesEl = document.getElementById('rdv-modes');
    if (!modesEl) return;
    const daysEl = document.getElementById('rdv-days');
    const slotsEl = document.getElementById('rdv-slots');
    const monthEl = document.getElementById('rdv-month');
    const prevBtn = document.getElementById('rdv-prev');
    const nextBtn = document.getElementById('rdv-next');
    const form = document.getElementById('rdv-form');
    const statusEl = document.getElementById('rdv-status');
    const panel = document.getElementById('rdv-panel');
    const done = document.getElementById('rdv-done');

    const JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
    const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
                  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const SEMAINES_MAX = 8;

    const auMatin = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    const plusJours = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const memeJour = (a, b) => a && b && a.toDateString() === b.toDateString();
    const enISO = d => d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

    let debut = plusJours(auMatin(new Date()), 1);
    while (debut.getDay() === 0 || debut.getDay() === 6) debut = plusJours(debut, 1);
    const premier = new Date(debut);
    let offset = 0;

    const etat = { mode: 'Téléphone', duree: '20 min', minutes: 20, jour: null, heure: null };
    let occupes = [];          // périodes prises, renvoyées par l'agenda
    let agendaBranche = false; // le worker a-t-il répondu au moins une fois ?
    let chargement = false;

    // les rendez-vous se prennent du lundi au vendredi, à six horaires fixes
    const HORAIRES = [750, 810, 870, 930, 990, 1050];   // 12 h 30 → 17 h 30
    function creneaux(d) {
      const jour = d.getDay();
      return (jour === 0 || jour === 6) ? [] : HORAIRES.slice();
    }
    const enHeure = m => String(Math.floor(m / 60)).padStart(2, '0') + ' h' +
                          (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '');

    /** Le créneau chevauche-t-il une période déjà occupée ? */
    function estPris(jour, minutes) {
      if (!agendaBranche) return false;
      const d = new Date(jour); d.setHours(0, minutes, 0, 0);
      const f = new Date(d.getTime() + etat.minutes * 60000);
      return occupes.some(p => new Date(p.debut) < f && new Date(p.fin) > d);
    }

    async function chargeDisponibilites() {
      if (!RDV_API) return;
      const base = plusJours(premier, offset * 7);
      chargement = true;
      dessineCreneaux();
      try {
        const rep = await fetch(RDV_API + '/disponibilites?du=' + enISO(base) +
                                '&au=' + enISO(plusJours(base, 6)));
        if (!rep.ok) throw new Error(rep.status);
        const data = await rep.json();
        occupes = data.occupes || [];
        agendaBranche = true;
        // l'agenda répond : le créneau choisi est réservé pour de bon
        const lib = document.getElementById('rdv-libelle');
        const note = document.getElementById('rdv-note');
        if (lib) lib.textContent = 'Confirmer mon rendez-vous';
        if (note) note.textContent = 'Le rendez-vous est enregistré dans notre agenda dès la validation. '
          + 'Aucun engagement, aucun frais.';
      } catch (e) {
        // agenda injoignable : on garde le mode « demande à confirmer »
        occupes = [];
        agendaBranche = false;
      } finally {
        chargement = false;
        dessineCreneaux();
      }
    }

    function dessineJours() {
      daysEl.innerHTML = '';
      const base = plusJours(premier, offset * 7);
      const mois = new Set();
      for (let i = 0; i < 7; i++) {
        const d = plusJours(base, i);
        mois.add(MOIS[d.getMonth()] + ' ' + d.getFullYear());
        const b = document.createElement('button');
        b.type = 'button';
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        /* La classe ne sert qu'a l'ecran du telephone, ou ces deux pastilles
           grises mangeaient un tiers de la largeur sans rien offrir. */
        b.className = weekend ? 'rdv-day rdv-day-we' : 'rdv-day';
        b.disabled = weekend;
        b.setAttribute('aria-pressed', memeJour(d, etat.jour) ? 'true' : 'false');
        b.innerHTML = '<span class="d-dow">' + JOURS[d.getDay()] + '</span>' +
                      '<span class="d-num">' + d.getDate() + '</span>' +
                      '<span class="d-mon">' + MOIS[d.getMonth()] + '</span>';
        b.addEventListener('click', () => {
          etat.jour = d; etat.heure = null;
          dessineJours(); dessineCreneaux(); majRecap();
        });
        daysEl.appendChild(b);
      }
      monthEl.textContent = [...mois].join(' — ');
      prevBtn.disabled = offset === 0;
      nextBtn.disabled = offset >= SEMAINES_MAX - 1;
    }

    function dessineCreneaux() {
      slotsEl.innerHTML = '';
      if (!etat.jour) {
        slotsEl.innerHTML = '<p class="rdv-slots-empty">Choisissez d\'abord un jour ci-dessus.</p>';
        return;
      }
      if (chargement) {
        slotsEl.innerHTML = '<p class="rdv-loading">Consultation de l\'agenda…</p>';
        return;
      }
      const liste = creneaux(etat.jour);
      if (!liste.length) {
        slotsEl.innerHTML = '<p class="rdv-slots-empty">Aucun créneau ce jour-là. Choisissez un jour de semaine.</p>';
        return;
      }
      let libres = 0;
      liste.forEach(m => {
        const pris = estPris(etat.jour, m);
        if (!pris) libres++;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rdv-slot';
        b.textContent = enHeure(m);
        b.disabled = pris;
        if (pris) b.title = 'Créneau déjà réservé';
        b.setAttribute('aria-pressed', etat.heure === m ? 'true' : 'false');
        b.addEventListener('click', () => { etat.heure = m; dessineCreneaux(); majRecap(); });
        slotsEl.appendChild(b);
      });
      if (!libres) {
        const p = document.createElement('p');
        p.className = 'rdv-slots-empty';
        p.textContent = 'Journée complète. Essayez un autre jour.';
        slotsEl.appendChild(p);
      }
    }

    const dateLongue = d =>
      d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

    /* ⚠ `ICONES` A ÉTÉ RETIRÉ LE 30/11/2026 avec le bandeau en trois
       lignes. Le récapitulatif dit maintenant « Format » en toutes lettres
       au-dessus de la valeur : l'icône ne distinguait plus rien, et son
       `innerHTML` visait un élément disparu — ce qui arrêtait `majRecap()`
       avant le jour et l'heure. */
    function majRecap() {
      document.getElementById('r-mode').textContent =
        (etat.mode === 'Visio' ? 'En visio' : 'Par téléphone') + ' · ' + etat.duree;
      const dEl = document.getElementById('r-date');
      const hEl = document.getElementById('r-heure');
      if (etat.jour) { dEl.textContent = dateLongue(etat.jour); dEl.classList.remove('todo-val'); }
      else { dEl.textContent = 'À choisir'; dEl.classList.add('todo-val'); }
      if (etat.heure !== null) { hEl.textContent = enHeure(etat.heure); hEl.classList.remove('todo-val'); }
      else { hEl.textContent = 'À choisir'; hEl.classList.add('todo-val'); }
    }

    const montantEl = document.getElementById('r-montant');
    montantEl.addEventListener('input', () => {
      const chiffres = montantEl.value.replace(/[^\d]/g, '');
      montantEl.value = chiffres
        ? Number(chiffres).toLocaleString('fr-FR').replace(/\s/g, ' ') + ' €'
        : '';
    });

    /* ⚠ L’ÉTIQUETTE DU MONTANT SUIT LE PROJET, ET LE CHAMP N’EXISTE PAS
       TANT QU’AUCUN PROJET N’EST CHOISI (25/11/2026, Mickael : « adapte
       l’étiquette du montant au projet », et « si c’est un regroupement de
       crédits on ne demande pas le montant »).
       Un seul champ posait en réalité sept questions différentes : 250 000 €
       sont un prix de bien pour un achat, un capital restant dû pour une
       rénégociation, un capital assuré pour une assurance emprunteur. Le
       visiteur devait deviner lequel on attendait de lui. Maintenant que le
       projet est demandé avant, on peut le lui dire.
       ⚠ POUR UN REGROUPEMENT, IL N’Y A PAS D’ÉTIQUETTE QUI MARCHE : le
       chiffre utile n’est pas une somme globale mais la liste des crédits,
       que le simulateur recueille ligne par ligne juste après. Le champ
       disparaît, au lieu de réclamer un total que personne ne sait de tête
       avant d’avoir obtenu son créneau.
       ⚠ ON TESTE LE MOT, PAS LE LIBELLÉ EXACT, comme pour le choix du
       simulateur plus bas : la liste des projets peut être reformulée un
       jour. Une table indexée sur le libellé exact rendrait alors la
       mauvaise étiquette sans qu’aucune erreur ne le signale — ici, au
       pire, on retombe sur le mot neutre « Montant ».
       ⚠ L’ORDRE DE CETTE LISTE COMPTE : le premier motif qui reconnaît le
       projet gagne. Aucun des cinq libellés actuels n’en satisfait deux à la
       fois, mais la règle reste : un libellé reformulé demain pourrait le
       faire, et c’est le premier motif qui trancherait.
       ⚠ DEUX MOTIFS SONT PARTIS AVEC LES LIBELLÉS (30/11/2026) :
       « Renégociation de prêt » et « Construction / VEFA » ne figurent plus
       dans la liste des projets. Les laisser ici aurait été du code que rien
       ne peut plus atteindre — et un commentaire qui l’explique est publié
       tel quel dans le source de la page. */
    const MONTANT_SELON_PROJET = [
      [/partena/i,                null,                  null],
      [/rejoindre/i,               null,                  null],
      [/regroupement/i,            null,                  null],
      [/assurance/i,               'Capital assuré',      '250 000 €'],
      [/professionnel/i,           'Montant recherché',    '120 000 €'],
      [/achat|immobilier/i,        'Prix du bien',        '250 000 €'],
    ];
    /* ⚠ LE PROJET N'EST PLUS UN CHAMP, C'EST UN GROUPE DE BOUTONS
       (30/11/2026). La valeur vit donc ici, dans `projetChoisi`, et plus dans
       un `.value`. Trois endroits la lisent : cette fonction, l'envoi du
       formulaire et l'aiguillage vers le simulateur. */
    const projetEl = document.getElementById('r-projet');
    const tuilesProjet = Array.from(projetEl.querySelectorAll('.rdv-projet'));
    let projetChoisi = '';
    /* ⚠ LE MÊME TEST EST ÉCRIT À TROIS ENDROITS, et les trois doivent rester
       d'accord : ici, dans `rdv-worker/src/emails.js` (`estCandidature`, qui
       décide du vert et du sujet « CANDIDATURE »), et dans la fonction Supabase
       `rdv-courtage` (qui range la demande dans `courtage_candidatures` au lieu
       d'ouvrir une affaire). Tous testent LE MOT, jamais l'égalité avec le
       libellé : la liste des projets peut être reformulée un jour, et une
       égalité stricte ferait silencieusement retomber les candidatures dans la
       file des emprunteurs. */
    const estCandidature = (p) => /rejoindre/i.test(String(p || ''));
    /* ⚠ MÊME RADICAL QUE DANS LA TABLE D'AIGUILLAGE, et pour la même raison :
       « Partenariat » ne contient pas « partenaire ». */
    const estPartenaire = (p) => /partena/i.test(String(p || ''));
    const vuProjet = document.querySelector('#rs-projet .rs-val');

    projetEl.addEventListener('click', (ev) => {
      const tuile = ev.target.closest('.rdv-projet');
      if (!tuile) return;
      projetChoisi = tuile.dataset.projet || '';
      tuilesProjet.forEach((t) => t.setAttribute('aria-pressed', t === tuile ? 'true' : 'false'));
      /* Le formulaire change de visage : les deux rangées de pastilles du
         candidat paraissent. Voir `.pour-candidat`. */
      form.classList.toggle('est-candidature', estCandidature(projetChoisi));
      form.classList.toggle('est-partenariat', estPartenaire(projetChoisi));
      if (vuProjet) {
        vuProjet.textContent = projetChoisi;
        vuProjet.classList.remove('todo-val');
      }
      /* ⚠ LE LIBELLÉ DU MOT LIBRE SUIT LE PROJET. « Un mot sur votre
         situation » juste sous « Votre situation aujourd'hui » demanderait
         deux fois la même chose au candidat. */
      const etiqMot = document.getElementById('r-mot-label');
      if (etiqMot) {
        etiqMot.textContent = (estCandidature(projetChoisi) || estPartenaire(projetChoisi))
          ? 'Autre chose à nous dire ? (facultatif)'
          : 'Un mot sur votre situation (facultatif)';
      }
      montantSelonProjet();
    });

    /* ⚠ ON SÉLECTIONNE, ON N'ÉCRIT PAS (30/11/2026, Mickael : « pour votre
       situation aujourd'hui et votre expérience je voudrais un système où l'on
       sélectionne plutôt qu'écrire »). Deux rangées de pastilles remplaçent la
       zone de texte. Elles remplissent aussi ce que le CRM ne pouvait pas
       deviner d'un texte libre : confirmé ou reconversion. */
    const groupesChoix = ['r-situation', 'r-experience', 'r-activite'].map((id) => {
      const groupe = document.getElementById(id);
      const etat = { groupe, valeur: '' };
      if (!groupe) return etat;
      groupe.addEventListener('click', (ev) => {
        const p = ev.target.closest('.rdv-pastille');
        if (!p) return;
        etat.valeur = p.dataset.choix || '';
        groupe.querySelectorAll('.rdv-pastille').forEach(
          (x) => x.setAttribute('aria-pressed', x === p ? 'true' : 'false'));
      });
      return etat;
    });
    const choixSituation = () => groupesChoix[0].valeur;
    const choixExperience = () => groupesChoix[1].valeur;
    const choixActivite = () => groupesChoix[2].valeur;
    const ligneMontant = document.getElementById('r-ligne-montant');
    const etiquetteMontant = document.querySelector('#r-champ-montant label');

    function montantSelonProjet() {
      const choix = projetChoisi;
      const regle = choix ? MONTANT_SELON_PROJET.find((r) => r[0].test(choix)) : null;
      /* Pas encore de projet choisi, ou un projet qui n’appelle pas de
         montant : dans les deux cas le champ n’a rien à demander. */
      /* ⚠ LE BOOLÉEN DOIT EN ÊTRE UN. « Autre projet » ne figure dans
         aucun motif : `regle` vaut alors `undefined`, et
         `classList.toggle(nom, undefined)` IGNORE le second argument et
         bascule la classe au lieu de la poser. Le champ disparaissait
         donc une fois sur deux, selon le projet précédemment choisi.
         Vu en essayant les neuf projets un par un, pas à la lecture. */
      const sansMontant = !choix || !!(regle && regle[1] === null);
      ligneMontant.classList.toggle('sans-montant', sansMontant);
      if (!sansMontant) {
        etiquetteMontant.textContent = regle ? regle[1] : 'Montant';
        montantEl.placeholder = regle ? regle[2] : '250 000 €';
      }
      /* ⚠ ON VIDE LE CHAMP, ON NE FAIT PAS QUE LE CACHER. Un montant tapé
         avant de changer de projet partirait quand même au serveur, et la
         fiche porterait un chiffre que le visiteur a cessé de vouloir
         donner — sans que rien ne le signale, puisque le champ n’est plus
         à l’écran pour le démentir. */
      if (sansMontant && montantEl.value) montantEl.value = '';
      /* Hors du parcours au clavier tant qu’il est masqué. */
      montantEl.disabled = sansMontant;
    }
    montantSelonProjet();   /* au chargement : aucune tuile choisie, donc pas de montant */

    modesEl.addEventListener('click', e => {
      const b = e.target.closest('.rdv-mode');
      if (!b) return;
      [...modesEl.querySelectorAll('.rdv-mode')].forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      etat.mode = b.dataset.mode;
      etat.duree = b.dataset.duree;
      etat.minutes = parseInt(b.dataset.duree, 10);
      dessineCreneaux();
      majRecap();
    });
    prevBtn.addEventListener('click', () => {
      if (offset > 0) { offset--; dessineJours(); chargeDisponibilites(); }
    });
    nextBtn.addEventListener('click', () => {
      if (offset < SEMAINES_MAX - 1) { offset++; dessineJours(); chargeDisponibilites(); }
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const nom = document.getElementById('r-nom').value.trim();
      const tel = document.getElementById('r-tel').value.trim();
      const email = document.getElementById('r-email').value.trim();
      const projet = projetChoisi;
      const montant = document.getElementById('r-montant').value.trim();
      const ville = document.getElementById('r-ville').value.trim();
      /* ⚠ POUR UN CANDIDAT, LES DEUX CHOIX PARTENT EN TÊTE DU MESSAGE.
         `message` est la seule clé qui voyage jusqu'à `courtage_candidatures`,
         où elle s'affiche en tête de la fiche : y mettre la situation et
         l'expérience, c'est les mettre sous les yeux de Mickael sans ajouter
         de plomberie. Le mot libre suit, s'il y en a un. */
      const motLibre = document.getElementById('r-mot').value.trim();
      /* ⚠ L'ACTIVITÉ ET LE CABINET PARTENT EN CHAMPS, PAS DANS LA PHRASE.
         Les composer dans `message` aurait obligé le serveur à les en
         extraire, et le jour où l'étiquette change d'un mot l'extraction
         rend vide : le partenaire serait enregistré sans métier, sans
         erreur, avec une fiche d'apparence complète. `partenaire-courtage`
         attend `activite` et `cabinet` tels quels.
         ⚠ LA SITUATION ET L'EXPÉRIENCE D'UN CANDIDAT RESTENT DANS `message`,
         et c'est voulu : la branche du CRM ne les relit pas, elle range la
         chaîne entière dans un champ d'affichage. Le risque ci-dessus
         n'existe pas là, et toucher à une branche déjà déployée pour un
         gain nul serait un déploiement de plus sans raison. */
      const activite = estPartenaire(projetChoisi) ? choixActivite() : '';
      const cabinet = estPartenaire(projetChoisi)
        ? ((document.getElementById('r-cabinet') || {}).value || '').trim() : '';
      const mot = estCandidature(projetChoisi)
        ? ['Situation : ' + (choixSituation() || 'non précisée'),
           'Expérience : ' + (choixExperience() || 'non précisée'),
           motLibre].filter(Boolean).join('\n')
        : motLibre;
      const piege = document.getElementById('r-piege').value;

      if (!etat.jour || etat.heure === null) { statusEl.textContent = 'Choisissez un jour et un horaire.'; return; }
      if (!nom || !tel) { statusEl.textContent = 'Merci d\'indiquer votre nom et votre téléphone.'; return; }
      if (!estEmail(email)) {
        statusEl.textContent = MSG_EMAIL_RDV;
        return;
      }
      /* ⚠ LE PROJET EST OBLIGATOIRE DEPUIS QU’IL N’EST PLUS PRÉ-COCHÉ
         (25/11/2026). Sans ce contrôle, retirer le pré-rempli aurait
         seulement remplacé un projet faux par un projet vide — et le
         visiteur serait reparti vers le simulateur d’achat par défaut,
         quel que soit son besoin. */
      /* `projetEl` est un `<div>` : c'est la première tuile qu'on met sous
         le doigt du clavier, pas le groupe. */
      if (!projet) {
        statusEl.textContent = 'Merci de choisir votre projet.';
        if (tuilesProjet[0]) tuilesProjet[0].focus();
        return;
      }
      if (!consentementDonne(form)) { statusEl.textContent = MSG_RGPD; return; }

      const bouton = form.querySelector('button[type="submit"]');
      let confirme = false;

      if (RDV_API) {
        statusEl.textContent = 'Enregistrement…';
        bouton.disabled = true;
        try {
          const rep = await fetch(RDV_API + '/reserver', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              date: enISO(etat.jour), minutes: etat.heure, mode: etat.mode,
              nom, telephone: tel, email, projet, montant, ville, message: mot, piege,
              activite, cabinet,
              consentement: traceConsentement(form),
            }),
          });
          const data = await rep.json().catch(() => ({}));
          if (rep.status === 409) {
            statusEl.textContent = 'Ce créneau vient d\'être réservé. Choisissez-en un autre.';
            bouton.disabled = false;
            etat.heure = null;
            await chargeDisponibilites();
            majRecap();
            return;
          }
          confirme = rep.ok && data.ok === true;
        } catch (err) {
          confirme = false;   // on bascule sur la demande à confirmer
        }
        bouton.disabled = false;
      }

      statusEl.textContent = '';
      document.getElementById('d-slot').textContent =
        dateLongue(etat.jour) + ' à ' + enHeure(etat.heure);
      /* Mesure Meta (02/12/2026) : un rendez-vous demandé est un lead pour la
         publicité, qu'il soit confirmé ou à rappeler. Sans consentement, rien ne part. */
      /* Recrutement et partenariat ne sont pas des clients : ils ne comptent pas. */
      if (window.lrcMeta && !/rejoindre|partenaire/i.test(projet || '')) {
        lrcMeta('Lead', { content_name: 'Prise de rendez-vous', projet: projet || '' }); lrcMeta('Schedule');
      }
      document.querySelector('#rdv-done h3').textContent =
        confirme ? 'Rendez-vous confirmé' : 'Demande envoyée';
      document.getElementById('d-msg').textContent = confirme
        ? 'Merci ' + nom.split(' ')[0] + '. Le rendez-vous est enregistré : nous vous appelons au '
          + tel + ' à cet horaire. Un e-mail de confirmation vient de partir vers ' + email + '.'
        : 'Merci ' + nom.split(' ')[0] + '. Nous vous rappelons au ' + tel
          + ' sous 24 h ouvrées pour confirmer ce créneau.';
      /* ⚠ PLUS RIEN DANS L'ADRESSE (19/11/2026, Mickael : « oui fais le
         jeton »). Les coordonnées partaient jusqu'ici en paramètres
         (?prenom=&nom=&email=). Une adresse se retrouve dans l'historique du
         navigateur et dans les journaux de l'hébergeur, et un lien se
         transfère. Ici le navigateur a DÉJÀ les réponses sous la main — il
         vient de les recueillir : il les range dans `sessionStorage`, qui ne
         quitte ni l'onglet ni l'appareil, et l'adresse ne porte plus que
         `?prepa=1`.
         ⚠ C'EST LE MÊME RANGEMENT QUE CELUI DE LA PAGE /preparer/, qui fait
         ce travail pour qui revient plus tard par le lien du mail. Le
         simulateur n'a ainsi qu'une seule façon de retrouver ces réponses —
         la même clé, la même forme — au lieu de deux chemins qui dérivent.
         ⚠ ET TOUJOURS PAS L'IDENTIFIANT DU DOSSIER : les coordonnées
         suffisent, le serveur retrouve le dossier ouvert par le même
         rapprochement qu'ailleurs — moyen de contact ET nom — et complète
         celui-là au lieu d'en créer un second. */
      const morceaux = nom.trim().split(/\s+/);
      const prepa = document.getElementById('d-prepa');
      const reponses = {};
      if (morceaux.length > 1) { reponses.prenom = morceaux[0]; reponses.nom = morceaux.slice(1).join(' '); }
      else if (morceaux[0]) { reponses.nom = morceaux[0]; }
      if (email) reponses.email = email;
      /* ⚠ PAS LE TÉLÉPHONE. Retiré le 19/11/2026 : il ne sert à rien ici —
         c'est l'adresse e-mail qui fait sauter l'écran des coordonnées, et
         c'est elle, avec le nom, qui permet au serveur de rattacher les
         réponses au bon dossier. Le numéro est déjà sur la fiche, saisi à la
         réservation : le redonner n'ajouterait rien et l'exposerait. */
      /* Ce qu'il vient de saisir sur le projet suit aussi : le simulateur
         ouvre alors ses écrans « Quel est votre projet ? » et « Le budget de
         votre projet » DÉJÀ RÉPONDUS (19/11/2026, Mickael : « si des
         informations ont déjà été remplies avant par le prospect […] que ce
         soit déjà rempli »).
         ⚠ Les écrans ne sont pas sautés pour autant : le budget donné ici est
         approximatif, et c'est justement l'occasion de le préciser. */
      if (projet) reponses.projet = projet;
      if (montant) reponses.budget = montant;
      /* La confirmation voyage avec : elle s'affiche en tête du questionnaire,
         pour que le visiteur voie son créneau acquis avant qu'on lui demande
         autre chose. */
      reponses.quand = dateLongue(etat.jour) + ' à ' + enHeure(etat.heure);
      /* ⚠ UN STOCKAGE REFUSÉ NE DOIT RIEN CASSER (navigation privée, réglages
         restrictifs) : le questionnaire s'ouvrira simplement vierge. */
      try { sessionStorage.setItem('lrc-preparation', JSON.stringify(reponses)); } catch (e) {}

      /* ⚠ LE SIMULATEUR SUIT LE PROJET DÉCLARÉ (25/11/2026, Mickael :
         « quand on prend rendez-vous pour le projet regroupement de
         crédits […] je veux le bon simulateur » ; puis le 30/11, pour le
         financement professionnel : « le simulateur professionnel pour
         compléter les informations sur le dossier »).
         Jusqu'ici tout le monde partait sur `/simulateur/`, qui calcule
         une faisabilité d'ACHAT immobilier : à quelqu'un venu alléger
         ses mensualités, il demandait le prix du bien et la ville du
         projet. Rien ne cassait — c'était simplement la mauvaise
         question, posée juste après avoir obtenu son créneau.
         ⚠ ON TESTE LE MOT, PAS LE LIBELLÉ EXACT : la liste des projets
         peut être reformulée un jour, et un test d'égalité stricte
         renverrait alors tout le monde sur le simulateur d'achat sans
         qu'aucune erreur ne le signale.
         ⚠ LA MÊME TABLE EST ÉCRITE DANS `extras/preparer/index.html`,
         qui fait ce travail pour qui revient par le lien du mail. Les
         deux doivent changer ensemble — et `verifier_bareme.py` refuse
         de générer le site si elles divergent, parce qu'un commentaire
         comme celui-ci n'a jamais empêché personne. */
      const AIGUILLAGE = [
        /* ⚠ `partena` ET PAS `partenaire` : la tuile s'appelle « Devenir
           partenaire » mais la page s'appelle « Partenariat », et
           « partenariat » NE CONTIENT PAS « partenaire ». Le radical couvre
           les deux, pour le jour où quelqu'un renommera la tuile d'après la
           page. */
        ['partena', ''],
        ['rejoindre', ''],
        ['professionnel', '/simulateur-pro/?prepa=1'],
        ['regroupement', '/simulateur-regroupement/?prepa=1'],
      ];
      const AIGUILLAGE_DEFAUT = '/simulateur/?prepa=1';
      const projetBas = String(projet || '').toLowerCase();
      const voie = AIGUILLAGE.find((v) => projetBas.indexOf(v[0]) >= 0);
      const cibleSimulateur = voie ? voie[1] : AIGUILLAGE_DEFAUT;

      /* ⚠ UNE DESTINATION VIDE EST UNE VRAIE DESTINATION (30/11/2026).
         « Rejoindre l’équipe » n’est pas un dossier : il n’y a rien à
         simuler. On ne montre pas l’encadré et on ne redirige pas — le
         candidat reste sur sa confirmation de rendez-vous. Le repli par
         défaut l’aurait envoyé sur un questionnaire d’achat immobilier. */
      if (prepa && !cibleSimulateur) prepa.style.display = 'none';

      if (prepa && cibleSimulateur) {
        prepa.href = cibleSimulateur;
        /* ⚠ L'ENCADRÉ ANNONCE CE QUI VA S'OUVRIR. « Avis de faisabilité »
           est le mot du simulateur d'achat ; les deux autres rendent
           autre chose, et promettre l'un pour livrer l'autre se remarque
           au premier écran. Les mots sont ceux du mail de confirmation :
           le visiteur peut arriver par l'un ou par l'autre. */
        const PROMESSES = {
          '/simulateur-pro/?prepa=1': [
            'Chiffrez votre financement <b>en 3 minutes</b>',
            'Trois durées comparées, votre mensualité et l’apport attendu — Mickael arrive avec vos chiffres plutôt qu’avec des questions.',
          ],
          '/simulateur-regroupement/?prepa=1': [
            null,
            'Vos réponses permettent à Mickael d’arriver avec des chiffres plutôt qu’avec des questions — et vous voyez tout de suite ce que donnerait le regroupement.',
          ],
        };
        const promesse = PROMESSES[cibleSimulateur];
        if (promesse) {
          const tete = prepa.querySelector('.rdv-prepa-tete');
          const dit = prepa.querySelector('.rdv-prepa-dit');
          if (tete && promesse[0]) tete.innerHTML = promesse[0];
          if (dit) dit.textContent = promesse[1];
        }
      }

      panel.style.display = 'none';
      done.classList.add('is-on');

      /* ⚠ LA PAGE S'OUVRE D'ELLE-MÊME (19/11/2026, Mickael : « je voulais
         qu'une page s'ouvre pour continuer le formulaire »). Un encadré à
         cliquer laissait le questionnaire invisible pour qui ne le remarquait
         pas — et c'est justement celui qu'on voulait atteindre.
         ⚠ L'écran de confirmation reste en place derrière : si la redirection
         est bloquée (navigateur restrictif, lien ouvert autrement), l'encadré
         est toujours là et reste cliquable. On ne remplace pas un chemin sûr
         par un chemin unique. */
      if (cibleSimulateur) setTimeout(() => { location.href = cibleSimulateur; }, 900);
    });

    document.getElementById('rdv-again').addEventListener('click', () => {
      done.classList.remove('is-on');
      panel.style.display = '';
      etat.heure = null;
      chargeDisponibilites();
      dessineCreneaux(); majRecap();
      vaEtape(1);          /* on repart du début, pas de l'écran d'envoi */
    });

    /* ================= LE PARCOURS EN TROIS ÉTAPES (30/11/2026) =================
       Mickael : « je trouve le formulaire très long par rapport au rdv [...] une
       page moderne, ergonomique, interactive et dynamique ».
       Une étape à l'écran, un bandeau qui rappelle ce qui est déjà choisi.
       ============================================================================ */
    const etapes = Array.from(form.querySelectorAll('.rdv-etape'));
    const jalons = Array.from(document.querySelectorAll('#rdv-jalons .rdv-jalon'));
    let etapeVue = 1;
    let etapeAtteinte = 1;   /* la plus loin où l'on soit allé, jamais en arrière */

    /* Ce qui manque pour quitter une étape, ou '' si l'on peut avancer.
       ⚠ ON N'ANNONCE QU'UN MANQUE À LA FOIS : trois reproches d'un coup se
       lisent comme un refus, un seul se lit comme une indication. */
    function manquePour(n) {
      if (n === 1) {
        if (!projetChoisi) return 'Choisissez votre projet pour continuer.';
        if (estCandidature(projetChoisi)) {
          if (!choixSituation()) return 'Indiquez votre situation aujourd’hui.';
          if (!choixExperience()) return 'Indiquez votre expérience du courtage.';
        }
        if (estPartenaire(projetChoisi) && !choixActivite()) {
          return 'Indiquez votre activité.';
        }
        return '';
      }
      if (n === 2) {
        if (!etat.jour) return 'Choisissez un jour.';
        if (etat.heure === null) return 'Choisissez un horaire.';
        return '';
      }
      return '';
    }

    /* `sansFocus` : au tout premier affichage. Poser le focus sur le titre
       dès l'arrivée sur la page y dessine un anneau de mise au point, comme si
       l'on venait de tabuler dessus. */
    function vaEtape(n, enArriere, sansFocus) {
      etapeVue = n;
      if (n > etapeAtteinte) etapeAtteinte = n;
      const resumeBoite = document.getElementById('rdv-resume');
      if (resumeBoite) resumeBoite.classList.toggle('avant-le-format', etapeAtteinte < 2);
      form.classList.toggle('va-en-arriere', !!enArriere);
      etapes.forEach((e) => e.classList.toggle('est-vue', Number(e.dataset.etape) === n));
      jalons.forEach((j) => {
        const k = Number(j.dataset.jalon);
        j.classList.toggle('est-vue', k === n);
        j.classList.toggle('est-faite', k < n);
        const b = j.querySelector('button');
        if (b) b.setAttribute('aria-current', k === n ? 'step' : 'false');
      });
      statusEl.textContent = '';
      /* ⚠ LE FOCUS SUIT L'ÉTAPE. Sans cela, qui navigue au clavier reste sur
         le bouton « Continuer » d'un bloc devenu invisible, et le lecteur
         d'écran n'annonce jamais la nouvelle question. */
      const titre = etapes[n - 1] && etapes[n - 1].querySelector('.rdv-etape-titre');
      if (titre && !sansFocus) titre.focus({ preventScroll: true });
      const carte = document.querySelector('.rdv-carte');
      if (carte) {
        const haut = carte.getBoundingClientRect().top + window.scrollY - 90;
        if (window.scrollY > haut) window.scrollTo({ top: haut, behavior: 'smooth' });
      }
    }

    form.addEventListener('click', (ev) => {
      const avance = ev.target.closest('.rdv-suivant');
      const recule = ev.target.closest('.rdv-retour');
      if (avance) {
        const souci = manquePour(etapeVue);
        if (souci) { statusEl.textContent = souci; return; }
        vaEtape(Number(avance.dataset.va), false);
      } else if (recule) {
        vaEtape(Number(recule.dataset.va), true);
      }
    });

    /* ⚠ UN JALON DÉJÀ FRANCHI SE RECLIQUE, PAS LES AUTRES. Sauter en avant
       mènerait à l'envoi sans projet ni créneau. */
    jalons.forEach((j) => {
      const b = j.querySelector('button');
      if (!b) return;
      b.addEventListener('click', () => {
        const k = Number(j.dataset.jalon);
        if (k < etapeVue) vaEtape(k, true);
      });
    });

    /* ⚠ CHOISIR UN HORAIRE FAIT AVANCER TOUT SEUL : c'est le dernier choix de
       l'étape, et rester devant une grille déjà répondue donne l'impression que
       le clic n'a pas pris. On laisse une demi-seconde pour que le créneau
       choisi se voie avant de tourner la page. */
    const slotsBoite = document.getElementById('rdv-slots');
    if (slotsBoite) {
      slotsBoite.addEventListener('click', (ev) => {
        if (!ev.target.closest('.rdv-slot')) return;
        setTimeout(() => {
          if (etapeVue === 2 && !manquePour(2)) vaEtape(3, false);
        }, 480);
      });
    }

    /* ⚠ LE BANDEAU S'ALLUME QUAND UNE VALEUR CHANGE. On l'observe au lieu de
       modifier `majRecap()`, qui n'a pas à connaître la décoration. */
    const resume = document.getElementById('rdv-resume');
    if (resume && window.MutationObserver) {
      new MutationObserver((mutations) => {
        mutations.forEach((m) => {
          const cible = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          const val = cible && cible.closest && cible.closest('.rs-val');
          if (!val) return;
          val.classList.remove('vient-de-changer');
          void val.offsetWidth;           /* on redemarre l'animation */
          val.classList.add('vient-de-changer');
        });
      }).observe(resume, { childList: true, characterData: true, subtree: true });
    }

    vaEtape(1, false, true);   /* au chargement : pas de focus, donc pas d'anneau */

    dessineJours();
    dessineCreneaux();
    majRecap();
    chargeDisponibilites();
  })();

  // ---------- Simulateur express du hero ----------
  (() => {
  const hFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const hEls = {
    montant: document.getElementById('h-montant'),
    duree: document.getElementById('h-duree'),
    taux: document.getElementById('h-taux'),
    mv: document.getElementById('h-montant-v'),
    dv: document.getElementById('h-duree-v'),
    tv: document.getElementById('h-taux-v'),
    out: document.getElementById('h-mens'),
  };
  if (!hEls.montant) return;   // ce simulateur n'existe que sur l'accueil
  function heroRecompute() {
    const P = +hEls.montant.value;
    const n = +hEls.duree.value * 12;
    const r = (+hEls.taux.value / 100) / 12;
    const mens = r === 0 ? P / n : P * (r / (1 - Math.pow(1 + r, -n)));
    hEls.mv.textContent = hFmt.format(P) + ' €';
    hEls.dv.textContent = hEls.duree.value + ' ans';
    hEls.tv.textContent = (+hEls.taux.value).toFixed(2).replace('.', ',') + ' %';
    hEls.out.textContent = hFmt.format(Math.round(mens));
  }
  ['montant', 'duree', 'taux'].forEach(k => hEls[k].addEventListener('input', heroRecompute));
  heroRecompute();
  })();

  /* ---------- L’ONGLET REGROUPEMENT DU HERO (25/11/2026) ----------
     Mickael : « je voudrais mettre le simulateur du regroupement de
     crédits » dans le hero.

     ⚠ LES MÊMES RÈGLES QUE LE VRAI SIMULATEUR, À LA LETTRE, sans quoi les
     deux écrans se contrediraient — un reproche déjà fait, et justifié :
       • fourchette de taux, jamais un chiffre unique ;
       • les DEUX bornes à la même durée, la plus longue praticable, pour
         que la fourchette ne parle que du taux ;
       • hors frais : le barème de frais de l’agence n’est pas connu, et
         l’inventer gonflerait la mensualité d’un chiffre qui n’est pas le
         sien. La note sous la carte le dit.

     ⚠ LES QUATRE NOMBRES CI-DESSOUS SONT COPIÉS DE `BAREME.FOURCHETTE` DU
     MOTEUR (`simulateur-regroupement/moteur.js`). Le hero est servi par
     `index.html`, le simulateur par ses propres modules : ils ne peuvent
     pas partager le fichier. Si Mickael donne ses vrais taux, ils sont à
     changer AUX DEUX ENDROITS. C’est le seul endroit du site où un même
     chiffre vit en double, et c’est assumé — mais écrit.
     ⚠ ET C’EST LA FOURCHETTE « SANS GARANTIE » : le hero ne sait pas si le
     visiteur est propriétaire ni s’il rachète un prêt immobilier, les deux
     conditions qui font basculer l’opération en hypothécaire. On prend
     donc la fourchette la plus chère des deux : le simulateur complet
     pourra annoncer mieux, jamais pire. */
  (() => {
  /* ⚠ CES TROIS NOMBRES SONT CEUX DE `BAREME` DANS
     `simulateur-regroupement/moteur.js`. `generer-site.py` LES RELIT
     LÀ-BAS ET REFUSE DE CONSTRUIRE LE SITE S’ILS DIVERGENT : le
     commentaire écrit ici le 25/11 n’avait rien empêché — le barème a
     changé le lendemain (un seul taux au lieu d’une fourchette, 10 ans au
     lieu de 15, des frais) et le hero a annoncé toute une nuit ce que la
     page d’à côté démentait. Un commentaire informe, il ne bloque pas. */
  const TAUX = 0.0630, DUREE_ANS = 10, FRAIS = 0.03;
  const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const eur = (v) => fmt.format(Math.round(v)) + ' €';
  const els = {
    dette: document.getElementById('h-dette'),
    mensu: document.getElementById('h-mensu'),
    dv: document.getElementById('h-dette-v'),
    mv: document.getElementById('h-mensu-v'),
    out: document.getElementById('h-regr-mens'),
    gain: document.getElementById('h-regr-gain'),
  };
  if (!els.dette) return;   // cet onglet n’existe que sur l’accueil

  /* La même formule que `mensualite()` du moteur, cas à taux zéro compris. */
  const mensualite = (capital, taux, mois) => {
    if (!(capital > 0) || !(mois > 0)) return 0;
    const i = taux / 12;
    return i === 0 ? capital / mois : (capital * i) / (1 - Math.pow(1 + i, -mois));
  };

  function recalcule() {
    const capital = +els.dette.value;
    const actuelle = +els.mensu.value;
    const mois = DUREE_ANS * 12;
    /* ⚠ LES FRAIS S’AJOUTENT AU CAPITAL, comme le fait `montantFinance()`
       du moteur : ils sont financés, pas payés à part. Les oublier
       annoncerait une mensualité plus basse qu’elle ne sera. */
    const nouvelle = Math.round(mensualite(capital * (1 + FRAIS), TAUX, mois));

    els.dv.textContent = eur(capital);
    els.mv.textContent = eur(actuelle);
    els.out.textContent = eur(nouvelle);

    /* ⚠ ON N’ANNONCE UN GAIN QUE S’IL EN EST UN. Avec un petit capital et
       une mensualité actuelle faible, le regroupement coûte plus cher par
       mois qu’aujourd’hui : afficher « soit -62 € de moins » serait
       absurde, et prétendre à un allègement serait faux. On le dit. */
    const gain = actuelle - nouvelle;
    if (gain > 0) {
      els.gain.textContent = 'soit ' + eur(gain) + ' de moins par mois, −'
        + Math.round(gain / actuelle * 100) + ' %';
    } else {
      els.gain.textContent = 'sur cette durée, l’opération n’allège pas votre mensualité';
    }
    /* ⚠ LA PASTILLE DE L’ONGLET SUIT LA MÊME RÈGLE : pas de gain, pas de
       pastille. Elle reprend le chiffre de la phrase ci-dessus, jamais un
       autre calcul. */
    const pastille = document.getElementById('h-ong-gain');
    if (pastille) {
      pastille.hidden = !(gain > 0);
      pastille.textContent = gain > 0 ? '−' + eur(gain) : '';
    }
  }
  ['dette', 'mensu'].forEach((k) => els[k].addEventListener('input', recalcule));
  recalcule();

  /* ---- la bascule entre les deux onglets ---- */
  const onglets = [
    [document.getElementById('h-ong-achat'), document.getElementById('h-vol-achat')],
    [document.getElementById('h-ong-regr'),  document.getElementById('h-vol-regr')],
  ];
  function montrer(choisi) {
    onglets.forEach(([bouton, volet]) => {
      const actif = bouton === choisi;
      bouton.setAttribute('aria-selected', String(actif));
      /* Un seul onglet dans le parcours au clavier : les flèches servent à
         passer de l’un à l’autre, comme l’attend un jeu d’onglets. */
      bouton.tabIndex = actif ? 0 : -1;
      volet.hidden = !actif;
    });
  }
  onglets.forEach(([bouton]) => bouton.addEventListener('click', () => montrer(bouton)));
  onglets.forEach(([bouton], n) => bouton.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const suivant = onglets[(n + (e.key === 'ArrowRight' ? 1 : onglets.length - 1)) % onglets.length][0];
    montrer(suivant);
    suivant.focus();
  }));

  /* ---- les deux portes du hero (26/11/2026) ----
     Chaque porte ouvre son onglet. Sur téléphone, la carte est sous le
     texte : on la fait venir à l’écran, sinon le clic semble sans effet. */
  const carte = document.getElementById('hero-sim');
  const portes = document.querySelectorAll('.hero-porte[data-onglet]');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  portes.forEach((porte) => porte.addEventListener('click', () => {
    const cle = porte.dataset.onglet;
    montrer(onglets[cle === 'regr' ? 1 : 0][0]);
    portes.forEach((p) => p.classList.toggle('is-on', p === porte));
    if (!reduit) {
      carte.classList.remove('is-flash');
      void carte.offsetWidth;
      carte.classList.add('is-flash');
    }
    if (matchMedia('(max-width: 980px)').matches) {
      carte.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'center' });
    }
  }));
  })();

  // ---------- Simulateur complet ----------
  (() => {
  const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const fmtEur = (v) => fmt.format(Math.round(v)) + ' €';
  const els = {
    montant: document.getElementById('montant'),
    duree: document.getElementById('duree'),
    taux: document.getElementById('taux'),
    assur: document.getElementById('assur'),
    apport: document.getElementById('apport'),
    mv: document.getElementById('montant-v'),
    dv: document.getElementById('duree-v'),
    tv: document.getElementById('taux-v'),
    av: document.getElementById('assur-v'),
    apv: document.getElementById('apport-v'),
    rMens: document.getElementById('r-mens'),
    rCred: document.getElementById('r-cred'),
    rAss: document.getElementById('r-ass'),
    rCout: document.getElementById('r-cout'),
    rInt: document.getElementById('r-int'),
    rCassur: document.getElementById('r-cassur'),
    rBien: document.getElementById('r-bien'),
  };
  if (!els.montant) return;   // ce simulateur n'existe que sur sa page
  function recompute() {
    const P = +els.montant.value;
    const years = +els.duree.value;
    const annualRate = +els.taux.value / 100;
    const insurRate = +els.assur.value / 100;
    const apport = +els.apport.value;
    const n = years * 12;
    const r = annualRate / 12;
    let mensCredit;
    if (r === 0) mensCredit = P / n;
    else mensCredit = P * (r / (1 - Math.pow(1 + r, -n)));
    const mensAssur = (P * insurRate) / 12;
    const mensTotal = mensCredit + mensAssur;
    const coutInt = mensCredit * n - P;
    const coutAssur = mensAssur * n;
    const coutTotal = coutInt + coutAssur;

    els.mv.textContent = fmtEur(P);
    els.dv.textContent = years + ' an' + (years > 1 ? 's' : '');
    els.tv.textContent = (+els.taux.value).toFixed(2).replace('.', ',') + ' %';
    els.av.textContent = (+els.assur.value).toFixed(2).replace('.', ',') + ' %';
    els.apv.textContent = fmtEur(apport);

    els.rMens.textContent = fmt.format(Math.round(mensTotal));
    els.rCred.textContent = fmtEur(mensCredit);
    els.rAss.textContent = fmtEur(mensAssur);
    els.rCout.textContent = fmtEur(coutTotal);
    els.rInt.textContent = fmtEur(coutInt);
    els.rCassur.textContent = fmtEur(coutAssur);
    els.rBien.textContent = fmtEur(P + apport);
  }
  ['montant', 'duree', 'taux', 'assur', 'apport'].forEach(k => {
    els[k].addEventListener('input', recompute);
  });
  recompute();
  })();

