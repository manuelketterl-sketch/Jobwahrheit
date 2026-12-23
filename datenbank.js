// ════════════════════════════════════════
// DATENBANK LESEN
//
// Die öffentliche Seite liest aus der Supabase-Datenbank. Bisher holte sie
// dafür bei jedem Besuch die komplette Supabase-Bibliothek von einem fremden
// Server (jsDelivr), und solange die lud, blieb der Bildschirm weiß.
// Gebraucht werden davon nur ein paar Abfragen. Die stehen hier, mit
// denselben Namen wie in der Bibliothek: schneller da, und beim Besuch geht
// keine IP-Adresse mehr an jsDelivr.
//
// Arbeitgeberbereich und Verwaltung nutzen weiter die Bibliothek, weil dort
// die Anmeldung dranhängt.
// ════════════════════════════════════════
window.datenbank = (adresse, schluessel) => {
  const kopf = { apikey: schluessel, Authorization: 'Bearer ' + schluessel, Accept: 'application/json' };

  // Wirft nie: Netzfehler kommen wie Datenbankfehler in „error“ zurück
  async function holen(url, optionen = {}) {
    try {
      const r = await fetch(url, { ...optionen, headers: { ...kopf, ...optionen.headers } });
      const text = await r.text();
      const inhalt = text ? JSON.parse(text) : null;
      return r.ok
        ? { data: inhalt, error: null }
        : { data: null, error: inhalt || { message: 'HTTP ' + r.status } };
    } catch (e) {
      return { data: null, error: { message: String((e && e.message) || e) } };
    }
  }

  class Abfrage {
    constructor(tabelle) {
      this.url = new URL(adresse + '/rest/v1/' + tabelle);
      this.einzeln = false;
    }
    mit(schluesselwort, wert) { this.url.searchParams.append(schluesselwort, wert); return this; }

    select(spalten) { return this.mit('select', (spalten || '*').replace(/\s+/g, '')); }
    eq(spalte, wert) { return this.mit(spalte, 'eq.' + wert); }
    ilike(spalte, muster) { return this.mit(spalte, 'ilike.' + muster); }
    in(spalte, werte) {
      const liste = werte.map(w => /[,()"\\]/.test(w) ? '"' + String(w).replace(/["\\]/g, '\\$&') + '"' : w);
      return this.mit(spalte, 'in.(' + liste.join(',') + ')');
    }
    // Ausdruck wie in der Bibliothek: "a.eq.1,and(b.eq.2,c.eq.3)"
    or(ausdruck) { return this.mit('or', '(' + ausdruck + ')'); }
    order(spalte, { ascending = true } = {}) { return this.mit('order', spalte + (ascending ? '.asc' : '.desc')); }
    limit(anzahl) { return this.mit('limit', anzahl); }
    maybeSingle() { this.einzeln = true; return this.limit(1); }

    // Damit „await“ direkt hinter der Abfrage funktioniert
    then(fertig, fehler) {
      return holen(this.url)
        .then(a => this.einzeln && !a.error ? { data: (a.data && a.data[0]) || null, error: null } : a)
        .then(fertig, fehler);
    }
  }

  return {
    from: tabelle => new Abfrage(tabelle),
    rpc: (name, daten) => holen(adresse + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(daten || {})
    })
  };
};
