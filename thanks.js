(function () {
  'use strict';
  var panel = document.getElementById('panel');
  var id = new URLSearchParams(location.search).get('order') || '';
  var tries = 0;

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function render(o) {
    if (o.status === 'paid' && o.licenseKey) {
      panel.innerHTML =
        '<div style="font-size:46px">🎉</div>' + (o.recurring ? '<h1>Próba rozpoczęta!</h1>' : '<h1>Dziękujemy za zakup!</h1>') +
        '<p style="color:var(--muted)">' + esc(o.plan) + ' – Twój klucz licencyjny:</p>' +
        '<div class="keybox" id="key">' + esc(o.licenseKey) + '</div>' +
        '<button class="btn" id="copy" type="button">Kopiuj klucz</button>' +
        '<ol class="steps"><li>Pobierz i uruchom Sweeply.</li><li>Wejdź w <b>Licencja i aktywacja</b>.</li><li>Wklej klucz i kliknij <b>Aktywuj klucz</b>.</li></ol>' +
        (o.recurring ? '<p style="color:var(--muted)">Masz ' + o.trialDays + ' dni próby za 0 zł. Potem subskrypcja odnawia się automatycznie.</p>' + (o.canManage ? '<button class="btn ghost" id="manage" type="button">Zarządzaj subskrypcją / anuluj</button>' : '') : '') +
        '<p class="note">' + (o.emailSent ? 'Kopię klucza wysłaliśmy też e-mailem.' : 'Zapisz ten klucz — to jedyne miejsce, gdzie jest wyświetlany, jeśli e-mail nie dotrze.') + '</p>';
      var mg = document.getElementById('manage');
      if (mg) mg.addEventListener('click', function () {
        fetch('/api/billing/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: id }) })
          .then(function (r) { return r.json(); }).then(function (d) { if (d.url) location.href = d.url; else mg.textContent = d.error || 'Błąd'; });
      });
      document.getElementById('copy').addEventListener('click', function () {
        navigator.clipboard.writeText(o.licenseKey).then(function () { document.getElementById('copy').textContent = 'Skopiowano ✓'; });
      });
    } else if (o.status === 'cancelled') {
      panel.innerHTML = '<h1>Zamówienie anulowane</h1><p style="color:var(--muted)">Nic nie zostało pobrane. Możesz spróbować ponownie.</p><a class="btn" href="/#cennik">Wróć do cennika</a>';
    } else if (o.provider === 'manual') {
      panel.innerHTML =
        '<div style="font-size:42px">🧾</div><h1>Zamówienie przyjęte</h1>' +
        '<p style="color:var(--muted)">' + esc(o.plan) + ' · numer zamówienia:</p>' +
        '<div class="keybox" style="font-size:18px">' + esc(id) + '</div>' +
        '<p style="color:var(--muted)">' + esc(o.manualInfo || '') + '</p>' +
        '<p class="note">Ta strona sama pokaże klucz, gdy tylko potwierdzimy wpłatę. Możesz ją zostawić otwartą lub wrócić pod ten adres.</p>';
      setTimeout(poll, 8000);
    } else {
      panel.innerHTML = '<div class="spinner" role="status"></div><h1>Czekamy na potwierdzenie płatności…</h1><p style="color:var(--muted)">Zwykle trwa to kilka sekund. Nie zamykaj tej strony.</p>';
      if (tries++ < 60) setTimeout(poll, 3000);
      else panel.innerHTML += '<p class="note">Jeśli płatność została pobrana, klucz przyjdzie e-mailem. W razie problemów podaj numer zamówienia: ' + esc(id) + '</p>';
    }
  }

  function poll() {
    fetch('/api/orders/' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) throw new Error('nf');
      return r.json();
    }).then(render).catch(function () {
      panel.innerHTML = '<h1>Nie znaleziono zamówienia</h1><p style="color:var(--muted)">Sprawdź adres strony lub wróć do cennika.</p><a class="btn" href="/#cennik">Cennik</a>';
    });
  }

  if (!/^[a-f0-9]{24}$/.test(id)) { panel.innerHTML = '<h1>Brak numeru zamówienia</h1><a class="btn" href="/#cennik">Cennik</a>'; }
  else poll();
})();
