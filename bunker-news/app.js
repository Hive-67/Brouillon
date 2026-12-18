(function () {
  'use strict';

  // Les flux publics des éditeurs. Chacun est lu séparément : si l'un tombe, les autres restent.
  var SOURCES = [
    { nom: 'jeuxvideo.com', url: 'https://www.jeuxvideo.com/rss/rss.xml' },
    { nom: 'GamerGen', url: 'https://gamergen.com/rss' },
    { nom: 'Gameblog', url: 'https://www.gameblog.fr/rssmap/rss_all.xml' },
    { nom: 'IGN France', url: 'https://fr.ign.com/feed.xml' },
    { nom: 'JeuxActu', url: 'https://www.jeuxactu.com/rss/ja.rss' },
    { nom: 'ActuGaming', url: 'https://www.actugaming.net/feed/' }
  ];

  var RSS2JSON = 'https://api.rss2json.com/v1/api.json?rss_url=';
  var ALLORIGINS = 'https://api.allorigins.win/raw?url=';
  var CLE_CACHE = 'bunker-news-cache-v1';
  var CLE_SAUVES = 'bunker-news-sauves-v1';
  var PAR_PAGE = 24;
  var MAX_ARTICLES = 150;

  var FILTRES = {
    pc: /\b(pc|steam|windows|epic games|nvidia|geforce|radeon|amd)\b/i,
    playstation: /(playstation|\bps5\b|\bps4\b|\bps vr|\bpsn\b|sony)/i,
    xbox: /(xbox|game pass|microsoft)/i,
    switch: /(switch|nintendo|zelda|mario|pok[eé]mon)/i,
    destiny: /(destiny|bungie)/i
  };
  var TITRES = {
    tout: ['À la une', 'Les <dernières> news'],
    pc: ['Sur PC', 'Les news <PC>'],
    playstation: ['Sur PlayStation', 'Les news <PlayStation>'],
    xbox: ['Sur Xbox', 'Les news <Xbox>'],
    switch: ['Chez Nintendo', 'Les news <Nintendo>'],
    destiny: ['Gardiens', 'Les news <Destiny 2>']
  };

  var etat = {
    articles: [],
    sourcesOk: 0,
    filtre: 'tout',
    recherche: '',
    vue: 'fil',
    affiches: PAR_PAGE,
    sauves: {},
    majA: 0,
    chargement: false,
    horsLigne: false
  };

  var $ = function (s) { return document.querySelector(s); };
  var liste = $('[data-liste]');
  var message = $('[data-message]');
  var boutonPlus = $('[data-plus]');

  /* ---------- Mémoire du navigateur (légère, jamais bloquante) ---------- */
  function lire(cle, defaut) {
    try { var v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (e) { return defaut; }
  }
  function ecrire(cle, val) {
    try { localStorage.setItem(cle, JSON.stringify(val)); } catch (e) { /* plein ou bloqué : on continue */ }
  }

  /* ---------- Petits outils ---------- */
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function html2doc(h) { return new DOMParser().parseFromString(h || '', 'text/html'); }
  function texte(h, max) {
    var t = (html2doc(h).body.textContent || '').replace(/\s+/g, ' ').trim();
    if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
    return t;
  }
  function urlSure(u, forcerHttps) {
    try {
      var x = new URL(u);
      if (x.protocol !== 'https:' && x.protocol !== 'http:') return '';
      if (forcerHttps) x.protocol = 'https:';
      return x.href;
    } catch (e) { return ''; }
  }
  function dateDe(s) {
    if (!s) return 0;
    var v = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
    var d = Date.parse(v);
    return isNaN(d) ? 0 : d;
  }
  function ilYa(ms) {
    if (!ms) return '';
    var s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return "à l'instant";
    var m = Math.round(s / 60);
    if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    var j = Math.round(h / 24);
    if (j < 7) return 'il y a ' + j + ' j';
    return new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
  function el(tag, attrs, enfants) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (enfants || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  /* ---------- Lecture des flux ---------- */
  function recup(url, type) {
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, 12000);
    return fetch(url, { signal: c.signal }).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error('http');
      return type === 'json' ? r.json() : r.text();
    }, function (e) { clearTimeout(t); throw e; });
  }

  function article(src, titre, lien, date, resume, image) {
    var l = urlSure(lien);
    var t = texte(titre, 200);
    if (!l || !t) return null;
    return { t: t, l: l, d: date || 0, r: texte(resume, 240), i: urlSure(image, true), s: src };
  }

  function viaRss2json(s) {
    return recup(RSS2JSON + encodeURIComponent(s.url), 'json').then(function (j) {
      if (!j || j.status !== 'ok' || !j.items || !j.items.length) throw new Error('vide');
      return j.items.map(function (it) {
        var img = it.thumbnail || (it.enclosure && it.enclosure.link) || '';
        if (!img) { var i = html2doc(it.content || it.description).querySelector('img'); img = i ? i.getAttribute('src') : ''; }
        return article(s.nom, it.title, it.link, dateDe(it.pubDate), it.description || it.content, img);
      });
    });
  }

  function viaAllOrigins(s) {
    return recup(ALLORIGINS + encodeURIComponent(s.url), 'text').then(function (x) {
      var doc = new DOMParser().parseFromString(x, 'text/xml');
      var items = doc.querySelectorAll('item, entry');
      if (!items.length) throw new Error('vide');
      return Array.prototype.map.call(items, function (it) {
        var get = function (n) { var e = it.getElementsByTagName(n)[0]; return e ? e.textContent : ''; };
        var lienEl = it.getElementsByTagName('link')[0];
        var lien = lienEl ? (lienEl.getAttribute('href') || lienEl.textContent) : '';
        var desc = get('description') || get('summary') || get('content:encoded') || get('content');
        var img = '';
        var enc = it.getElementsByTagName('enclosure')[0];
        var med = it.getElementsByTagName('media:content')[0] || it.getElementsByTagName('media:thumbnail')[0];
        if (enc && /image/.test(enc.getAttribute('type') || 'image')) img = enc.getAttribute('url');
        if (!img && med) img = med.getAttribute('url');
        if (!img) { var i = html2doc(get('content:encoded') || desc).querySelector('img'); img = i ? i.getAttribute('src') : ''; }
        var date = dateDe(get('pubDate') || get('dc:date') || get('published') || get('updated'));
        return article(s.nom, get('title'), lien.trim(), date, desc, img);
      });
    });
  }

  function chargerSource(s) {
    return viaRss2json(s).catch(function () { return viaAllOrigins(s); }).then(function (liste) {
      return { ok: true, items: liste.filter(Boolean) };
    }, function () { return { ok: false, items: [] }; });
  }

  function actualiser() {
    if (etat.chargement) return;
    etat.chargement = true;
    voyant('charge', 'Chargement');
    Promise.all(SOURCES.map(chargerSource)).then(function (res) {
      var vus = {};
      var tous = [];
      var ok = 0;
      res.forEach(function (r) {
        if (r.ok && r.items.length) ok++;
        r.items.forEach(function (a) { if (!vus[a.l]) { vus[a.l] = 1; tous.push(a); } });
      });
      etat.chargement = false;
      if (!tous.length) {
        etat.horsLigne = true;
        voyant('panne', 'Hors ligne');
        afficherMessage(etat.articles.length
          ? "Impossible d'actualiser pour l'instant. Tu vois les dernières news enregistrées."
          : "Aucune source n'a répondu. Vérifie ta connexion, puis relance.", true);
        majPouls();
        rendre();
        return;
      }
      tous.sort(function (a, b) { return b.d - a.d; });
      etat.articles = tous.slice(0, MAX_ARTICLES);
      etat.sourcesOk = ok;
      etat.majA = Date.now();
      etat.horsLigne = false;
      etat.affiches = PAR_PAGE;
      ecrire(CLE_CACHE, { majA: etat.majA, sourcesOk: ok, articles: etat.articles });
      afficherMessage('', false);
      voyant('ok', 'À jour');
      majPouls();
      rendre();
    });
  }

  /* ---------- Affichage ---------- */
  function voyant(valeur, mot) {
    var e = $('[data-pouls-etat]');
    e.setAttribute('data-etat', valeur);
    e.textContent = mot;
  }
  function afficherMessage(txt, avecBouton) {
    message.replaceChildren();
    if (!txt) { message.hidden = true; return; }
    message.appendChild(el('p', { text: txt }));
    if (avecBouton) {
      var b = el('button', { class: 'bouton', type: 'button', text: 'Réessayer' });
      b.addEventListener('click', actualiser);
      message.appendChild(b);
    }
    message.hidden = false;
  }
  function majPouls() {
    var jour = etat.articles.filter(function (a) { return a.d && Date.now() - a.d < 864e5; }).length;
    var set = function (k, v) { var n = $('[data-pouls="' + k + '"]'); if (n) n.textContent = v; };
    set('articles', etat.articles.length);
    set('sources', etat.sourcesOk + '/' + SOURCES.length);
    set('jour', jour);
    set('sauves', Object.keys(etat.sauves).length);
    var d = $('[data-pouls-dernier]');
    d.textContent = etat.majA
      ? 'Mis à jour à ' + new Date(etat.majA).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '';
  }

  function visibles() {
    var base = etat.vue === 'sauves'
      ? Object.keys(etat.sauves).map(function (k) { return etat.sauves[k]; }).sort(function (a, b) { return b.d - a.d; })
      : etat.articles;
    var f = FILTRES[etat.filtre];
    var q = norm(etat.recherche).trim();
    return base.filter(function (a) {
      var tx = a.t + ' ' + a.r;
      if (f && !f.test(tx)) return false;
      if (q && norm(tx + ' ' + a.s).indexOf(q) === -1) return false;
      return true;
    });
  }

  function titreDeSection() {
    var et = $('[data-titre-etiquette]');
    var ti = $('[data-titre]');
    var t = etat.vue === 'sauves' ? ['Ta pile', 'À lire <plus tard>'] : TITRES[etat.filtre];
    et.textContent = t[0];
    ti.replaceChildren();
    t[1].split(/(<[^>]+>)/).forEach(function (p) {
      if (!p) return;
      if (p.charAt(0) === '<') ti.appendChild(el('span', { class: 'accentue', text: p.slice(1, -1) }));
      else ti.appendChild(document.createTextNode(p));
    });
  }

  function carte(a) {
    var sauve = !!etat.sauves[a.l];
    var corps = el('div', { class: 'carte__corps' }, [
      el('p', { class: 'carte__meta' }, [
        el('span', { class: 'carte__source', text: a.s }),
        el('span', { class: 'carte__date', text: ilYa(a.d) })
      ]),
      el('h3', { class: 'carte__titre' }, [
        el('a', { href: a.l, target: '_blank', rel: 'noopener noreferrer', text: a.t })
      ]),
      a.r ? el('p', { class: 'carte__resume', text: a.r }) : null
    ]);
    var lire = el('a', { class: 'bouton', href: a.l, target: '_blank', rel: 'noopener noreferrer', text: 'Lire' });
    var garder = el('button', { class: 'bouton bouton--plat', type: 'button', 'aria-pressed': String(sauve), text: sauve ? 'Gardé' : 'Plus tard' });
    garder.addEventListener('click', function () { basculer(a); });
    corps.appendChild(el('div', { class: 'carte__actions' }, [lire, garder]));

    var c = el('article', { class: 'carte' });
    if (a.i) {
      var img = el('img', { src: a.i, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
      var lien = el('a', { class: 'carte__image', href: a.l, target: '_blank', rel: 'noopener noreferrer', tabindex: '-1', 'aria-hidden': 'true' }, [img]);
      img.addEventListener('error', function () { lien.remove(); });
      c.appendChild(lien);
    }
    c.appendChild(corps);
    return c;
  }

  function rendre() {
    titreDeSection();
    var tout = visibles();
    var page = tout.slice(0, etat.affiches);
    liste.replaceChildren.apply(liste, page.map(carte));
    boutonPlus.hidden = tout.length <= etat.affiches;
    if (!tout.length && message.hidden) {
      var vide = etat.vue === 'sauves'
        ? "Rien dans ta pile pour l'instant. Touche « Plus tard » sur un article pour le garder."
        : (etat.articles.length ? 'Aucune news ne correspond. Essaie un autre mot ou un autre sujet.' : (etat.chargement ? 'Chargement des news…' : ''));
      if (vide) { liste.appendChild(el('p', { class: 'message', text: vide })); }
    }
  }

  function basculer(a) {
    if (etat.sauves[a.l]) delete etat.sauves[a.l]; else etat.sauves[a.l] = a;
    ecrire(CLE_SAUVES, etat.sauves);
    majPouls();
    rendre();
  }

  /* ---------- Branchements ---------- */
  function marquer(groupe, attr, valeur) {
    Array.prototype.forEach.call(document.querySelectorAll(groupe), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute(attr) === valeur));
    });
  }
  document.querySelector('[data-puces]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-filtre]');
    if (!b) return;
    etat.filtre = b.getAttribute('data-filtre');
    etat.affiches = PAR_PAGE;
    marquer('[data-filtre]', 'data-filtre', etat.filtre);
    rendre();
  });
  document.addEventListener('click', function (e) {
    var v = e.target.closest('[data-vue]');
    if (!v) return;
    etat.vue = v.getAttribute('data-vue');
    etat.affiches = PAR_PAGE;
    marquer('[data-vue]', 'data-vue', etat.vue);
    rendre();
  });
  var champ = $('[data-recherche]');
  var minuteur;
  champ.addEventListener('input', function () {
    clearTimeout(minuteur);
    minuteur = setTimeout(function () { etat.recherche = champ.value; etat.affiches = PAR_PAGE; rendre(); }, 200);
  });
  boutonPlus.addEventListener('click', function () { etat.affiches += PAR_PAGE; rendre(); });
  $('[data-actualiser]').addEventListener('click', actualiser);

  /* ---------- Démarrage : on montre tout de suite les dernières news gardées ---------- */
  etat.sauves = lire(CLE_SAUVES, {}) || {};
  var cache = lire(CLE_CACHE, null);
  if (cache && cache.articles && cache.articles.length) {
    etat.articles = cache.articles;
    etat.sourcesOk = cache.sourcesOk || 0;
    etat.majA = cache.majA || 0;
  }
  majPouls();
  rendre();
  actualiser();
})();
