// ════════════════════════════════════════
// HINWEISLEISTE – zeigt Meldungen im Seitenstil statt Browser-Alerts
// hinweis('Text')            → neutral
// hinweis('Text', 'fehler')  → rot
// hinweis('Text', 'erfolg')  → grün
// ════════════════════════════════════════
let hinweisTimer = null;
function hinweis(text, art, dauer) {
  const el = document.getElementById('hinweis-leiste');
  const t = document.getElementById('hinweis-text');
  if (!el || !t) { alert(text); return; }
  clearTimeout(hinweisTimer);
  t.textContent = text;
  el.className = 'hinweis-leiste sichtbar' + (art ? ' ' + art : '');
  hinweisTimer = setTimeout(hinweisSchliessen, dauer || (art === 'fehler' ? 5500 : 3800));
}
function hinweisSchliessen() {
  const el = document.getElementById('hinweis-leiste');
  if (el) el.classList.remove('sichtbar');
}

// ════════════════════════════════════════
// SUPABASE – Datenbank
// ════════════════════════════════════════
const SUPABASE_URL = 'https://kvqdgcixmdnrarlaskyb.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2cWRnY2l4bWRucmFybGFza3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5NzUwMTQsImV4cCI6MjA5MTU1MTAxNH0.ngU8OG7cFC7ZWRrt0ZxlUBDIbtv-cEa-rFJbjZII2wk';
const sb = datenbank(SUPABASE_URL, SUPABASE_KEY);   // siehe datenbank.js

// ════════════════════════════════════════
// BEWERTUNGEN LESEN
// Öffentlich gelesen wird die Sicht "bewertungen_oeffentlich" (siehe
// supabase-schutz-und-meldungen.sql): ohne Löschcode-Prüfwert, ohne
// ausgeblendete Bewertungen und mit dem Eingang nur auf den Monat genau.
// Solange das Skript nicht gelaufen ist, gibt es die Sicht nicht – dann
// wird wie bisher die Tabelle gelesen.
// ════════════════════════════════════════
let bewertungsQuelle = 'bewertungen_oeffentlich';

async function bewertungenLesen(abfrage) {
  let antwort = await abfrage(sb.from(bewertungsQuelle));
  const fehlt = antwort.error && /bewertungen_oeffentlich|PGRST205|42P01|does not exist|schema cache/i
    .test((antwort.error.code || '') + ' ' + (antwort.error.message || ''));
  if (fehlt && bewertungsQuelle !== 'bewertungen') {
    bewertungsQuelle = 'bewertungen';
    antwort = await abfrage(sb.from(bewertungsQuelle));
  }
  return antwort;
}

// Geladene Bewertungen nach ID – fürs Meldeformular (Auszug anzeigen)
const geladeneBewertungen = {};

// ════════════════════════════════════════
// BEWERTUNGEN LADEN
// ════════════════════════════════════════
async function loadBewertungen(berufName) {
  const container = document.getElementById('bewertungen-liste');
  const counter = document.getElementById('bewertungen-count');
  if (!container) return;

  container.innerHTML = `<div style="color:var(--muted);font-size:.9rem;padding:1rem 0">Lade Bewertungen…</div>`;

  const { data, error } = await bewertungenLesen(q => q
    .select('*')
    .ilike('beruf_name', berufName)
    .order('created_at', { ascending: false }));

  if (error || !data?.length) {
    // Der Aufruf zum Bewerten steht schon im Kasten oben (#erstbewerter),
    // hier reicht ein ruhiger Hinweis.
    container.innerHTML = `<div style="color:var(--muted);font-size:.88rem;padding:1.25rem 0">Noch keine Erfahrungsberichte.</div>`;
    if (counter) counter.textContent = '(0)';
    resetStatistiken();
    seoBewertungen(berufName, 0);
    return;
  }

  seoBewertungen(berufName, data.length);
  if (counter) counter.textContent = `(${data.length})`;
  updateStatistiken(data);
  data.forEach(b => { geladeneBewertungen[b.id] = b; });
  container.innerHTML = data.map(b => renderBewertung(b)).join('');
}

// ════════════════════════════════════════
// STATISTIKEN – nur echte Werte, keine Platzhalter
// ════════════════════════════════════════
function setText(id, wert) {
  const el = document.getElementById(id);
  if (el) el.textContent = wert;
}

// 4 → „4,0“
const einKomma = n => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function resetStatistiken() {
  // Ohne Bewertungen: Hinweis zeigen, leere Balken verstecken
  const eb = document.getElementById('erstbewerter');
  if (eb) eb.style.display = 'block';
  const ro = document.getElementById('rating-overview');
  if (ro) ro.style.display = 'none';
  // Der Seitenkasten wiederholte sonst nur den Hinweis von oben
  const wb = document.getElementById('widget-bewerten');
  if (wb) wb.style.display = 'none';

  // Kennzahlen-Zeile ausblenden, Hinweis zeigen
  const row = document.getElementById('score-row');
  const leer = document.getElementById('score-leer');
  if (row) row.style.display = 'none';
  if (leer) leer.style.display = 'block';
  const wenige = document.getElementById('score-wenige');
  if (wenige) wenige.style.display = 'none';

  ['score-gesamt','score-empfehlung','score-erwartung','score-gehalt'].forEach(id => setText(id, '–'));
  ['val-erwartung','val-gesamt','val-empfehlung'].forEach(id => setText(id, '–'));
  ['bar-erwartung','bar-gesamt','bar-empfehlung'].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.width = '0%';
  });
  setText('gehalt-min','–'); setText('gehalt-median','–'); setText('gehalt-max','–');
  setText('gehalt-basis','Noch keine Gehaltsangaben.');
  const gw = document.getElementById('gehalt-widget'); if (gw) gw.style.display = 'none';
  const ge = document.getElementById('gehalt-extra'); if (ge) { ge.innerHTML = ''; ge.style.display = 'none'; }
  const sc = document.getElementById('skill-cloud');
  if (sc) sc.innerHTML = '<span style="font-size:.88rem;color:var(--muted)">Noch keine Angaben.</span>';
}

function updateStatistiken(data) {
  const n = data.length;
  const eb = document.getElementById('erstbewerter');
  if (eb) eb.style.display = 'none';
  const ro = document.getElementById('rating-overview');
  if (ro) ro.style.display = 'block';
  const wb = document.getElementById('widget-bewerten');
  if (wb) wb.style.display = 'block';

  // Kennzahlen-Zeile einblenden, Hinweis ausblenden
  const row = document.getElementById('score-row');
  const leer = document.getElementById('score-leer');
  if (row) row.style.display = 'flex';
  if (leer) leer.style.display = 'none';

  // Unter fünf Bewertungen kann eine einzige neue (oder gefälschte) den
  // Schnitt kräftig verschieben. Wir zeigen die Werte, sagen das aber dazu.
  const wenige = document.getElementById('score-wenige');
  if (wenige) {
    wenige.textContent = n < 5
      ? `Erst ${n} Bewertung${n === 1 ? '' : 'en'} – die Werte können sich mit jeder neuen noch deutlich ändern.`
      : '';
    wenige.style.display = n < 5 ? 'block' : 'none';
  }

  // ── Gesamtbewertung ──
  const avgGesamt = data.reduce((s,b) => s + (b.bewertung_gesamt||0), 0) / n;
  setText('score-gesamt', einKomma(avgGesamt));
  setText('val-gesamt', einKomma(avgGesamt));
  const bg = document.getElementById('bar-gesamt');
  if (bg) bg.style.width = (avgGesamt / 5 * 100) + '%';

  // ── Weiterempfehlung ──
  const empfRate = Math.round(data.filter(b => b.weiterempfehlung).length / n * 100);
  setText('score-empfehlung', empfRate + '%');
  setText('val-empfehlung', empfRate + '%');
  const be = document.getElementById('bar-empfehlung');
  if (be) be.style.width = empfRate + '%';

  // ── Erwartung (nur Bewertungen die das angegeben haben) ──
  // Skala 1–10 (Schieberegler). Ältere Bewertungen mit 1–5 gibt es
  // nicht – die Testdaten wurden vor der Umstellung gelöscht.
  const mitErwartung = data.filter(b => b.bewertung_erwartung > 0);
  if (mitErwartung.length) {
    const avgErw = mitErwartung.reduce((s,b) => s + b.bewertung_erwartung, 0) / mitErwartung.length;
    setText('score-erwartung', einKomma(avgErw));
    setText('val-erwartung', einKomma(avgErw) + '/10');
    const bar = document.getElementById('bar-erwartung');
    if (bar) bar.style.width = (avgErw / 10 * 100) + '%';
  } else {
    setText('score-erwartung', '–');
    setText('val-erwartung', '–');
    const bar = document.getElementById('bar-erwartung');
    if (bar) bar.style.width = '0%';
  }

  // ── Gehalt ──
  const gehaelter = data.filter(b => b.gehalt_brutto > 0).map(b => b.gehalt_brutto).sort((a,b) => a-b);
  const gw = document.getElementById('gehalt-widget');
  if (gehaelter.length) {
    const min = gehaelter[0];
    const max = gehaelter[gehaelter.length - 1];
    const mid = Math.floor(gehaelter.length / 2);
    const median = gehaelter.length % 2 ? gehaelter[mid] : Math.round((gehaelter[mid-1] + gehaelter[mid]) / 2);
    const fmt = v => v.toLocaleString('de') + ' €';

    setText('score-gehalt', fmt(median));
    setText('gehalt-min', fmt(min));
    setText('gehalt-median', fmt(median));
    setText('gehalt-max', fmt(max));
    setText('gehalt-basis', `Basierend auf ${gehaelter.length} anonyme${gehaelter.length === 1 ? 'r Angabe' : 'n Angaben'}`);

    // Sidebar-Widget
    setText('w-gehalt-min', fmt(min));
    setText('w-gehalt-max', fmt(max));
    setText('w-gehalt-median', fmt(median));
    const fill = document.getElementById('w-gehalt-fill');
    if (fill) {
      const spanne = max - min;
      const pos = spanne > 0 ? ((median - min) / spanne) * 100 : 50;
      fill.style.left = Math.max(0, pos - 15) + '%';
      fill.style.width = '30%';
    }
    if (gw) gw.style.display = 'block';
  } else {
    setText('score-gehalt', '–');
    setText('gehalt-min','–'); setText('gehalt-median','–'); setText('gehalt-max','–');
    setText('gehalt-basis', 'Noch keine Gehaltsangaben.');
    if (gw) gw.style.display = 'none';
  }

  // ── Sonderzahlungen und Jahresbrutto ──
  // Jahresbrutto nur aus Bewertungen, die BEIDES angegeben haben –
  // ein Monatsgehalt ohne Angabe zu Sonderzahlungen sagt nichts übers Jahr.
  const extra = document.getElementById('gehalt-extra');
  if (extra) {
    const mitBonus = data.filter(b => b.bonus_monatsgehaelter != null);
    const jahre = data
      .filter(b => b.gehalt_brutto > 0 && b.bonus_monatsgehaelter != null)
      .map(b => b.gehalt_brutto * (12 + Number(b.bonus_monatsgehaelter)))
      .sort((a,b) => a-b);
    const median = arr => {
      const m = Math.floor(arr.length / 2);
      return arr.length % 2 ? arr[m] : (arr[m-1] + arr[m]) / 2;
    };
    const zeilen = [];
    if (mitBonus.length) {
      const bonusWerte = mitBonus.map(b => Number(b.bonus_monatsgehaelter)).sort((a,b) => a-b);
      const anteilOhne = Math.round(bonusWerte.filter(v => v === 0).length / bonusWerte.length * 100);
      zeilen.push(`<div><strong>${monatsgehaelter(median(bonusWerte))}</strong> Sonderzahlungen im Jahr (Median)`
        + (anteilOhne > 0 ? ` · ${anteilOhne} % bekommen keine` : '') + `</div>`);
    }
    if (jahre.length) {
      const j = Math.round(median(jahre) / 100) * 100;
      zeilen.push(`<div>Rund <strong>${j.toLocaleString('de-DE')} €</strong> brutto im Jahr inklusive Sonderzahlungen (Median)</div>`);
    }
    if (zeilen.length) {
      zeilen.push(`<div class="gehalt-extra-basis">${mitBonus.length} Angabe${mitBonus.length === 1 ? '' : 'n'} zu Sonderzahlungen</div>`);
      extra.innerHTML = zeilen.join('');
      extra.style.display = 'block';
    } else {
      extra.innerHTML = '';
      extra.style.display = 'none';
    }
  }

  // ── Skills-Wolke: Häufigkeit bestimmt Größe ──
  const sc = document.getElementById('skill-cloud');
  if (sc) {
    const zaehler = {};
    data.forEach(b => (b.skills || []).forEach(s => { zaehler[s] = (zaehler[s] || 0) + 1; }));
    const sortiert = Object.entries(zaehler).sort((a,b) => b[1] - a[1]).slice(0, 20);

    if (!sortiert.length) {
      sc.innerHTML = '<span style="font-size:.88rem;color:var(--muted)">Noch keine Angaben.</span>';
    } else {
      const maxAnzahl = sortiert[0][1];
      sc.innerHTML = sortiert.map(([skill, anzahl]) => {
        const anteil = anzahl / maxAnzahl;
        const klasse = anteil > 0.66 ? 'big' : anteil > 0.33 ? 'med' : '';
        return `<span class="skill-bubble ${klasse}" title="${anzahl}× genannt">${escHtml(skill)}</span>`;
      }).join('');
    }
  }
}

function renderBewertung(b) {
  const stars = '★'.repeat(b.bewertung_gesamt || 0) + '☆'.repeat(5 - (b.bewertung_gesamt || 0));
  const tags = (b.skills || []).map(s => `<span class="rc-tag">${escHtml(s)}</span>`).join('');
  // Nur Monat und Jahr: Der genaue Zeitpunkt würde zusammen mit dem
  // Pixel-Ereignis „Bewertung abgeschickt“ eine Zuordnung erleichtern.
  const datum = new Date(b.created_at).toLocaleDateString('de-DE', { month:'long', year:'numeric' });
  const empf = b.weiterempfehlung ? 'Empfohlen' : 'Nicht empfohlen';
  const verdienst = b.gehalt_brutto
    ? `Bruttogehalt: <strong>${b.gehalt_brutto.toLocaleString('de')} €</strong>`
      + (b.bonus_monatsgehaelter > 0 ? ` + ${monatsgehaelter(b.bonus_monatsgehaelter)} Sonderzahlungen` : '')
    : '';

  return `
    <div class="review-card fade-in">
      <div class="rc-top">
        <div>
          <div class="rc-stars">${stars}</div>
          <div class="rc-title">${escHtml(b.freitext || 'Bewertung')}</div>
        </div>
        <div class="rc-meta">${escHtml(b.anon_name || 'Anonym')}<br>${escHtml(b.berufsjahre || '')}<br>${datum}</div>
      </div>
      ${b.was_erwartet ? `<div class="rc-body"><strong>Erwartet:</strong> ${escHtml(b.was_erwartet)}</div>` : ''}
      ${b.alltag_vs_stelle ? `<div class="rc-body"><strong>Realität:</strong> ${escHtml(b.alltag_vs_stelle)}</div>` : ''}
      ${tags ? `<div class="rc-tags">${tags}</div>` : ''}
      <div class="rc-footer">
        <span>${[verdienst, b.region ? escHtml(b.region) : '', empf].filter(Boolean).join(' · ')}</span>
        <div style="display:flex;gap:1rem;align-items:center">
          <button class="rc-helpful" onclick="markHilfreich('${b.id}', this)">👍 ${b.hilfreich || 0} Hilfreich</button>
          <span class="rc-flag" title="Melden" role="button" tabindex="0" onclick="meldenBewertung('${b.id}')">⚑</span>
        </div>
      </div>
    </div>`;
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ════════════════════════════════════════
// BEWERTUNG SPEICHERN
// ════════════════════════════════════════
// ════════════════════════════════════════
// SICHERES SCHREIBEN über Edge Function
// (Rate Limiting + Validierung serverseitig)
// ════════════════════════════════════════
const SUBMIT_URL = SUPABASE_URL + '/functions/v1/submit';

// ── Captcha (Cloudflare Turnstile) ──
// Leer = aus. Zum Einschalten: im Cloudflare-Dashboard unter Turnstile ein
// Widget für jobinsides.de anlegen, den Site Key hier eintragen und
// veröffentlichen. ERST DANACH den Secret Key als Supabase-Secret
// TURNSTILE_SECRET setzen – sonst lehnt der Server alle Beiträge ab.
const TURNSTILE_SITEKEY = '';
const MIT_CAPTCHA = ['bewertung', 'diskussion', 'antwort'];
let captchaGeladen = null, captchaWidget = null, captchaWartet = null;

function ladeCaptcha() {
  if (captchaGeladen) return captchaGeladen;
  captchaGeladen = new Promise((fertig, fehler) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => {
      const box = document.getElementById('captcha-box');
      box.hidden = false;
      captchaWidget = window.turnstile.render(box, {
        sitekey: TURNSTILE_SITEKEY,
        execution: 'execute',
        appearance: 'interaction-only',
        language: 'de',
        callback: token => { if (captchaWartet) { captchaWartet(token); captchaWartet = null; } },
        'error-callback': () => { if (captchaWartet) { captchaWartet(null); captchaWartet = null; } }
      });
      fertig();
    };
    s.onerror = () => { captchaGeladen = null; fehler(new Error('Captcha nicht erreichbar')); };
    document.head.appendChild(s);
  });
  return captchaGeladen;
}

// Holt ein frisches Token. Ein Token gilt nur einmal, deshalb vor jedem
// Absenden zurücksetzen und neu ausführen.
async function holeCaptchaToken() {
  try { await ladeCaptcha(); } catch { return null; }
  return new Promise(fertig => {
    captchaWartet = fertig;
    try {
      window.turnstile.reset(captchaWidget);
      window.turnstile.execute(captchaWidget);
    } catch { captchaWartet = null; fertig(null); return; }
    setTimeout(() => { if (captchaWartet === fertig) { captchaWartet = null; fertig(null); } }, 60000);
  });
}

async function secureSubmit(action, data) {
  let turnstileToken;
  if (TURNSTILE_SITEKEY && MIT_CAPTCHA.includes(action)) {
    turnstileToken = await holeCaptchaToken();
    if (!turnstileToken) {
      return { ok: false, error: 'Die Sicherheitsprüfung hat nicht geklappt. Bitte lade die Seite neu und versuch es nochmal.' };
    }
  }
  try {
    const res = await fetch(SUBMIT_URL, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action,
        data,
        turnstileToken,
        website: document.getElementById('hp-website')?.value || '' // Honeypot
      }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined
    });
    return await res.json();
  } catch (err) {
    return { ok: false, error: 'Keine Verbindung. Bitte versuch es gleich nochmal.' };
  }
}

// Stufe 2: sagt, was nicht stimmt, und bringt die Stelle ins Bild. Liefert
// null, damit ergaenzungPruefen() direkt damit abbrechen kann.
function fehltNoch(text, schritt, feldId, dauer) {
  hinweis(text, 'fehler', dauer);
  const feld = document.getElementById(feldId);
  document.getElementById(schritt)?.classList.add('fehlt');
  feld?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  feld?.focus({ preventScroll: true });
  return null;
}

// Was im Pflichtteil noch fehlt, in der Reihenfolge der Seite
function offeneAngaben() {
  const empfehlung = document.querySelector('#f-empfehlung .toggle-opt.sel');
  const offen = [];
  if (!formBeruf) offen.push({
    schritt: 'schritt-1',
    text: document.getElementById('f-beruf').value.trim()
      ? 'Wähl deinen Beruf bitte aus der Liste, damit die Bewertung auf der richtigen Seite landet.'
      : 'Trag hier bitte deinen Beruf ein.'
  });
  if (!formStars.expect) offen.push({ schritt: 'schritt-2', text: 'Schieb bitte noch den Regler.' });
  if (!formStars.overall || !empfehlung) offen.push({
    schritt: 'schritt-4',
    text: formStars.overall ? 'Sag bitte noch, ob du den Beruf weiterempfiehlst.'
      : empfehlung ? 'Vergib bitte noch Sterne.'
      : 'Vergib bitte noch Sterne und sag, ob du den Beruf weiterempfiehlst.'
  });
  return offen;
}

// Nach dem ersten „Abschicken“ mit Lücken: alle offenen Schritte markieren.
// Die Meldung steht im Schritt selbst. Unten eingeblendet lag sie am Handy
// über den Antworten, und man erfuhr immer nur den ersten Fehler.
let gemahnt = false;
function offeneMarkieren() {
  const offen = gemahnt ? offeneAngaben() : [];
  document.querySelectorAll('#bewerten-kurz .schritt').forEach(karte => {
    const o = offen.find(x => x.schritt === karte.id);
    karte.classList.toggle('fehlt', !!o);
    let p = karte.querySelector('.schritt-fehler');
    if (!p) {
      if (!o) return;
      p = document.createElement('p');
      p.className = 'schritt-fehler';
      p.setAttribute('role', 'alert');
      karte.querySelector('.schritt-kopf').after(p);
    }
    if (p.textContent !== (o ? o.text : '')) p.textContent = o ? o.text : '';
  });
  return offen;
}

// Prüft Stufe 1. Liefert die fertigen Angaben oder null, wenn etwas fehlt.
async function bewertungPruefen() {
  await formBerufPruefen();
  gemahnt = true;
  const offen = offeneMarkieren();
  if (offen.length) {
    const erster = offen[0].schritt;
    // Mit Überschrift und Meldung ins Bild holen, unter Navigation und Fortschritt
    document.getElementById(erster).scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (erster === 'schritt-1' && document.getElementById('f-beruf').value.trim()) sucheFormular.abschicken();
    // Am Handy kein Fokus: Tastatur und Suchliste würden die Meldung verdrängen
    else if (!matchMedia('(pointer: coarse)').matches) document.querySelector(
      erster === 'schritt-1' ? '#f-beruf' : erster === 'schritt-2' ? '#f-erwartung'
        : formStars.overall ? '#f-empfehlung .toggle-opt' : '#stars-overall .stern'
    ).focus({ preventScroll: true });
    return null;
  }
  gemahnt = false;
  const empfehlung = document.querySelector('#f-empfehlung .toggle-opt.sel');

  // Alles Weitere fragt Stufe 2 nach dem Speichern ab (ergaenzungPruefen)
  const erwartet = document.getElementById('f-erwartet')?.value?.trim() || null;
  return {
    beruf_name: formBeruf.name,
    was_erwartet: erwartet,
    bewertung_erwartung: formStars.expect,
    bewertung_gesamt: formStars.overall,
    weiterempfehlung: empfehlung.classList.contains('yes'),
    anon_name: generateAnonName(formBeruf.name)
  };
}

// Stufe 2: liest die freiwilligen Angaben. Liefert null, wenn beim Gehalt
// etwas nicht stimmt, und ein leeres Objekt, wenn nichts ausgefüllt ist.
function ergaenzungPruefen() {
  const gehalt = gehaltLesen();
  if (document.getElementById('f-gehalt').value.trim() && !(gehalt >= GEHALT_MIN && gehalt <= GEHALT_MAX))
    return fehltNoch('Beim Gehalt stimmt etwas nicht. Gemeint ist das Brutto pro Monat, zum Beispiel 3.200.', 'schritt-3', 'f-gehalt');
  if (gehalt > GEHALT_AUFFAELLIG && gehaltBestaetigt !== gehalt) {
    gehaltBestaetigt = gehalt;   // beim zweiten Mal nicht mehr fragen
    return fehltNoch(`${gehalt.toLocaleString('de-DE')} € im Monat? Wenn das stimmt, speicher einfach nochmal.`, 'schritt-3', 'f-gehalt', 9000);
  }

  const wert = id => document.getElementById(id)?.value?.trim() || null;
  const bonus = wert('f-bonus');
  // Skills aus allen vier Gruppen einsammeln
  const skills = [...document.querySelectorAll('#page-bewerten .skill-opt.sel')].map(s => s.textContent);

  const angaben = {
    berufsjahre: wert('f-jahre'),
    region: wert('f-region'),
    alltag_vs_stelle: wert('f-alltag'),
    skills: skills.length ? skills : null,
    gehalt_brutto: gehalt,
    // Leere Auswahl heißt "keine Angabe" (null), "0" heißt "keine Sonderzahlungen"
    bonus_monatsgehaelter: bonus === null ? null : parseFloat(bonus),
    freitext: wert('f-freitext')
  };
  // Nur ausgefüllte Felder mitschicken
  Object.keys(angaben).forEach(k => { if (angaben[k] === null || Number.isNaN(angaben[k])) delete angaben[k]; });
  return angaben;
}

// Der Beruf der eben abgeschickten Bewertung – dorthin geht es danach
let zuletztBewertet = null;

async function submitBewertung() {
  // Gesperrt, solange eine Bewertung unterwegs ist. Vorher traf das aus
  // Versehen den gleichnamigen Knopf auf der Startseite: Hier war nicht zu
  // sehen, dass etwas passiert, und ein Doppelklick speicherte zweimal.
  const btn = document.getElementById('f-absenden');
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    const angaben = await bewertungPruefen();
    if (!angaben) return;

    btn.textContent = 'Wird gespeichert…';
    const result = await secureSubmit('bewertung', angaben);
    if (!result.ok) {
      hinweis(result.error || 'Das hat nicht geklappt. Bitte versuch es nochmal.', 'fehler');
      return;
    }

    // Abgeschickte Bewertung als Anzeigen-Erfolg melden (nur mit Einwilligung,
    // nur der Ereignisname, siehe einwilligung.js). Zählt schon hier, bei der
    // Kurzbewertung: Die ist gespeichert, egal ob danach noch etwas dazukommt.
    if (window.werbung) werbung.bewertungAbgeschickt();

    zuletztBewertet = formBeruf;
    ladeBewerteteBerufe();
    hinweisSchliessen();

    // Mit Löschcode weiter zu Stufe 2. Ohne Code (Datenbank-Spalte fehlt)
    // lässt sich nichts zuordnen – dann gleich der Abschluss wie früher.
    if (result.loeschcode) ergaenzungZeigen(result.loeschcode, angaben.beruf_name);
    else abschlussZeigen(null, angaben.beruf_name);
  } finally {
    btn.textContent = 'Bewertung anonym abschicken';
    btn.disabled = false;
  }
}

// ── Stufe 2: freiwillige Ergänzung ──
// Solange sie offen ist, steht hier der Löschcode der eben gespeicherten
// Bewertung. Mit ihm weist sich die Ergänzung beim Server aus.
let ergaenzung = null;

function ergaenzungZeigen(code, berufName) {
  ergaenzung = { code, beruf: berufName };
  document.getElementById('bewerten-kurz').hidden = true;
  document.getElementById('bewerten-mehr').hidden = false;
  const box = document.getElementById('mehr-code');
  if (box) { document.getElementById('mehr-code-wert').textContent = code; box.hidden = false; }
  window.scrollTo(0, 0);
}

async function submitErgaenzung() {
  const btn = document.getElementById('f-ergaenzen');
  if (btn.disabled || !ergaenzung) return;
  btn.disabled = true;
  try {
    const angaben = ergaenzungPruefen();
    if (!angaben) return;
    if (!Object.keys(angaben).length) { abschlussZeigen(ergaenzung.code, ergaenzung.beruf); return; }

    btn.textContent = 'Wird gespeichert…';
    const result = await secureSubmit('ergaenzen', { code: ergaenzung.code, ...angaben });
    if (!result.ok) {
      // Ältere Server-Fassung kennt die Aktion noch nicht
      const text = result.error === 'Unbekannte Aktion'
        ? 'Das Ergänzen klappt gerade nicht. Deine Bewertung ist aber gespeichert.'
        : (result.error || 'Das hat nicht geklappt. Bitte versuch es nochmal.');
      hinweis(text, 'fehler');
      return;
    }
    abschlussZeigen(ergaenzung.code, ergaenzung.beruf);
  } finally {
    btn.textContent = 'Ergänzung speichern';
    btn.disabled = false;
  }
}

function ergaenzungUeberspringen() {
  if (!ergaenzung) return;
  abschlussZeigen(ergaenzung.code, ergaenzung.beruf);
}

// Danke-Fenster mit Löschcode und Newsletter, danach geht es zur Berufsseite
function abschlussZeigen(code, berufName) {
  const codeBox = document.getElementById('loeschcode-box');
  if (codeBox) {
    document.getElementById('loeschcode-wert').textContent = code || '';
    codeBox.style.display = code ? 'block' : 'none';
  }
  // Berufsname ins Newsletter-Modal übernehmen
  document.querySelectorAll('.nl-beruf-name').forEach(el => el.textContent = berufName);
  window._nlBeruf = berufName;
  hinweisSchliessen();
  document.getElementById('modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  formularZuruecksetzen();
}

// Leert das Bewertungsformular nach dem Absenden
function formularZuruecksetzen() {
  ['f-erwartet','f-alltag','f-freitext','f-gehalt','f-bonus','f-jahre','f-region'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  document.querySelectorAll('#page-bewerten .skill-opt.sel, #page-bewerten .toggle-opt.sel').forEach(el => {
    el.classList.remove('sel'); el.setAttribute('aria-pressed', 'false');
  });
  document.querySelectorAll('#page-bewerten .stern').forEach(el => el.classList.remove('aktiv','vorschau','gerade'));
  document.querySelectorAll('#page-bewerten .sterne-text').forEach(el => { el.textContent = 'Tipp einen Stern an'; el.classList.remove('gesetzt'); });
  const z = document.getElementById('skill-zaehler'); if (z) z.innerHTML = '';
  const vorschau = document.getElementById('gehalt-vorschau'); if (vorschau) vorschau.textContent = '';
  gehaltBestaetigt = null;
  reglerZuruecksetzen();
  formStars.overall = 0;
  gemahnt = false;
  fortschrittAktualisieren();
  // Zurück auf Stufe 1
  ergaenzung = null;
  const kurz = document.getElementById('bewerten-kurz'); if (kurz) kurz.hidden = false;
  const mehr = document.getElementById('bewerten-mehr'); if (mehr) mehr.hidden = true;
  const code = document.getElementById('mehr-code'); if (code) code.hidden = true;
}

// ════════════════════════════════════════
// NEWSLETTER-ABO (optional, nach Bewertung)
// ════════════════════════════════════════
function modalSchliessen() {
  document.getElementById('modal').classList.remove('open');
  document.body.style.overflow = '';
  // Felder zurücksetzen
  const fb = document.getElementById('nl-feedback');
  if (fb) { fb.style.display = 'none'; }
  ['nl-bewertungen','nl-stellen'].forEach(id => { const el = document.getElementById(id); if (el) el.checked = false; });
  ['nl-email','nl-plz'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  toggleStellenFelder();
}

function closeModalToBeruf() {
  // Schon zu? Nach dem Abonnieren schließt es auch von selbst – ohne diese
  // Abfrage sprang die Seite Sekunden später nochmal um.
  if (!document.getElementById('modal').classList.contains('open')) return;
  modalSchliessen();

  const b = zuletztBewertet;
  zuletztBewertet = null;
  if (!b) { showPage('home'); return; }

  // Zur Seite des bewerteten Berufs, mit der neuen Bewertung. /bewerten wird im
  // Verlauf ersetzt: Zurück führt dorthin, wo man vorher war, und nicht ins
  // leere Formular.
  history.replaceState({ seite: 'beruf', beruf: b.name, gruppe: b.berufsgruppe, dkz: b.dkz_id },
    '', '/beruf/' + slugify(b.name));
  showBeruf(b.name, b.berufsgruppe, b.dkz_id, true);
  hinweis('Deine Bewertung ist online. Danke!', 'erfolg', 5000);
}

// Blendet die Regionsfelder ein/aus je nach Stellen-Häkchen
function toggleStellenFelder() {
  const box = document.getElementById('nl-region-felder');
  const checked = document.getElementById('nl-stellen')?.checked;
  if (box) box.style.display = checked ? 'block' : 'none';
}

async function submitNewsletter() {
  const email = document.getElementById('nl-email')?.value?.trim();
  const aboBewertungen = document.getElementById('nl-bewertungen')?.checked || false;
  const aboStellen = document.getElementById('nl-stellen')?.checked || false;
  const plz = document.getElementById('nl-plz')?.value?.trim() || null;
  const umkreis = parseInt(document.getElementById('nl-umkreis')?.value) || 50;
  const fb = document.getElementById('nl-feedback');

  function feedback(msg, ok) {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? 'var(--green)' : '#e8552d';
    fb.style.display = 'block';
  }

  if (!aboBewertungen && !aboStellen) {
    feedback('Bitte wähl mindestens eine Benachrichtigung aus.', false);
    return;
  }
  if (aboStellen && (!plz || !/^\d{5}$/.test(plz))) {
    feedback('Bitte gib eine gültige Postleitzahl ein (5 Ziffern).', false);
    document.getElementById('nl-plz')?.focus();
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    feedback('Bitte gib eine gültige E-Mail-Adresse ein.', false);
    return;
  }

  const btn = document.querySelector('#modal .modal-btn');
  if (btn) { btn.textContent = 'Wird gesendet…'; btn.disabled = true; }

  let result;
  try {
    const res = await fetch(SUPABASE_URL + '/functions/v1/newsletter', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: email.toLowerCase(),
        beruf_name: window._nlBeruf || 'Allgemein',
        abo_bewertungen: aboBewertungen,
        abo_stellen: aboStellen,
        plz: aboStellen ? plz : null,
        umkreis_km: aboStellen ? umkreis : null
      })
    });
    result = await res.json();
  } catch {
    result = { ok: false, error: 'Keine Verbindung. Bitte versuch es gleich nochmal.' };
  }

  if (btn) { btn.textContent = 'Abonnieren'; btn.disabled = false; }

  if (!result.ok) {
    feedback(result.error || 'Etwas ist schiefgelaufen.', false);
    return;
  }

  if (result.alreadyConfirmed) {
    feedback('Du bekommst für diesen Beruf schon Benachrichtigungen.', true);
    setTimeout(closeModalToBeruf, 2000);
    return;
  }

  // Die Antwort sagt bewusst nicht, ob die Adresse schon angemeldet ist –
  // sonst ließe sich für fremde Adressen abfragen, wer was abonniert hat.
  feedback('Fast geschafft – falls du für diesen Beruf noch nicht angemeldet bist, bekommst du gleich eine Mail mit Bestätigungslink.', true);
  setTimeout(closeModalToBeruf, 4000);
}

// ════════════════════════════════════════
// DISKUSSIONEN
// Anonymer Nickname wird einmalig generiert und
// im Browser gespeichert – kein Login nötig
// ════════════════════════════════════════
let nicknameErsatz = null;   // falls der Browserspeicher gesperrt ist
function getNickname(beruf) {
  let nick = nicknameErsatz;
  try { nick = localStorage.getItem('ji_nickname') || nick; } catch { /* gesperrt */ }
  if (!nick) {
    const wort = (beruf || 'Nutzer').split(/[\s\/–-]/)[0].replace(/[^a-zA-ZäöüÄÖÜß]/g,'') || 'Nutzer';
    nick = wort + '_' + (Math.floor(Math.random() * 900) + 100);
    nicknameErsatz = nick;
    try { localStorage.setItem('ji_nickname', nick); } catch { /* gesperrt */ }
  }
  return nick;
}

function zeitAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const std = Math.floor(min / 60);
  if (std < 24) return `vor ${std} Std.`;
  const tage = Math.floor(std / 24);
  if (tage < 7) return `vor ${tage} Tag${tage > 1 ? 'en' : ''}`;
  const wochen = Math.floor(tage / 7);
  if (wochen < 5) return `vor ${wochen} Woche${wochen > 1 ? 'n' : ''}`;
  return new Date(dateStr).toLocaleDateString('de-DE', { day:'2-digit', month:'2-digit', year:'numeric' });
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function toggleNewDiscussion() {
  const form = document.getElementById('disc-form');
  if (!form) return;
  const offen = form.style.display !== 'none';
  form.style.display = offen ? 'none' : 'block';
  if (!offen) {
    document.getElementById('disc-nickname').textContent = getNickname(currentBeruf?.name);
    document.getElementById('disc-titel')?.focus();
  }
}

async function loadDiskussionen(berufName) {
  const liste = document.getElementById('disc-liste');
  if (!liste) return;
  liste.innerHTML = `<div style="color:var(--muted);font-size:.9rem;padding:1rem 0">Lade Diskussionen…</div>`;

  try {
    const { data: threads, error } = await sb
      .from('diskussionen')
      .select('id, created_at, titel, inhalt, anon_name, upvotes')
      .eq('beruf_name', berufName)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) throw error;

    if (!threads || !threads.length) {
      liste.innerHTML = `<div style="border:2px dashed var(--border);border-radius:16px;padding:2rem;text-align:center">
        <div style="font-size:1.6rem;margin-bottom:.5rem">💬</div>
        <div style="font-weight:700;margin-bottom:.25rem">Noch keine Diskussionen</div>
        <div style="font-size:.85rem;color:var(--muted)">Stell die erste Frage zu diesem Beruf.</div>
      </div>`;
      return;
    }

    // Antwortanzahl pro Thread laden
    const ids = threads.map(t => t.id);
    const { data: antworten } = await sb
      .from('diskussion_antworten')
      .select('diskussion_id')
      .in('diskussion_id', ids);

    const counts = {};
    (antworten || []).forEach(a => { counts[a.diskussion_id] = (counts[a.diskussion_id] || 0) + 1; });

    liste.innerHTML = threads.map(t => `
      <div class="disc-thread fade-in" onclick="toggleThread('${t.id}')">
        <div class="dt-title">${escapeHtml(t.titel)}</div>
        ${t.inhalt ? `<div style="font-size:.85rem;color:var(--muted);margin:.4rem 0;line-height:1.5">${escapeHtml(t.inhalt)}</div>` : ''}
        <div class="dt-meta">
          <span>${counts[t.id] || 0} Antwort${(counts[t.id] || 0) === 1 ? '' : 'en'}</span>
          <span>${escapeHtml(t.anon_name || 'Anonym')}</span>
          <span>${zeitAgo(t.created_at)}</span>
          <span class="rc-flag" title="Melden" role="button" tabindex="0" style="margin-left:auto" onclick="event.stopPropagation();meldenDiskussion('${t.id}', this.closest('.disc-thread').querySelector('.dt-title').textContent)">⚑</span>
        </div>
        <div id="thread-${t.id}" style="display:none;margin-top:1rem;padding-top:1rem;border-top:1px solid var(--border)" onclick="event.stopPropagation()"></div>
      </div>
    `).join('');
  } catch (err) {
    liste.innerHTML = `<div style="color:var(--muted);font-size:.9rem;padding:1rem 0">Die Diskussionen lassen sich gerade nicht laden.</div>`;
  }
}

async function submitDiskussion() {
  const titel = document.getElementById('disc-titel')?.value?.trim();
  const inhalt = document.getElementById('disc-inhalt')?.value?.trim();

  if (!titel) {
    hinweis('Bitte gib deiner Diskussion einen Titel.', 'fehler');
    return;
  }

  const result = await secureSubmit('diskussion', {
    beruf_name: currentBeruf?.name || 'Allgemein',
    titel,
    inhalt: inhalt || null,
    anon_name: getNickname(currentBeruf?.name)
  });

  if (!result.ok) {
    hinweis(result.error || 'Das hat nicht geklappt. Bitte versuch es nochmal.', 'fehler');
    return;
  }

  document.getElementById('disc-titel').value = '';
  document.getElementById('disc-inhalt').value = '';
  toggleNewDiscussion();
  loadDiskussionen(currentBeruf?.name);
}

// Thread aufklappen: Antworten + Antwortformular
async function toggleThread(id) {
  const box = document.getElementById('thread-' + id);
  if (!box) return;

  if (box.style.display !== 'none') {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = `<div style="color:var(--muted);font-size:.85rem">Lade Antworten…</div>`;

  const { data: antworten } = await sb
    .from('diskussion_antworten')
    .select('id, created_at, inhalt, anon_name')
    .eq('diskussion_id', id)
    .order('created_at', { ascending: true });

  const antwortenHtml = (antworten || []).map(a => `
    <div style="background:var(--bg-soft);border-radius:12px;padding:.8rem 1rem;margin-bottom:.6rem">
      <div style="font-size:.88rem;line-height:1.55" id="antwort-text-${a.id}">${escapeHtml(a.inhalt)}</div>
      <div style="font-size:.72rem;color:var(--muted);margin-top:.4rem">${escapeHtml(a.anon_name || 'Anonym')} · ${zeitAgo(a.created_at)} · <span class="rc-flag" title="Melden" role="button" tabindex="0" onclick="meldenAntwort('${a.id}')">⚑ melden</span></div>
    </div>
  `).join('') || `<div style="font-size:.85rem;color:var(--muted);margin-bottom:.6rem">Noch keine Antworten – schreib die erste!</div>`;

  box.innerHTML = antwortenHtml + `
    <div style="display:flex;gap:.5rem;margin-top:.75rem">
      <input id="antwort-${id}" class="form-input" placeholder="Deine Antwort…" style="flex:1" onkeydown="if(event.key==='Enter')submitAntwort('${id}')">
      <button class="modal-btn" style="padding:.6rem 1.2rem;font-size:.85rem;flex-shrink:0" onclick="submitAntwort('${id}')">Senden</button>
    </div>`;
}

async function submitAntwort(diskussionId) {
  const input = document.getElementById('antwort-' + diskussionId);
  const inhalt = input?.value?.trim();
  if (!inhalt) return;

  const result = await secureSubmit('antwort', {
    diskussion_id: diskussionId,
    inhalt,
    anon_name: getNickname(currentBeruf?.name)
  });

  if (!result.ok) {
    hinweis(result.error || 'Das hat nicht geklappt. Bitte versuch es nochmal.', 'fehler');
    return;
  }

  // Thread neu laden (zu, dann wieder auf)
  const box = document.getElementById('thread-' + diskussionId);
  box.style.display = 'none';
  toggleThread(diskussionId);
}

function generateAnonName(beruf) {
  const wort = beruf.split(/[\s\/]/)[0].replace(/[^a-zA-ZäöüÄÖÜß]/g,'') || 'Anonym';
  const num = Math.floor(Math.random() * 900) + 100;
  return wort + '_' + num;
}

// ════════════════════════════════════════
// HILFREICH & MELDEN
// ════════════════════════════════════════
async function markHilfreich(id, btn) {
  const key = 'hilfreich_' + id;
  try { if (localStorage.getItem(key)) return; } catch { /* Speicher gesperrt */ }
  btn.disabled = true;

  // Läuft über den Server: Der zählt jede Bewertung je Anschluss nur
  // einmal und begrenzt die Klicks pro Stunde.
  const result = await secureSubmit('hilfreich', { id });
  btn.disabled = false;
  if (!result.ok) {
    hinweis(result.error || 'Das hat nicht geklappt.', 'fehler');
    return;
  }
  try { localStorage.setItem(key, '1'); } catch { /* egal */ }
  if (result.doppelt) return;
  const current = parseInt(btn.textContent.match(/\d+/)?.[0] || 0);
  btn.textContent = `👍 ${current + 1} Hilfreich`;
}

// ── Melden ──
// Der Knopf führt aufs Formular „Inhalt melden“: Eine Meldung braucht eine
// Begründung (Art. 16 DSA), ein Klick allein reicht nicht.
function meldenBewertung(id) {
  const b = geladeneBewertungen[id];
  const auszug = b ? (b.freitext || b.alltag_vs_stelle || b.was_erwartet || '') : '';
  oeffneMelden('bewertung', id, b ? `Bewertung zu „${b.beruf_name}“` : 'Bewertung', auszug);
}

function meldenDiskussion(id, titel) {
  oeffneMelden('diskussion', id, 'Diskussion', titel || '');
}

function meldenAntwort(id) {
  const el = document.getElementById('antwort-text-' + id);
  oeffneMelden('antwort', id, 'Antwort in einer Diskussion', el ? el.textContent : '');
}

function oeffneMelden(art, id, was, auszug) {
  showPage('melden');
  document.getElementById('melden-formular').style.display = 'block';
  document.getElementById('melden-danke').style.display = 'none';
  document.getElementById('m-inhalt-id').value = id || '';
  document.getElementById('m-art').value = art || 'bewertung';
  const bezug = document.getElementById('m-bezug');
  const ohne = document.getElementById('m-ohne-bezug');
  if (id) {
    const kurz = auszug && auszug.length > 220 ? auszug.slice(0, 220) + '…' : auszug;
    bezug.innerHTML = `<div style="font-weight:700;margin-bottom:.2rem">Du meldest: ${escHtml(was)}</div>` +
      (kurz ? `<div style="color:var(--muted)">„${escHtml(kurz)}“</div>` : '');
    bezug.style.display = 'block';
    ohne.style.display = 'none';
  } else {
    bezug.style.display = 'none';
    ohne.style.display = 'block';
  }
  document.getElementById('m-grund')?.focus();
}

async function sendeMeldung() {
  const wert = id => document.getElementById(id)?.value?.trim() || '';
  const inhalt_id = wert('m-inhalt-id');
  const art = document.getElementById('m-art')?.value || 'bewertung';
  const fundstelle = wert('m-fundstelle');
  const grund = wert('m-grund');
  const email = wert('m-email');
  const richtig = !!document.getElementById('m-richtig')?.checked;

  if (!inhalt_id && !fundstelle) { hinweis('Bitte gib an, wo der Inhalt steht.', 'fehler'); return; }
  if (grund.length < 10) { hinweis('Bitte beschreib kurz, was an dem Inhalt nicht in Ordnung ist.', 'fehler'); return; }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { hinweis('Die E-Mail-Adresse sieht nicht richtig aus.', 'fehler'); return; }
  if (!richtig) { hinweis('Bitte bestätige, dass deine Angaben richtig sind.', 'fehler'); return; }

  const btn = document.getElementById('m-senden');
  btn.disabled = true; btn.textContent = 'Wird gesendet…';
  const result = await secureSubmit('meldung', {
    art: inhalt_id ? art : (art || 'sonstiges'),
    inhalt_id: inhalt_id || null,
    // Für ältere Fassungen der Server-Funktion, die nur diese ID kennen
    bewertung_id: inhalt_id && art === 'bewertung' ? inhalt_id : null,
    fundstelle: inhalt_id ? null : fundstelle,
    grund, name: wert('m-name'), email, richtig
  });
  btn.disabled = false; btn.textContent = 'Meldung absenden';

  if (!result.ok) {
    hinweis(result.error || 'Das hat nicht geklappt. Bitte versuch es nochmal oder schreib an info@jobinsides.de.', 'fehler');
    return;
  }
  ['m-inhalt-id','m-fundstelle','m-grund','m-name','m-email'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  document.getElementById('m-richtig').checked = false;
  document.getElementById('melden-formular').style.display = 'none';
  document.getElementById('melden-danke-text').textContent = result.bestaetigt
    ? 'Wir haben dir eine Eingangsbestätigung geschickt. Ein Mensch prüft den Inhalt, in der Regel innerhalb von zwei Werktagen, und du bekommst unsere Entscheidung per E-Mail.'
    : email
      ? 'Ein Mensch prüft den Inhalt, in der Regel innerhalb von zwei Werktagen. Unsere Entscheidung schicken wir dir per E-Mail.'
      : 'Ein Mensch prüft den Inhalt, in der Regel innerhalb von zwei Werktagen. Weil du keine E-Mail-Adresse angegeben hast, können wir dir die Entscheidung nicht mitteilen.';
  document.getElementById('melden-danke').style.display = 'block';
}

// ── Eigene Bewertung mit dem Löschcode entfernen ──
async function loescheEigeneBewertung() {
  const feld = document.getElementById('l-code');
  const code = (feld?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 16) { hinweis('Der Löschcode hat 16 Zeichen, zum Beispiel ABCD-EFGH-JKLM-NPQR.', 'fehler'); return; }
  if (!confirm('Deine Bewertung wird endgültig gelöscht. Fortfahren?')) return;
  const btn = document.getElementById('l-senden');
  btn.disabled = true;
  const result = await secureSubmit('loeschen', { code });
  btn.disabled = false;
  if (!result.ok) { hinweis(result.error || 'Das hat nicht geklappt.', 'fehler'); return; }
  feld.value = '';
  hinweis('Deine Bewertung ist gelöscht.', 'erfolg');
}

function loeschcodeKopieren() {
  const code = document.getElementById('loeschcode-wert')?.textContent || '';
  if (!code) return;
  navigator.clipboard?.writeText(code)
    .then(() => hinweis('Löschcode kopiert.', 'erfolg'))
    .catch(() => hinweis('Kopieren ging nicht – bitte markier den Code und kopier ihn selbst.', 'fehler'));
}

// ════════════════════════════════════════
// STELLENANGEBOTE (Jobbörse der Bundesagentur)
// ════════════════════════════════════════
let stellenGeladenFuer = null;

async function ladeStellen(force) {
  const liste = document.getElementById('stellen-liste');
  if (!liste || !currentBeruf) return;

  const plz = document.getElementById('job-plz')?.value?.trim() || '';
  const umkreis = parseInt(document.getElementById('job-umkreis')?.value) || 50;
  const schluessel = currentBeruf.name + '|' + plz + '|' + umkreis;

  // Nicht unnötig neu laden
  if (!force && stellenGeladenFuer === schluessel) return;
  stellenGeladenFuer = schluessel;

  if (plz && !/^\d{5}$/.test(plz)) {
    liste.innerHTML = `<div style="color:#e8552d;font-size:.88rem;padding:1rem 0">Bitte gib eine gültige 5-stellige Postleitzahl ein (oder lass das Feld leer).</div>`;
    return;
  }

  liste.innerHTML = `<div style="color:var(--muted);font-size:.9rem;padding:1rem 0"><span class="search-spinner"></span> Suche Stellenangebote…</div>`;

  // Eigene Anzeigen von Partnerfirmen zuerst laden
  let eigene = [];
  try {
    let q = sb.from('stellenanzeigen')
      .select('id, titel, beruf_name, plz, ort, beschaeftigungsart, gehalt_von, gehalt_bis, bewerbung_url, bewerbung_email, firma_id')
      .ilike('beruf_name', currentBeruf.name)
      .eq('freigegeben', true).eq('aktiv', true)
      .order('created_at', { ascending: false }).limit(5);
    const { data } = await q;
    eigene = data || [];
  } catch { /* nicht kritisch */ }

  let result;
  try {
    const res = await fetch(SUPABASE_URL + '/functions/v1/jobs', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        beruf: currentBeruf.name,
        plz: plz || null,
        umkreis,
        size: 12
      })
    });
    result = await res.json();
  } catch {
    result = { ok: false, error: 'Netzwerkfehler' };
  }

  if (!result.ok) {
    liste.innerHTML = `<div style="border:2px dashed var(--border);border-radius:16px;padding:2rem;text-align:center">
      <div style="font-size:1.6rem;margin-bottom:.5rem">⚠️</div>
      <div style="font-weight:700;margin-bottom:.25rem">Die Stellen lassen sich gerade nicht laden</div>
      <div style="font-size:.85rem;color:var(--muted)">Bitte versuch es in ein paar Minuten nochmal.</div>
    </div>`;
    return;
  }

  // Eigene Anzeigen hervorgehoben darstellen
  const eigeneHtml = eigene.length ? eigene.map(s => {
    const ort = [s.plz, s.ort].filter(Boolean).join(' ');
    const gehalt = s.gehalt_von || s.gehalt_bis
      ? `💰 ${s.gehalt_von ? s.gehalt_von.toLocaleString('de') : '?'}–${s.gehalt_bis ? s.gehalt_bis.toLocaleString('de') : '?'} €` : null;
    const details = [ort ? '📍 ' + escHtml(ort) : null, s.beschaeftigungsart ? escHtml(s.beschaeftigungsart) : null, gehalt]
      .filter(Boolean).join(' · ');
    const ziel = sichereAdresse(s.bewerbung_url) ||
      (s.bewerbung_email ? sichereAdresse('mailto:' + s.bewerbung_email) : null);
    return `<div class="stellenanzeige" style="border-color:var(--accent)"
      ${ziel ? `data-ziel="${escHtml(ziel)}" data-stelle="${escHtml(s.id)}" onclick="stelleOeffnen(this)"` : ''}>
      <div class="sa-badge">DIREKT</div>
      <div class="sa-title">${escHtml(s.titel)}</div>
      ${details ? `<div class="sa-detail">${details}</div>` : ''}
    </div>`;
  }).join('') : '';

  const stellen = result.stellen || [];
  if (!stellen.length && !eigene.length) {
    liste.innerHTML = `<div style="border:2px dashed var(--border);border-radius:16px;padding:2rem;text-align:center">
      <div style="font-size:1.6rem;margin-bottom:.5rem">🔎</div>
      <div style="font-weight:700;margin-bottom:.25rem">Keine passenden Stellen gefunden</div>
      <div style="font-size:.85rem;color:var(--muted)">${plz ? 'Vergrößer den Umkreis oder lass die PLZ weg.' : 'Für diesen Beruf gibt es gerade keine Ausschreibungen.'}</div>
    </div>`;
    return;
  }

  const kopf = `<div style="font-size:.82rem;color:var(--muted);margin-bottom:.75rem">${result.gesamt > stellen.length
    ? `${stellen.length} von ${result.gesamt.toLocaleString('de')} Angeboten`
    : `${stellen.length} Angebot${stellen.length === 1 ? '' : 'e'}`}${plz ? ` · im Umkreis von ${umkreis} km um ${escHtml(plz)}` : ' · bundesweit'}</div>`;

  liste.innerHTML = eigeneHtml + kopf + stellen.map(s => {
    const ort = [s.plz, s.ort].filter(Boolean).join(' ');
    const details = [
      ort ? '📍 ' + escHtml(ort) : null,
      s.entfernung != null ? `${s.entfernung} km entfernt` : null,
      s.eintrittsdatum ? 'ab ' + new Date(s.eintrittsdatum).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric' }) : null
    ].filter(Boolean).join(' · ');

    const neu = s.veroeffentlicht && (Date.now() - new Date(s.veroeffentlicht).getTime()) < 7 * 864e5;

    const ziel = sichereAdresse(s.url);
    return `<div class="stellenanzeige" ${ziel ? `data-ziel="${escHtml(ziel)}" onclick="stelleOeffnen(this)"` : ''}>
      ${neu ? '<div class="sa-badge">NEU</div>' : ''}
      ${s.arbeitgeber && s.arbeitgeber !== 'Arbeitgeber nicht genannt'
        ? `<div class="sa-company">${escHtml(s.arbeitgeber)}</div>` : ''}
      <div class="sa-title">${escHtml(s.titel)}</div>
      ${details ? `<div class="sa-detail">${details}</div>` : ''}
    </div>`;
  }).join('') + `<div style="font-size:.72rem;color:var(--muted);text-align:center;margin-top:1rem">Quelle: Jobbörse der Bundesagentur für Arbeit</div>`;
}

// Lässt nur Adressen durch, die wirklich irgendwohin führen: https, http, mailto.
// Alles andere (javascript:, data:, kaputte Eingaben) wird verworfen. Die Adresse
// eines Arbeitgebers ist fremde Eingabe und darf nie als Code im Browser landen.
function sichereAdresse(roh) {
  if (typeof roh !== 'string') return null;
  const adresse = roh.trim();
  if (/^mailto:[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(adresse)) return adresse;
  try {
    const u = new URL(adresse);
    return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : null;
  } catch { return null; }
}

// Öffnet eine Stellenanzeige. Die Adresse steht als Daten am Element und wird
// nie in den Klick-Code hineingeschrieben – so kann sie dort nichts ausführen.
function stelleOeffnen(el) {
  const ziel = sichereAdresse(el.dataset.ziel);
  if (!ziel) return;
  if (el.dataset.stelle) stelleGeklickt(el.dataset.stelle);
  window.open(ziel, '_blank', 'noopener');
}

// Zählt Klicks auf eigene Stellenanzeigen (für die Arbeitgeber-Statistik)
async function stelleGeklickt(id) {
  try { await sb.rpc('stelle_geklickt', { stelle_id: id }); } catch { /* nicht kritisch */ }
}

// ════════════════════════════════════════
// BERUFSVERGLEICH – mit echten Bewertungsdaten
//
// Die beiden Felder haben dieselbe Suche wie die Startseite (berufsuche.js).
// Wer nur tippt und gleich auf „Vergleichen“ klickt, bekommt den besten
// Treffer – der aufgelöste Name steht danach im Feld.
// ════════════════════════════════════════
async function berufStatistik(name) {
  const { data, error } = await bewertungenLesen(q => q.select('*').ilike('beruf_name', name));
  if (error || !data?.length) return null;

  const n = data.length;
  const gesamt = data.reduce((s,b) => s + (b.bewertung_gesamt||0), 0) / n;
  const empf = Math.round(data.filter(b => b.weiterempfehlung).length / n * 100);
  const mitErw = data.filter(b => b.bewertung_erwartung > 0);
  const erwartung = mitErw.length ? mitErw.reduce((s,b) => s + b.bewertung_erwartung, 0) / mitErw.length : null;
  const geh = data.filter(b => b.gehalt_brutto > 0).map(b => b.gehalt_brutto).sort((a,b) => a-b);
  const median = geh.length ? (geh.length % 2 ? geh[Math.floor(geh.length/2)]
    : Math.round((geh[geh.length/2 - 1] + geh[geh.length/2]) / 2)) : null;

  return { n, gesamt, empf, erwartung, median };
}

function renderVergleichKarte(el, name, stat, unbekannt) {
  if (!stat) {
    // Zwei verschiedene Gründe für eine leere Karte – und der Unterschied
    // ist für den Besucher wichtig: Tippfehler oder wirklich noch nichts da.
    el.innerHTML = unbekannt
      ? `<h3>${escHtml(name)}</h3>
         <p style="font-size:.88rem;color:var(--muted)">Diesen Beruf kennen wir nicht.
         Tipp ein paar Buchstaben und wähl ihn aus der Vorschlagsliste.</p>`
      : `<h3>${escHtml(name)}</h3>
         <p style="font-size:.88rem;color:var(--muted)">Für diesen Beruf gibt es noch keine Bewertungen.
         <span onclick="showPage('bewerten')" style="color:var(--accent-deep);cursor:pointer;font-weight:600">Jetzt bewerten</span></p>`;
    return;
  }
  const farbe = v => v >= 4 ? 'good' : v >= 3 ? 'mid' : '';
  el.innerHTML = `<h3>${escHtml(name)}</h3>
    <div class="v-row"><span class="v-label">Gesamtbewertung</span><span class="v-val ${farbe(stat.gesamt)}">${einKomma(stat.gesamt)} / 5 ★</span></div>
    <div class="v-row"><span class="v-label">Weiterempfehlung</span><span class="v-val ${stat.empf >= 70 ? 'good' : stat.empf >= 50 ? 'mid' : ''}">${stat.empf}%</span></div>
    <div class="v-row"><span class="v-label">Versprechen ≈ Realität</span><span class="v-val ${stat.erwartung ? farbe(stat.erwartung / 2) : ''}">${stat.erwartung ? einKomma(stat.erwartung) + ' / 10' : '–'}</span></div>
    <div class="v-row"><span class="v-label">Gehalt (Median)</span><span class="v-val good">${stat.median ? stat.median.toLocaleString('de') + ' €' : '–'}</span></div>
    <div class="v-row"><span class="v-label">Bewertungen</span><span class="v-val">${stat.n}</span></div>`;
}

async function vergleicheBerufe() {
  const n1 = document.getElementById('v-input-1')?.value?.trim();
  const n2 = document.getElementById('v-input-2')?.value?.trim();
  const c1 = document.getElementById('v-card-1');
  const c2 = document.getElementById('v-card-2');

  if (!n1 || !n2) {
    hinweis('Bitte trag zwei Berufe ein, die du vergleichen möchtest.', 'fehler');
    return;
  }

  c1.innerHTML = '<p style="color:var(--muted)">Lade…</p>';
  c2.innerHTML = '<p style="color:var(--muted)">Lade…</p>';

  // Erst auf die amtliche Schreibweise bringen, dann die Zahlen holen
  const aufloesen = async feld => {
    try { return (await feld.aufloesen({ notfallsErster: true }))?.name || null; } catch { return null; }
  };
  const [k1, k2] = await Promise.all(sucheVergleich.map(aufloesen));
  const name1 = k1 || n1;
  const name2 = k2 || n2;

  // Aufgelöste Namen zurück in die Felder, damit sichtbar ist,
  // was tatsächlich verglichen wurde
  [k1, k2].forEach((name, i) => {
    if (!name) return;
    document.getElementById('v-input-' + (i + 1)).value = name;
    sucheVergleich[i].setzen(name);
  });

  const [s1, s2] = await Promise.all([berufStatistik(name1), berufStatistik(name2)]);
  renderVergleichKarte(c1, name1, s1, !k1);
  renderVergleichKarte(c2, name2, s2, !k2);
}

// Berufsgruppen-Mapping für lesbare Kategorien
const BERUFSGRUPPEN = {
  '100': 'Ausbildungsberuf', '102': 'Ausbildungsberuf', '105': 'Ausbildungsberuf',
  '200': 'Weiterbildung', '201': 'Weiterbildung', '203': 'Weiterbildung', '204': 'Weiterbildung',
  '300': 'Studium', '301': 'Studium', '302': 'Studium',
  '400': 'Hochschulberuf', '401': 'Hochschulberuf', '402': 'Hochschulberuf',
  '500': 'Beamtenlaufbahn', '503': 'Beamtenlaufbahn',
  '700': 'Tätigkeitsfeld'
};

let currentBeruf = null;

// ── Navigation
// ════════════════════════════════════════
// SCHUTZ VOR DATENVERLUST
// Warnt, wenn eine angefangene Bewertung verloren ginge
// ════════════════════════════════════════
// Rückfrage beim Verlassen: In Stufe 2 geht nur die Ergänzung verloren
function verlassenFrage(wohin) {
  return ergaenzung
    ? `Deine Bewertung ist gespeichert, deine Ergänzung aber noch nicht. Trotzdem ${wohin}?`
    : `Deine Bewertung ist noch nicht abgeschickt und geht verloren. Trotzdem ${wohin}?`;
}

function bewertungAngefangen() {
  // Nur relevant, solange das Bewertungsformular offen ist
  const seite = document.getElementById('page-bewerten');
  if (!seite || !seite.classList.contains('active')) return false;

  // Das Berufsfeld wird beim Öffnen einer Berufsseite automatisch
  // vorbelegt – es allein zählt nicht als "angefangen"
  const gefuellt = ['f-erwartet','f-alltag','f-freitext','f-gehalt']
    .some(id => (document.getElementById(id)?.value || '').trim().length > 0);
  // In Stufe 2 ist die Bewertung schon gespeichert – dann zählt nur, was
  // für die Ergänzung eingetragen wurde
  if (ergaenzung) {
    // Die Erwartung gehört zur Kurzbewertung und ist schon gespeichert
    const mehrGefuellt = ['f-alltag','f-freitext','f-gehalt']
      .some(id => (document.getElementById(id)?.value || '').trim().length > 0);
    return mehrGefuellt || !!document.querySelector('#page-bewerten .skill-opt.sel')
      || ['f-bonus','f-jahre','f-region'].some(id => (document.getElementById(id)?.value || '') !== '');
  }
  const ausgewaehlt = document.querySelector('#page-bewerten .skill-opt.sel')
    || document.querySelector('#page-bewerten .stern.aktiv')
    || document.querySelector('#page-bewerten .toggle-opt.sel')
    || document.querySelector('#regler-erwartung.gesetzt')
    || (document.getElementById('f-bonus')?.value || '') !== '';

  return gefuellt || !!ausgewaehlt;
}

// Beim Schließen des Tabs oder Zurück aus der Seite heraus
window.addEventListener('beforeunload', (e) => {
  if (bewertungAngefangen()) {
    e.preventDefault();
    e.returnValue = '';   // Browser zeigen ihren eigenen Hinweistext
  }
});

// ════════════════════════════════════════
// SEITENWECHSEL mit Browser-Verlauf
// Damit der Zurück-Knopf innerhalb der Seite funktioniert
// statt JobInsides ganz zu verlassen
// ════════════════════════════════════════
let verlaufAktiv = true;   // false, während wir auf ein Zurück reagieren

// Klickt jemand, bevor die Seite fertig gestartet ist, fehlt dem aktuellen
// Eintrag noch die Angabe, welche Ansicht dazugehört
function grundzustand() {
  if (!history.state) history.replaceState({ seite: PFAD_SEITEN[location.pathname] || 'home' }, '', location.pathname);
}

// ════════════════════════════════════════
// ECHTE ADRESSEN + SEO
// Jede Ansicht hat eine eigene URL, damit Google sie finden kann
// ════════════════════════════════════════
const SEITEN_PFADE = {
  home: '/', bewerten: '/bewerten', vergleich: '/vergleich',
  arbeitgeber: '/fuer-arbeitgeber', impressum: '/impressum', datenschutz: '/datenschutz',
  melden: '/melden', loeschen: '/bewertung-loeschen'
};
const PFAD_SEITEN = Object.fromEntries(Object.entries(SEITEN_PFADE).map(([k, v]) => [v, k]));
const SEITE_URL = 'https://jobinsides.de';

// Muss exakt zur Spalte "slug" in der Datenbank passen
function slugify(name) {
  return String(name || '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Titel, Beschreibung, Canonical, Indexierung und strukturierte Daten setzen
function setzeMeta({ titel, beschreibung, pfad, index = true, jsonld = null }) {
  document.title = titel;
  const meta = (attr, key, wert) => {
    let el = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
    el.setAttribute('content', wert);
  };
  const url = SEITE_URL + pfad;
  meta('name', 'description', beschreibung);
  meta('name', 'robots', index ? 'index,follow' : 'noindex,follow');
  meta('property', 'og:title', titel);
  meta('property', 'og:description', beschreibung);
  meta('property', 'og:url', url);
  meta('name', 'twitter:title', titel);
  meta('name', 'twitter:description', beschreibung);

  let canon = document.head.querySelector('link[rel="canonical"]');
  if (!canon) { canon = document.createElement('link'); canon.rel = 'canonical'; document.head.appendChild(canon); }
  canon.href = url;

  let ld = document.getElementById('seo-jsonld');
  if (jsonld) {
    if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'seo-jsonld'; document.head.appendChild(ld); }
    ld.textContent = JSON.stringify(jsonld);
  } else if (ld) {
    ld.remove();
  }
}

const SEITEN_META = {
  home: {
    titel: 'JobInsides – Was dich im Job wirklich erwartet',
    beschreibung: 'Anonyme Erfahrungsberichte von Menschen, die den Beruf machen: Alltag, Gehalt, Anforderungen. Über 3.500 Berufe und Studiengänge, anonym und ohne Anmeldung.'
  },
  bewerten: {
    titel: 'Beruf ehrlich bewerten – anonym | JobInsides',
    beschreibung: 'Teile anonym, wie dein Beruf wirklich ist – Alltag, Gehalt, Belastung. Ohne E-Mail, ohne Anmeldung. Du hilfst anderen bei der Berufswahl.'
  },
  vergleich: {
    titel: 'Berufe vergleichen – Bewertungen & Gehälter | JobInsides',
    beschreibung: 'Zwei Berufe direkt vergleichen: Gesamtbewertung, Weiterempfehlung, Gehalt – aus ehrlichen Erfahrungsberichten.'
  },
  arbeitgeber: {
    titel: 'Für Arbeitgeber – Stellen ausschreiben | JobInsides',
    beschreibung: 'Erreiche Bewerber, die vorher wissen, was sie erwartet. Weniger Fehlbesetzungen, weniger Abbrüche. Stellenanzeigen in der Startphase kostenlos.'
  },
  impressum: { titel: 'Impressum | JobInsides', beschreibung: 'Impressum von JobInsides.', index: false },
  datenschutz: { titel: 'Datenschutz | JobInsides', beschreibung: 'Datenschutzerklärung von JobInsides.', index: false },
  melden: { titel: 'Inhalt melden | JobInsides', beschreibung: 'Rechtswidrige oder unangemessene Inhalte auf JobInsides melden.', index: false },
  loeschen: { titel: 'Bewertung löschen | JobInsides', beschreibung: 'Eigene Bewertung mit dem Löschcode entfernen.', index: false }
};

// ════════════════════════════════════════
// MOBILMENÜ
// Auf dem Handy ist für die Linkleiste kein Platz, also klappt sie auf.
// Es ist dieselbe Liste wie am Desktop – nur per CSS anders angeordnet.
// ════════════════════════════════════════
function menueUmschalten(erzwinge) {
  const liste = document.getElementById('nav-links');
  const knopf = document.querySelector('.nav-menue');
  if (!liste || !knopf) return;

  const offen = typeof erzwinge === 'boolean' ? erzwinge : !liste.classList.contains('offen');
  liste.classList.toggle('offen', offen);
  knopf.setAttribute('aria-expanded', String(offen));
  knopf.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');

  let schatten = document.querySelector('.nav-schatten');
  if (offen && !schatten) {
    schatten = document.createElement('button');
    schatten.className = 'nav-schatten';
    schatten.type = 'button';
    schatten.setAttribute('aria-label', 'Menü schließen');
    schatten.addEventListener('click', () => menueUmschalten(false));
    document.body.appendChild(schatten);
  } else if (!offen && schatten) {
    schatten.remove();
  }
}

// Ein Klick im Menü soll es auch wieder schließen
document.addEventListener('click', e => {
  if (e.target.closest('#nav-links a')) menueUmschalten(false);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') menueUmschalten(false);
});

// Von überall zurück zur Suche. Das Suchfeld steht nur auf der Startseite,
// vorher kam man von einer Berufsseite aus nur über das Logo dorthin zurück.
function zurSuche() {
  menueUmschalten(false);
  const schonDa = document.getElementById('page-home')?.classList.contains('active');
  if (!schonDa) showPage('home');

  // Nach dem Seitenwechsel kurz warten, sonst ist das Feld noch nicht sichtbar
  setTimeout(() => {
    const f = document.querySelector('.search-input');
    if (!f) return;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    f.focus();
    f.select();
  }, schonDa ? 0 : 60);
}

function showPage(id, ausVerlauf) {
  // Angefangene Bewertung schützen, wenn woanders hin gewechselt wird
  if (!ausVerlauf && id !== 'bewerten' && bewertungAngefangen()) {
    if (!confirm(verlassenFrage('wechseln'))) return;
    formularZuruecksetzen();
  }
  // Ergänzung offen gelassen: Die Bewertung steht, beim nächsten Mal wieder Stufe 1
  if (id !== 'bewerten' && ergaenzung) formularZuruecksetzen();
  // Sicherstellen, dass ein Grundzustand im Verlauf liegt
  if (!ausVerlauf && verlaufAktiv) grundzustand();

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const ziel = document.getElementById('page-' + id);
  if (ziel) ziel.classList.add('active');
  window.scrollTo(0, 0);

  // Meta-Angaben für feste Seiten (Berufsseiten setzt showBeruf selbst)
  if (SEITEN_META[id]) {
    const m = SEITEN_META[id];
    setzeMeta({ titel: m.titel, beschreibung: m.beschreibung, pfad: SEITEN_PFADE[id], index: m.index !== false });
  }

  if (!ausVerlauf && verlaufAktiv && SEITEN_PFADE[id]) {
    const zustand = { seite: id };
    if (id === 'home') history.pushState(zustand, '', '/');
    else history.pushState(zustand, '', SEITEN_PFADE[id]);
  }

  insiGucktAktualisieren();
}

// ── Insi schaut unten rechts herein ──
// Nur auf Startseite und Berufsseiten, erst nach etwas Scrollen (oben steht
// Insi auf der Startseite schon im Kopfbereich). Das Wegklicken merkt sich
// nur diese Variable – bewusst kein localStorage, siehe Datenschutz Abschnitt 7.
let insiGucktAus = false;

function insiGucktAktualisieren() {
  const el = document.getElementById('insi-guckt');
  if (!el) return;
  const aktiv = document.querySelector('.page.active');
  const seite = aktiv ? aktiv.id : '';
  const erlaubt = !insiGucktAus && (seite === 'page-home' || seite === 'page-beruf');
  if (!erlaubt) {
    el.classList.remove('zeigen');
    el.hidden = true;
    return;
  }
  const schwelle = seite === 'page-home' ? window.innerHeight * 0.8 : 400;
  // Sobald der Seitenfuß ins Bild kommt, taucht Insi ab – sonst verdeckt er
  // dort Links wie „Inhalt melden“ oder „Cookie-Einstellungen“.
  const fuss = document.querySelector('footer');
  const fussImBild = fuss && fuss.getBoundingClientRect().top < window.innerHeight;
  // Dasselbe, solange der große Knopf zum Bewerten zu sehen ist: Am Handy lag
  // die Sprechblase sonst genau darauf.
  const knopfImBild = [...aktiv.querySelectorAll('.btn-submit')].some(k => {
    const r = k.getBoundingClientRect();
    return r.height > 0 && r.bottom > 60 && r.top < window.innerHeight;
  });
  if (window.scrollY > schwelle && !fussImBild && !knopfImBild) {
    if (el.hidden) {
      el.hidden = false;
      void el.offsetWidth; // Startlage einmal berechnen lassen, damit Insi hochgleitet
    }
    el.classList.add('zeigen');
  } else {
    el.classList.remove('zeigen');
  }
}

function insiGucktSchliessen() {
  insiGucktAus = true;
  insiGucktAktualisieren();
}

window.addEventListener('scroll', insiGucktAktualisieren, { passive: true });

// Reagiert auf den Zurück- und Vorwärts-Knopf des Browsers
window.addEventListener('popstate', (e) => {
  if (document.getElementById('modal').classList.contains('open')) { modalSchliessen(); zuletztBewertet = null; }
  const z = e.state;
  if (bewertungAngefangen()) {
    const weiter = confirm(verlassenFrage('zurück'));
    if (!weiter) {
      history.pushState({ seite: 'bewerten' }, '', '/bewerten');
      return;
    }
    formularZuruecksetzen();
    // Dieser Eintrag war nur der Schutz der Eingaben (siehe unten beim
    // Formular) – jetzt wirklich dorthin zurück, woher jemand kam
    if (z && z.seite === 'bewerten' && z.einstieg) { history.back(); return; }
  }

  if (ergaenzung && !(z && z.seite === 'bewerten')) formularZuruecksetzen();

  verlaufAktiv = false;
  if (!z || z.seite === 'home') {
    showPage('home', true);
  } else if (z.seite === 'beruf' && z.beruf) {
    zeigeBerufOhneVerlauf(z.beruf, z.gruppe, z.dkz);
  } else {
    showPage(z.seite, true);
  }
  verlaufAktiv = true;
});

// Öffnet einen Beruf, ohne einen neuen Verlaufseintrag anzulegen
function zeigeBerufOhneVerlauf(name, gruppe, dkz) {
  const merker = verlaufAktiv;
  verlaufAktiv = false;
  showBeruf(name, gruppe, dkz, true);
  verlaufAktiv = merker;
}

// Interne Links (<a href="/beruf/..." data-intern>) ohne Neuladen öffnen –
// Google folgt dem href, Nutzer bekommen die schnelle Navigation
document.addEventListener('click', async (e) => {
  const a = e.target.closest('a[data-intern]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const pfad = a.getAttribute('href');
  if (pfad.startsWith('/beruf/')) {
    e.preventDefault();
    await oeffneBerufPerSlug(pfad.slice(7));
  } else if (PFAD_SEITEN[pfad]) {
    e.preventDefault();
    showPage(PFAD_SEITEN[pfad]);
  }
});

// Sucht einen Beruf über seine Adresse und öffnet ihn
async function oeffneBerufPerSlug(slug, ausVerlauf) {
  try {
    const { data } = await sb.from('berufe')
      .select('name, berufsgruppe, dkz_id')
      .eq('slug', decodeURIComponent(slug))
      .limit(10);
    const [b] = berufsuche.zusammenfassen(data);
    if (b) {
      showBeruf(b.name, b.berufsgruppe, b.dkz_id || '', ausVerlauf);
      return true;
    }
  } catch { /* fällt unten durch */ }
  return false;
}

// Merkt sich, was für den aktuellen Beruf schon bekannt ist.
// Bewertungen und Stellen kommen unabhängig voneinander an –
// sobald sich etwas ändert, werden die Meta-Angaben neu gesetzt.
let seoStand = { name: null, bewertungen: null, stellen: null };

function seoBerufStart(name) {
  seoStand = { name, bewertungen: null, stellen: null };
  // Vorläufig: noch nichts bekannt, also nicht indexieren
  setzeBerufMeta(name, null, null);
}

function seoBewertungen(name, anzahl) {
  if (seoStand.name !== name) return;
  seoStand.bewertungen = anzahl;
  setzeBerufMeta(name, seoStand.bewertungen, seoStand.stellen);
}

function seoStellen(name, anzahl) {
  if (seoStand.name !== name) return;
  seoStand.stellen = anzahl;
  setzeBerufMeta(name, seoStand.bewertungen, seoStand.stellen);
}

// Meta-Angaben einer Berufsseite.
// Indexiert wird, sobald es Bewertungen ODER offene Stellen gibt –
// eine Seite mit echten Stellenangeboten ist kein leerer Inhalt.
function setzeBerufMeta(name, bewertungen, stellen) {
  const b = bewertungen ?? 0;
  const st = stellen ?? 0;
  const pfad = '/beruf/' + slugify(name);
  const kurz = name.length > 42 ? name.slice(0, 40) + '…' : name;

  let titel, beschreibung;
  if (b > 0) {
    titel = `${kurz}: Erfahrungen, Gehalt & Alltag | JobInsides`;
    beschreibung = `${b} ehrliche${b === 1 ? 'r' : ''} Erfahrungsbericht${b === 1 ? '' : 'e'} zum Beruf ${name}: Alltag, Gehalt und Anforderungen – anonym von Menschen, die den Job machen.`;
  } else if (st > 0) {
    titel = `${kurz}: offene Stellen & Berufsinfos | JobInsides`;
    beschreibung = `Aktuelle Stellenangebote für ${name} – und ein ehrlicher Blick auf den Beruf. Du machst den Job bereits? Teile deine Erfahrung anonym.`;
  } else {
    titel = `${kurz} | JobInsides`;
    beschreibung = `Wie ist der Beruf ${name} wirklich? Erfahrungen, Gehalt und Alltag – anonym bewertet auf JobInsides.`;
  }

  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Occupation',
        name,
        description: beschreibung,
        occupationLocation: { '@type': 'Country', name: 'Deutschland' }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Startseite', item: SEITE_URL + '/' },
          { '@type': 'ListItem', position: 2, name, item: SEITE_URL + pfad }
        ]
      }
    ]
  };

  setzeMeta({ titel, beschreibung, pfad, index: (b > 0 || st > 0), jsonld });
}

// Prüft im Hintergrund, ob es für diesen Beruf Stellen gibt.
// Läuft unabhängig vom Stellen-Tab, damit Suchmaschinen die Seite
// auch dann als sinnvoll erkennen, wenn noch keine Bewertung da ist.
async function pruefeStellenAnzahl(name) {
  try {
    const res = await fetch(SUPABASE_URL + '/functions/v1/jobs', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ beruf: name, size: 1 })
    });
    const d = await res.json();
    seoStellen(name, d.ok ? (d.gesamt || 0) : 0);
  } catch {
    seoStellen(name, 0);
  }
}

function showBeruf(name, berufsgruppe, dkzId, ausVerlauf) {
  currentBeruf = { name, berufsgruppe, dkzId };
  document.getElementById('beruf-title').textContent = name;
  document.getElementById('beruf-breadcrumb').textContent = name;

  // Berufsgruppe im Header aktualisieren (akzeptiert Code ODER lesbaren Namen)
  const bgLabel = BERUFSGRUPPEN[String(berufsgruppe)] || berufsgruppe || 'Beruf';
  const pille = document.querySelector('.beruf-pill');
  pille.textContent = '🎓 ' + bgLabel;
  pille.hidden = bgLabel === 'Beruf';   // Gruppe unbekannt oder nicht eindeutig
  const bcGruppe = document.getElementById('beruf-breadcrumb-gruppe');
  if (bcGruppe) {
    const plural = {
      'Ausbildungsberuf': 'Ausbildungsberufe',
      'Weiterbildung': 'Weiterbildungen',
      'Studium': 'Studiengänge',
      'Hochschulberuf': 'Hochschulberufe',
      'Beamtenlaufbahn': 'Beamtenlaufbahnen',
      'Tätigkeitsfeld': 'Tätigkeitsfelder'
    };
    bcGruppe.textContent = plural[bgLabel] || 'Berufe';
  }

  // Bewertungsformular: Berufsfeld vorausfüllen
  formBerufSetzen({ name, berufsgruppe, dkz_id: dkzId });

  showPage('beruf', true);
  // Beruf im Verlauf ablegen, damit Zurück wieder zur Suche führt
  if (!ausVerlauf && verlaufAktiv) {
    grundzustand();
    history.pushState(
      { seite: 'beruf', beruf: name, gruppe: berufsgruppe, dkz: dkzId },
      '', '/beruf/' + slugify(name)
    );
  }
  switchTabByName('tab-bewertungen');

  // SEO: Vorgang starten, Stellen im Hintergrund zählen
  seoBerufStart(name);
  pruefeStellenAnzahl(name);
  protokolliereBerufaufruf(name);

  // Echte Bewertungen aus Supabase laden
  loadBewertungen(name);

  // Stellen-Cache zurücksetzen (werden beim Tab-Öffnen neu geladen)
  stellenGeladenFuer = null;
  const sl = document.getElementById('stellen-liste');
  if (sl) sl.innerHTML = '';

  // Diskussionen laden
  loadDiskussionen(name);

  // Spezialisierungen laden (verwandte Berufe mit gleichem Stamm)
  loadSpezialisierungen(name);

  // Ähnliche Berufe laden
  loadAehnlicheBerufe(dkzId);
}

// ════════════════════════════════════════
// SPEZIALISIERUNGEN – verwandte Berufe mit gleichem Wortstamm
// z.B. "Fachinformatiker - Anwendungsentwicklung" + "... Systemintegration"
// ════════════════════════════════════════
function basisName(name) {
  // Schneidet alles nach Trennzeichen ab um den Stammberuf zu finden
  return name.split(/\s[-–—(/]\s?|,\s/)[0].trim();
}

async function loadSpezialisierungen(name) {
  const widget = document.getElementById('spezi-widget');
  const list = document.getElementById('spezi-list');
  if (!widget || !list) return;

  const basis = basisName(name);
  // Nur sinnvoll wenn der Stamm lang genug ist
  if (basis.length < 4) { widget.style.display = 'none'; return; }

  try {
    const { data, error } = await sb
      .from('berufe')
      .select('name, berufsgruppe, dkz_id')
      .ilike('name_lower', basis.toLowerCase() + '%')
      .limit(120);

    if (error || !data || !data.length) {
      widget.style.display = 'none';
      return;
    }

    // Gleicher Name kann in mehreren Berufsgruppen vorkommen – nur einmal zeigen
    const eindeutig = berufsuche.zusammenfassen(data);

    if (eindeutig.length < 2) {
      widget.style.display = 'none';
      return;
    }

    // Aktuellen Beruf nach oben, Rest danach
    const sortiert = eindeutig.sort((a, b) => (a.name === name ? -1 : b.name === name ? 1 : 0)).slice(0, 12);

    list.innerHTML = sortiert.map(b => {
      const aktiv = b.name === name;
      return `<div class="similar-job" ${aktiv ? '' : `onclick="showBeruf('${b.name.replace(/'/g,"\\'")}', '${b.berufsgruppe}', '${b.dkz_id||''}')"`} style="${aktiv ? 'opacity:.6;cursor:default' : ''}">
        <span class="sj-name">${aktiv ? '▸ ' : ''}${b.name}</span>
      </div>`;
    }).join('');

    widget.style.display = 'block';
  } catch {
    widget.style.display = 'none';
  }
}

// ════════════════════════════════════════
// SUCHFELDER
// Startseite, Bewertungsformular und Vergleich – alle mit derselben Suche
// (berufsuche.js).
// ════════════════════════════════════════
let sucheStart = null, sucheFormular = null, sucheVergleich = [];

function suchfelderEinrichten() {
  const el = id => document.getElementById(id);

  sucheStart = berufsuche.feld({
    eingabe: el('suche-start'), liste: el('search-dropdown'), db: sb,
    gewaehlt: b => { synonymBestaetigen(b.name); showBeruf(b.name, b.berufsgruppe, b.dkz_id || ''); },
    ersatz: berufUeberStellenanzeigen,
    gesucht: protokolliereSuche,
    nichts: 'Dazu finden wir keinen Beruf. Versuch es mit einem allgemeineren Begriff – oder schreib uns an info@jobinsides.de, wenn dein Beruf fehlt.'
  });

  sucheFormular = berufsuche.feld({
    eingabe: el('f-beruf'), liste: el('f-beruf-dropdown'), db: sb, max: 8,
    gewaehlt: b => { synonymBestaetigen(b.name); formBerufSetzen(b); },
    ersatz: berufUeberStellenanzeigen,
    gesucht: protokolliereSuche,
    nichts: 'Diesen Namen kennt unsere Liste nicht. Nimm den ähnlichsten Beruf – was du genau machst, kannst du nach dem Abschicken ergänzen.'
  });
  // Wer nur tippt und weitergeht: Ist klar, was gemeint ist, setzen wir den
  // Beruf ein. Sonst steht unter dem Feld, dass noch eine Auswahl fehlt.
  el('f-beruf').addEventListener('input', () => formBerufSetzen(null));
  el('f-beruf').addEventListener('blur', () => setTimeout(formBerufPruefen, 250));

  sucheVergleich = [1, 2].map(nr => berufsuche.feld({
    eingabe: el('v-input-' + nr), liste: el('v-dropdown-' + nr), db: sb, max: 8,
    gewaehlt: b => synonymBestaetigen(b.name),
    ersatz: berufUeberStellenanzeigen
  }));
}

function sucheAbschicken() {
  if (sucheStart) sucheStart.abschicken();
}

// ── Der Beruf im Bewertungsformular ──
// Gespeichert wird nur unter einem Beruf aus unserer Liste. Früher ging auch
// freier Text durch: „kfz mechatroniker“ wurde angenommen, die Bewertung
// erschien aber auf keiner Seite.
let formBeruf = null;

function formBerufSetzen(b) {
  formBeruf = b ? { name: b.name, berufsgruppe: b.berufsgruppe, dkz_id: b.dkz_id || '' } : null;
  if (b) {
    document.getElementById('f-beruf').value = b.name;
    if (sucheFormular) sucheFormular.setzen(b.name);
  }
  setText('f-beruf-hinweis', '');
  fortschrittAktualisieren();
}

// Liefert true, wenn der Beruf feststeht
async function formBerufPruefen() {
  if (formBeruf) return true;
  const feld = document.getElementById('f-beruf');
  const text = feld.value.trim();
  if (!text || !sucheFormular) return false;
  let b = null;
  try { b = await sucheFormular.aufloesen(); } catch { /* keine Verbindung: unten Hinweis */ }
  // Inzwischen ausgewählt oder weitergetippt?
  if (formBeruf) return true;
  if (feld.value.trim() !== text) return false;
  if (b) { formBerufSetzen(b); sucheFormular.schliessen(); return true; }
  if (document.activeElement !== feld)
    setText('f-beruf-hinweis', 'Wähl bitte noch den passenden Beruf aus der Liste.');
  return false;
}

// Init beim Seitenstart: die aufgerufene Adresse auswerten
window.addEventListener('DOMContentLoaded', async () => {
  if (TURNSTILE_SITEKEY) document.querySelectorAll('[data-turnstile-hinweis]').forEach(el => { el.hidden = false; });
  suchfelderEinrichten();
  ladeBewerteteBerufe();

  const pfad = location.pathname.replace(/\/+$/, '') || '/';
  const hash = location.hash;
  const alterParameter = new URLSearchParams(location.search).get('beruf');

  // 1. Berufsseite: /beruf/<slug>
  if (pfad.startsWith('/beruf/')) {
    const slug = pfad.slice(7);
    verlaufAktiv = false;
    const gefunden = await oeffneBerufPerSlug(slug, true);
    verlaufAktiv = true;
    if (gefunden) {
      history.replaceState({ seite: 'beruf', beruf: currentBeruf.name, gruppe: currentBeruf.berufsgruppe, dkz: currentBeruf.dkzId }, '', '/beruf/' + slugify(currentBeruf.name));
    } else {
      location.replace('/404.html');
    }
    return;
  }

  // 2. Alte Links weiterleiten: ?beruf=Name (Newsletter) und #beruf=Name
  const alterName = alterParameter || (hash.startsWith('#beruf=') ? decodeURIComponent(hash.slice(7)) : null);
  if (alterName) {
    try {
      const { data } = await sb.from('berufe').select('name, berufsgruppe, dkz_id').ilike('name', alterName).limit(10);
      const [b] = berufsuche.zusammenfassen(data);
      if (b) {
        showBeruf(b.name, b.berufsgruppe, b.dkz_id || '', true);
        history.replaceState({ seite: 'beruf', beruf: b.name, gruppe: b.berufsgruppe, dkz: b.dkz_id }, '', '/beruf/' + slugify(b.name));
        return;
      }
    } catch { /* weiter zur Startseite */ }
  }

  // 3. Feste Seiten: /bewerten, /impressum …  (auch alte #bewerten-Links)
  const seite = PFAD_SEITEN[pfad] || (hash && SEITEN_PFADE[hash.slice(1)] ? hash.slice(1) : null);
  // Wer von Google oder aus einer Anzeige direkt hier landet, kommt mit
  // „Zurück“ auch dorthin zurück. Früher schob die Seite unbemerkt die
  // Startseite dazwischen – das wertet Google seit Juni 2026 als Spam
  // („back button hijacking“).
  if (seite && seite !== 'home') {
    showPage(seite, true);
    history.replaceState({ seite, einstieg: true }, '', SEITEN_PFADE[seite]);
    return;
  }

  // 4. Startseite
  history.replaceState({ seite: 'home' }, '', '/');
  const m = SEITEN_META.home;
  setzeMeta({ titel: m.titel, beschreibung: m.beschreibung, pfad: '/' });
});

// Berufe mit Bewertungen als echte Links auf der Startseite –
// damit Google (und Besucher) sie finden
async function ladeBewerteteBerufe() {
  const box = document.getElementById('bewertete-berufe');
  const liste = document.getElementById('bewertete-berufe-liste');
  if (!box || !liste) return;
  try {
    const { data } = await bewertungenLesen(q => q
      .select('beruf_name, created_at')
      .order('created_at', { ascending: false })
      .limit(200));
    const namen = [...new Set((data || []).map(b => b.beruf_name).filter(Boolean))].slice(0, 24);
    if (!namen.length) return;
    liste.innerHTML = namen.map(n =>
      `<a href="/beruf/${slugify(n)}" data-intern class="beruf-link">${escHtml(n)}</a>`
    ).join('');
    box.style.display = 'block';
  } catch { /* Abschnitt bleibt verborgen */ }
}

// ── Tabs
function switchTab(el, tabId) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  switchTabByName(tabId);
}

function switchTabByName(tabId) {
  const tabs = ['tab-bewertungen','tab-gehalt','tab-skills','tab-diskussion','tab-stellen'];
  tabs.forEach(t => {
    const el = document.getElementById(t);
    if (el) el.style.display = t === tabId ? 'block' : 'none';
  });

  // Stellen erst laden wenn der Tab wirklich geöffnet wird
  if (tabId === 'tab-stellen') ladeStellen();
}

// Hält anonym fest, welche Berufsseiten geöffnet werden.
// Daraus entsteht die Sitemap – so findet Google die Seiten,
// die Menschen tatsächlich interessieren.
let zuletztProtokollierterBeruf = '';
function protokolliereBerufaufruf(name) {
  if (!name || name === zuletztProtokollierterBeruf) return;
  zuletztProtokollierterBeruf = name;
  setTimeout(() => {
    secureSubmit('suche', { begriff: name, treffer: 1, geoeffnet: name })
      .catch(() => { /* nicht kritisch */ });
  }, 1500);
}

// ════════════════════════════════════════
// SUCHPROTOKOLL (anonym, ohne Personenbezug)
// Speichert nur den Suchbegriff – hilft zu erkennen
// welche Berufe gesucht aber noch nicht bewertet sind
// ════════════════════════════════════════
let suchProtokollTimer = null;
let zuletztProtokolliert = '';

function protokolliereSuche(begriff, trefferAnzahl) {
  // Nur den finalen Suchbegriff protokollieren, nicht jeden Tastendruck
  clearTimeout(suchProtokollTimer);
  suchProtokollTimer = setTimeout(async () => {
    const q = (begriff || '').trim();
    if (q.length < 3 || q === zuletztProtokolliert) return;
    zuletztProtokolliert = q;
    try {
      await secureSubmit('suche', { begriff: q, treffer: trefferAnzahl });
    } catch { /* Protokoll ist nicht kritisch */ }
  }, 1200);
}

// ════════════════════════════════════════
// FALLBACK ÜBER STELLENANZEIGEN
//
// "Schadensachbearbeiter" ist keine Berufsbezeichnung der Klassifikation,
// aber dutzende Stellenanzeigen heißen so. Die Bundesagentur ordnet jede
// Anzeige einem Beruf zu ("hauptberuf"). Über diesen Umweg landet jemand,
// der seine eigene Stellenbezeichnung eingibt, trotzdem beim richtigen Beruf.
// ════════════════════════════════════════

// Merkt sich die gerade vorgeschlagene Zuordnung. Gespeichert wird sie erst,
// wenn der Besucher den Vorschlag auch anklickt – siehe suchfelderEinrichten().
let offenesSynonym = null;

function synonymBestaetigen(berufName) {
  if (!offenesSynonym) return;
  const s = offenesSynonym;
  offenesSynonym = null;
  secureSubmit('synonym', {
    begriff: s.begriff, hauptberuf: s.hauptberuf,
    beruf_name: berufName, stellen: s.stellen
  }).catch(() => { /* nicht kritisch */ });
}

// Liefert { hinweis, beruf } oder null. Aufgerufen von berufsuche.js, wenn die
// normale Suche nichts findet.
async function berufUeberStellenanzeigen(begriff, nochAktuell) {
  offenesSynonym = null;
  // Bruchstücke nicht nachschlagen: Beim Tippen von "Schadensachbearbeiter"
  // liefe das sonst auch für "schadensac" – und ordnet dann irgendetwas zu.
  if (begriff.length < 5) return null;
  // Tippt er weiter, bricht dieser Durchgang ab – der nächste übernimmt
  await new Promise(r => setTimeout(r, 600));
  if (!nochAktuell()) return null;

  let hauptberuf = null, stellen = 0, gemerkt = null, kandidaten = [];

  // 1. Haben wir diesen Begriff schon einmal aufgelöst?
  const { data: bekannt } = await sb.from('berufs_synonyme')
    .select('hauptberuf, beruf_name, stellen')
    .eq('begriff_lower', begriff.toLowerCase()).maybeSingle();
  if (bekannt) { gemerkt = bekannt; hauptberuf = bekannt.hauptberuf; stellen = bekannt.stellen || 0; }

  // 2. Sonst die Jobbörse fragen
  if (!hauptberuf) {
    try {
      const res = await fetch(SUPABASE_URL + '/functions/v1/jobs', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ beruf: begriff, size: 25, nurBerufe: true })
      });
      const d = await res.json();
      if (d.ok && d.berufe && d.berufe.length) {
        kandidaten = d.berufe.map(b => b.name);
        hauptberuf = kandidaten[0];
        stellen = d.gesamt || 0;
      }
    } catch { /* unten abgefangen */ }
  }
  if (!hauptberuf || !nochAktuell()) return null;

  // 3. Auf einen Beruf bei uns abbilden. Die beiden Systeme schreiben nicht
  //    gleich: Die Jobbörse sagt "Versicherungskaufmann/-frau", unsere Tabelle
  //    "Kaufmann/-frau - Versicherungen und Finanzanlagen". Damit kommt die
  //    normale Suche zurecht. Sie nennt außerdem mehrere Berufe pro Begriff,
  //    den häufigsten zuerst – der erste, den wir gut treffen, gewinnt.
  let beruf = null, naechstbester = null;
  if (gemerkt && gemerkt.beruf_name) {
    const { data } = await sb.from('berufe')
      .select('name, berufsgruppe, dkz_id').eq('name', gemerkt.beruf_name).limit(10);
    beruf = berufsuche.zusammenfassen(data)[0];
  }
  for (const k of (kandidaten.length ? kandidaten : [hauptberuf]).slice(0, 3)) {
    if (beruf || !nochAktuell()) break;
    const treffer = await berufsuche.suchen(sb, k, 5);
    beruf = berufsuche.passend(treffer);
    if (beruf) hauptberuf = k;
    naechstbester = naechstbester || treffer[0];
  }
  beruf = beruf || naechstbester;
  if (!beruf || !nochAktuell()) return null;

  // 4. Zuordnung vormerken. Gespeichert wird sie erst, wenn der Besucher
  //    den Vorschlag anklickt – dann hat ein Mensch sie bestätigt.
  offenesSynonym = gemerkt ? null : { begriff, hauptberuf, stellen };

  const anzahl = stellen > 0
    ? `Zu „${begriff}“ gibt es gerade ${stellen.toLocaleString('de-DE')} Stellenangebot${stellen === 1 ? '' : 'e'}. `
    : '';
  return { hinweis: anzahl + 'Am ehesten passt:', beruf };
}

// ════════════════════════════════════════
// ÄHNLICHE BERUFE – BERUFENET API
// ════════════════════════════════════════
async function loadAehnlicheBerufe(dkzId) {
  // Ähnliche Berufe aus der eigenen Datenbank:
  // gleiche Berufsgruppe + ähnlicher Wortstamm
  const widget = document.getElementById('similar-widget');
  const container = document.getElementById('similar-jobs-list');
  if (!widget || !container || !currentBeruf) return;

  const name = currentBeruf.name;
  const stamm = basisName(name).split(/\s+/)[0];
  if (!stamm || stamm.length < 4) { widget.style.display = 'none'; return; }

  try {
    // Wortanfang suchen, aber den aktuellen Beruf ausschließen
    const { data, error } = await sb
      .from('berufe')
      .select('name, berufsgruppe, dkz_id')
      .ilike('name_lower', '%' + stamm.toLowerCase().slice(0, Math.max(4, stamm.length - 2)) + '%')
      .limit(120);

    if (error || !data?.length) { widget.style.display = 'none'; return; }

    // Ohne Spezialisierungen (gleicher Stamm) – die hat schon das andere Widget
    const treffer = berufsuche.zusammenfassen(data)
      .filter(b => basisName(b.name) !== basisName(name)).slice(0, 5);

    if (!treffer.length) { widget.style.display = 'none'; return; }

    container.innerHTML = treffer.map(b =>
      `<div class="similar-job" onclick="showBeruf('${b.name.replace(/'/g, "\\'")}', '${b.berufsgruppe}', '${b.dkz_id || ''}')">
        <span class="sj-name">${escHtml(b.name)}</span>
      </div>`
    ).join('');
    widget.style.display = 'block';

  } catch {
    widget.style.display = 'none';
  }
}

// ── Kategorie-Suche (Browse ohne Suchbegriff)
// ── Stars (form)
const formStars = { expect: 0, overall: 0 };

// Was die Sterne bedeuten – erscheint neben der Auswahl
const STERN_TEXTE = {
  overall: ['', 'Würde ich nicht nochmal machen', 'Eher anstrengend', 'Geht so', 'Guter Job', 'Richtig guter Job']
};

// ── Erwartung: Schieberegler 1–10 ─────────────────────────────
// Ersetzt die fünf Sterne – zehn Stufen sind feiner, und ein Regler
// passt besser zu der Frage "wie viel davon": Das ist ein Anteil,
// keine Note.
const ERWARTUNG_TEXTE = ['',
  'Hat mit meiner Vorstellung nichts zu tun',
  'Fast nichts davon stimmt',
  'Wenig davon stimmt',
  'Eher anders als gedacht',
  'Teils, teils',
  'Etwas mehr bestätigt als nicht',
  'Größtenteils bestätigt',
  'Vieles genau so',
  'Fast genau wie erwartet',
  'Genau wie erwartet'
];

function reglerSetzen(wert) {
  const v = parseInt(wert, 10);
  if (!v || v < 1 || v > 10) return;
  formStars.expect = v;
  const box = document.getElementById('regler-erwartung');
  const feld = document.getElementById('f-erwartung');
  if (box) box.classList.add('gesetzt');
  if (feld) feld.style.setProperty('--fuellung', ((v - 1) / 9 * 100) + '%');
  setText('regler-wert', v + '/10');
  setText('regler-text', ERWARTUNG_TEXTE[v]);
  if (feld) feld.setAttribute('aria-valuetext', `${v} von 10: ${ERWARTUNG_TEXTE[v]}`);
  fortschrittAktualisieren();
}

// Am Handy stellt der Browser den Regler schon beim Berühren um – auch wenn
// jemand nur weiterscrollen will. So entstanden Angaben, die niemand gemacht
// hat, und „Bewertung gestartet“ zählte fürs bloße Vorbeiscrollen. Das iPhone
// macht es umgekehrt: Dort passiert nur etwas, wenn man genau den Knopf trifft.
// Deshalb rechnen wir Berührungen selbst aus. Es gilt, wer kurz antippt oder
// seitlich schiebt. Maus und Tastatur überlassen wir dem Browser.
function reglerEinrichten() {
  const feld = document.getElementById('f-erwartung');
  if (!feld) return;
  let finger = null;   // läuft gerade eine Berührung?

  // Der Wert unter dem Finger. Der Knopf ist rund 32 px breit und bleibt an
  // beiden Enden ganz auf der Leiste, daher der Rand.
  const wertBei = x => {
    const r = feld.getBoundingClientRect(), rand = 16;
    const anteil = (x - r.left - rand) / (r.width - 2 * rand);
    return Math.round(1 + 9 * Math.min(1, Math.max(0, anteil)));
  };
  const zuruecknehmen = () => {
    const { vorher, angabe } = finger;
    finger = null;
    feld.value = vorher;
    if (angabe) reglerSetzen(angabe);
    else { reglerZuruecksetzen(); fortschrittAktualisieren(); }
  };

  feld.addEventListener('pointerdown', e => {
    finger = e.pointerType === 'mouse' ? null
      : { x: e.clientX, y: e.clientY, vorher: feld.value, angabe: formStars.expect, schiebt: false };
  });
  feld.addEventListener('pointermove', e => {
    if (!finger) return;
    const dx = Math.abs(e.clientX - finger.x), dy = Math.abs(e.clientY - finger.y);
    if (dx > 8 && dx > dy * 1.5) finger.schiebt = true;
    if (finger.schiebt) { feld.value = wertBei(e.clientX); reglerSetzen(feld.value); }
  });
  feld.addEventListener('input', e => {
    if (!finger) { reglerSetzen(feld.value); return; }
    // Der Browser hat den Knopf mitten in der Berührung versetzt: zurück damit
    feld.value = finger.schiebt ? formStars.expect : finger.vorher;
    e.stopPropagation();
  });
  feld.addEventListener('pointerup', e => {
    if (!finger) { reglerSetzen(feld.value); return; }   // Maus: auch die Mitte (5) ist wählbar
    const dx = Math.abs(e.clientX - finger.x), dy = Math.abs(e.clientY - finger.y);
    const gewollt = finger.schiebt
      ? !(dy > 40 && dy > dx * 1.5)      // sonst war es doch ein Scrollversuch
      : Math.hypot(dx, dy) < 14;         // angetippt
    if (!gewollt) { zuruecknehmen(); return; }
    finger = null;
    feld.value = wertBei(e.clientX);
    feld.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Der Browser hat die Berührung zum Scrollen übernommen
  feld.addEventListener('pointercancel', () => { if (finger) zuruecknehmen(); });
}

function reglerZuruecksetzen() {
  formStars.expect = 0;
  const box = document.getElementById('regler-erwartung');
  const feld = document.getElementById('f-erwartung');
  if (box) box.classList.remove('gesetzt');
  if (feld) {
    feld.value = 5;
    feld.style.setProperty('--fuellung', '44.4%');
    feld.setAttribute('aria-valuetext', 'noch nicht gewählt');
  }
  setText('regler-wert', '–');
  setText('regler-text', 'Schieb den Regler');
}

// ── Gehalt: Monatsbrutto plus Sonderzahlungen ─────────────────
// Sonderzahlungen werden bewusst nicht in Euro abgefragt, sondern in
// Monatsgehältern – so kann man "Weihnachts- plus halbes Urlaubsgeld"
// angeben, ohne den Lohnzettel herauszusuchen.
function zahlDe(n) {
  return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

// "1 Monatsgehalt", aber "1,5 Monatsgehälter"
function monatsgehaelter(n) {
  return zahlDe(n) + (Number(n) === 1 ? ' Monatsgehalt' : ' Monatsgehälter');
}

// Was jemand ins Gehaltsfeld tippt: „3.500“, „3 500“, „3500,50“, „3.500,- €“.
// Vorher war das ein reines Zahlenfeld. Dort wurde aus „3.500“ eine 3 –
// gespeichert als 3 € im Monat.
const GEHALT_MIN = 100, GEHALT_AUFFAELLIG = 12000, GEHALT_MAX = 30000;
let gehaltBestaetigt = null;

function gehaltLesen() {
  const t = (document.getElementById('f-gehalt')?.value || '')
    .replace(/[^\d.,]/g, '')
    .replace(/[.,]+$/, '')
    .replace(/[.,]\d{1,2}$/, '');          // Cent weglassen
  return parseInt(t.replace(/[.,]/g, ''), 10) || null;
}

function gehaltVorschau() {
  const ziel = document.getElementById('gehalt-vorschau');
  if (!ziel) return;
  const monat = gehaltLesen();
  if (!monat) { ziel.textContent = ''; return; }

  // Sieht nach Jahresgehalt aus? Dann das Umrechnen anbieten.
  if (monat > GEHALT_AUFFAELLIG) {
    const zwoelftel = Math.round(monat / 12 / 10) * 10;
    ziel.innerHTML = zwoelftel <= GEHALT_MAX
      ? `${monat.toLocaleString('de-DE')} € im Monat? Falls das dein Jahresgehalt ist: `
        + `<button type="button" class="link-knopf" onclick="gehaltUebernehmen(${zwoelftel})">${zwoelftel.toLocaleString('de-DE')} € im Monat eintragen</button>`
      : 'Gemeint ist das Brutto pro Monat, zum Beispiel 3.200 €.';
    return;
  }
  if (monat < GEHALT_MIN) { ziel.textContent = 'Gemeint ist das Brutto pro Monat, zum Beispiel 3.200 €.'; return; }

  const bonusRoh = document.getElementById('f-bonus')?.value;
  if (bonusRoh === '' || bonusRoh == null) { ziel.textContent = ''; return; }
  const bonus = parseFloat(bonusRoh);
  const jahr = Math.round(monat * (12 + bonus) / 100) * 100;
  ziel.innerHTML = `Das macht rund <strong>${jahr.toLocaleString('de-DE')} € brutto im Jahr</strong> – ${monatsgehaelter(12 + bonus)}.`;
}

function gehaltUebernehmen(monat) {
  document.getElementById('f-gehalt').value = monat.toLocaleString('de-DE');
  gehaltVorschau();
}

// Beim Verlassen des Feldes einheitlich schreiben: 3500 → 3.500
function gehaltFormatieren() {
  const n = gehaltLesen();
  if (n) document.getElementById('f-gehalt').value = n.toLocaleString('de-DE');
}

function setStarForm(type, val) {
  formStars[type] = val;
  const sterne = document.querySelectorAll(`#stars-${type} .stern`);
  sterne.forEach((s, i) => {
    s.classList.toggle('aktiv', i < val);
    s.classList.remove('vorschau', 'gerade');
    if (i === val - 1) {
      // kurzer Pop nur beim angetippten Stern
      s.classList.add('gerade');
      s.addEventListener('animationend', () => s.classList.remove('gerade'), { once: true });
    }
  });
  const text = document.getElementById(`sterne-text-${type}`);
  if (text) { text.textContent = STERN_TEXTE[type][val] || 'Tipp einen Stern an'; text.classList.toggle('gesetzt', val > 0); }
  fortschrittAktualisieren();
}

// Vorschau beim Darüberfahren (Desktop) – Touch-Geräte überspringen das
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.sterne').forEach(gruppe => {
    const sterne = [...gruppe.querySelectorAll('.stern')];
    sterne.forEach((s, i) => {
      s.addEventListener('mouseenter', () => sterne.forEach((x, j) => x.classList.toggle('vorschau', j <= i)));
    });
    gruppe.addEventListener('mouseleave', () => sterne.forEach(x => x.classList.remove('vorschau')));
  });
  reglerEinrichten();
  fortschrittAktualisieren();

  // Für die Anzeigen-Auswertung: Jemand hat angefangen, das Formular
  // auszufüllen. Zählt einmal je Besuch (nur mit Einwilligung, nur der
  // Ereignisname, siehe einwilligung.js).
  const formular = document.getElementById('page-bewerten');
  const angefangen = e => {
    if (e.type === 'click' && !e.target.closest('.stern, .skill-opt, .toggle-opt')) return;
    formular.removeEventListener('input', angefangen);
    formular.removeEventListener('click', angefangen);
    // Direkt auf dem Formular gelandet: Ab jetzt stehen Eingaben auf dem
    // Spiel, und „Zurück“ (am iPhone ein Wisch vom Rand) würde sie ohne
    // Nachfrage verwerfen. Der Zwischenschritt sorgt dafür, dass wir fragen.
    if (history.state && history.state.seite === 'bewerten' && history.state.einstieg)
      history.pushState({ seite: 'bewerten' }, '', '/bewerten');
    if (window.werbung) werbung.bewertungGestartet();
  };
  formular.addEventListener('input', angefangen);
  formular.addEventListener('click', angefangen);
});

// Skill-Chip umschalten und Zähler aktualisieren
function skillWaehlen(el) {
  el.setAttribute('aria-pressed', String(el.classList.toggle('sel')));
  const n = document.querySelectorAll('#page-bewerten .skill-opt.sel').length;
  const z = document.getElementById('skill-zaehler');
  if (z) z.innerHTML = n ? `<strong>${n}</strong> ausgewählt` : '';
}

// Zeigt, wie weit der Pflichtteil ist – und markiert erledigte Schritte.
// Der Text zählt wie die Nummern auf der Seite, der Balken jede Antwort.
function fortschrittAktualisieren() {
  const beruf = !!formBeruf;
  const erwartung = formStars.expect > 0;
  const gesamt = formStars.overall > 0;
  const empfehlung = !!document.querySelector('#f-empfehlung .toggle-opt.sel');

  const punkte = [beruf, erwartung, gesamt, empfehlung];
  const schritte = [beruf, erwartung, gesamt && empfehlung];
  const fertig = punkte.filter(Boolean).length;

  const fuellung = document.getElementById('fortschritt-fuellung');
  const text = document.getElementById('fortschritt-text');
  const wrap = document.getElementById('fortschritt');
  if (fuellung) fuellung.style.width = (fertig / punkte.length * 100) + '%';
  if (text) text.textContent = fertig === punkte.length
    ? 'Alles da – du kannst abschicken'
    : `${schritte.filter(Boolean).length} von ${schritte.length} Schritten`;
  if (wrap) wrap.classList.toggle('fertig', fertig === punkte.length);

  // Schritt-Karten abhaken
  offeneMarkieren();
  // Stufe 2 (Gehalt) meldet sich noch über die Leiste unten
  const offenInStufe2 = document.querySelectorAll('#bewerten-mehr .schritt.fehlt');
  if (offenInStufe2.length) { offenInStufe2.forEach(el => el.classList.remove('fehlt')); hinweisSchliessen(); }
  document.getElementById('schritt-1')?.classList.toggle('erledigt', beruf);
  document.getElementById('schritt-2')?.classList.toggle('erledigt', erwartung);
  document.getElementById('schritt-4')?.classList.toggle('erledigt', gesamt && empfehlung);
}

// ── Toggle
function selectToggle(el, group) {
  el.closest('.toggle-group').querySelectorAll('.toggle-opt').forEach(o => {
    o.classList.remove('sel');
    o.setAttribute('aria-pressed', 'false');
  });
  el.classList.add('sel');
  el.setAttribute('aria-pressed', 'true');
  fortschrittAktualisieren();
}
