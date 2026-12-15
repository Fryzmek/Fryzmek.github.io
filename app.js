(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cfg = null, selected = null, trialMode = false;

  function money(minor, cur) {
    var v = (minor / 100).toLocaleString('pl-PL', { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 });
    return v + ' ' + (cur || 'pln').toUpperCase().replace('PLN', 'zł');
  }

  function planCard(p, best) {
    var per = p.permanent ? 'jednorazowo' : (p.days >= 300 ? '/ rok' : '/ miesiąc');
    var el = document.createElement('div');
    el.className = 'plan' + (best ? ' best' : '');
    el.innerHTML =
      (best ? '<span class="badge">NAJLEPSZY WYBÓR</span>' : '') +
      '<h3></h3><div class="price"></div><p></p>' +
      '<ul><li>Baterie urządzeń + zasobnik</li><li>Sterowniki jednym kliknięciem</li><li>Duplikaty i rejestr z kopią</li><li>Aktualizacje i pomoc e-mail</li></ul>' +
      '<button class="btn' + (best ? '' : ' ghost') + '" type="button">Wybierz plan</button>' +
      ((cfg && cfg.cardTrial && !p.permanent) ? '<button class="btn ghost trialbtn" type="button" style="margin-top:10px">Wypróbuj ' + cfg.trialDays + ' dni za 0 zł</button>' : '');
    el.querySelector('h3').textContent = p.title;
    el.querySelector('.price').innerHTML = money(p.priceMinor, p.currency) + ' <small>' + per + '</small>';
    el.querySelector('p').textContent = p.blurb;
    el.querySelector('button').addEventListener('click', function () { openModal(p, false); });
    var tb = el.querySelector('.trialbtn'); if (tb) tb.addEventListener('click', function () { openModal(p, true); });
    return el;
  }

  function openModal(p, trial) {
    selected = p; trialMode = !!trial;
    $('mTitle').textContent = trial ? 'Próba ' + cfg.trialDays + ' dni · ' + p.title : p.title;
    var per = p.days >= 300 ? 'rok' : 'miesiąc';
    $('mSum').textContent = trial
      ? 'Dziś płacisz 0 zł. Po ' + cfg.trialDays + ' dniach karta zostanie obciążona kwotą ' + money(p.priceMinor, p.currency) + ' za ' + per + ' i subskrypcja odnawia się automatycznie. Anulujesz w dowolnej chwili przed końcem próby - nic nie zapłacisz.'
      : 'Do zapłaty: ' + money(p.priceMinor, p.currency);
    $('promo').parentNode && ($('promo').style.display = trial ? 'none' : '');
    $('pay').textContent = trial ? 'Podaj kartę i zacznij próbę' : 'Przejdź do płatności';
    $('err').textContent = '';
    $('modal').classList.add('open');
    setTimeout(function () { $('email').focus(); }, 30);
  }
  function closeModal() { $('modal').classList.remove('open'); }

  // licznik pobran: pobrania ze strony + pobrania plikow z wydan na GitHubie
  async function loadDownloadCount() {
    var total = 0, ok = false;
    try { var r = await fetch('/api/public/downloads'); var j = await r.json(); total += j.count || 0; ok = true; } catch (e) { }
    try {
      var g = await fetch('https://api.github.com/repos/Fryzmek/Sweeply/releases?per_page=30');
      if (g.ok) {
        (await g.json()).forEach(function (rel) { (rel.assets || []).forEach(function (a) { if (/\.(exe|zip)$/i.test(a.name)) total += a.download_count || 0; }); });
        ok = true;
      }
    } catch (e) { }
    if (ok && total > 0) { $('dlCountNum').textContent = total.toLocaleString('pl-PL'); $('dlCount').style.display = ''; }
  }

  async function load() {
    $('yr').textContent = new Date().getFullYear();
    loadDownloadCount();
    try {
      var r = await fetch('/api/public/config');
      cfg = await r.json();
    } catch (e) {
      $('plans').textContent = 'Zakup Sweeply Plus nie jest tu jeszcze dostępny. Wersję podstawową pobierzesz za darmo przyciskiem na górze strony.'; $('mail').style.display='none'; var hs=document.querySelectorAll('a[href="#cennik"]'); for (var i=0;i<hs.length;i++){ if(hs[i].classList.contains('sm')) hs[i].style.display='none'; }
      return;
    }
    var box = $('plans'); box.innerHTML = '';
    cfg.plans.forEach(function (p, i) { box.appendChild(planCard(p, cfg.plans.length > 1 && i === 1)); });
    $('mail').href = 'mailto:' + cfg.supportEmail; $('mail').textContent = cfg.supportEmail;
    $('payInfo').textContent = cfg.paymentMode === 'stripe'
      ? 'Płatność kartą, BLIK i Apple/Google Pay przez Stripe. Klucz pojawi się na stronie i przyjdzie e-mailem.'
      : cfg.manualInfo;
    if (!cfg.downloadAvailable) { $('dlBtn').textContent = 'Wkrótce do pobrania'; $('dlBtn').removeAttribute('href'); $('dlBtn').style.opacity = .7; }
    if (location.search.indexOf('anulowano') > -1) location.hash = '#cennik';
    if (cfg.cardTrial) { var h = document.getElementById('trialHero'); if (h) h.style.display = ''; }
    if (location.search.indexOf('trial=1') > -1 && cfg.cardTrial) {
      var first = cfg.plans.filter(function (x) { return !x.permanent; })[0];
      if (first) openModal(first, true);
    }
  }

  $('promo').addEventListener('change', async function () {
    var v = $('promo').value.trim(); var m = $('promoMsg'); m.textContent = '';
    if (!v) return;
    try {
      var r = await fetch('/api/promo/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: v }) });
      var d = await r.json();
      m.textContent = d.valid ? 'Kod przyjęty: -' + d.percent + '% (naliczone przy zamówieniu).' : 'Ten kod jest nieprawidłowy lub wygasł.';
    } catch (e) { }
  });
  $('cancel').addEventListener('click', closeModal);
  $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  $('orderForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var email = $('email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('err').textContent = 'Podaj poprawny adres e-mail.'; return; }
    if (!$('terms').checked) { $('err').textContent = 'Zaakceptuj regulamin i politykę prywatności.'; return; }
    $('pay').disabled = true; $('pay').textContent = 'Chwileczkę…'; $('err').textContent = '';
    try {
      var r = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selected.id, email: email, acceptTerms: true, promo: $('promo').value.trim(), trial: trialMode })
      });
      var d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Nie udało się złożyć zamówienia.');
      location.href = d.url;
    } catch (ex) {
      $('err').textContent = ex.message;
      $('pay').disabled = false; $('pay').textContent = trialMode ? 'Podaj kartę i zacznij próbę' : 'Przejdź do płatności';
    }
  });

  load();
})();
