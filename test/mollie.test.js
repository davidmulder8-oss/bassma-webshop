'use strict';
/*
 * Test van de Mollie-koppeling met een NAGEBOOTSTE Mollie-API. Dit bewijst dat onze server de Mollie-regels volgt
 * (bedrag als tekst met 2 decimalen, melding als formulier met alleen een id, altijd zelf bij Mollie controleren).
 * Het bewijst niet dat jouw echte Mollie-account werkt: daarvoor gebruik je de testsleutel (test_...).
 * Uitvoeren: npm test
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createApp } = require('../lib/app');
const { open } = require('../lib/db');

const NOW0 = Date.UTC(2026, 9, 21, 10, 0);   /* woensdag 21 oktober 2026, 12:00 Nederlandse tijd */

function fakeMollie() {
  const st = { payments: {}, n: 0, calls: [], refunds: [] };
  const res = (status, obj) => ({ ok: status < 300, status, json: async () => obj });
  st.fetch = async (url, opts = {}) => {
    const u = String(url), method = (opts.method || 'GET').toUpperCase();
    if (!u.startsWith('https://api.mollie.com/v2/payments')) return res(500, {});
    assert.equal(opts.headers.Authorization, 'Bearer test_sleutel');
    if (method === 'POST' && u.endsWith('/v2/payments')) {
      const b = JSON.parse(opts.body), id = 'tr_test' + (++st.n);
      st.calls.push(b);
      assert.match(b.amount.value, /^\d+\.\d{2}$/);   /* Mollie wil het bedrag als tekst met 2 decimalen */
      assert.equal(b.amount.currency, 'EUR');
      assert.match(b.redirectUrl, /^https:\/\/shop\.test\/bedankt\.html\?o=/);
      assert.equal(b.webhookUrl, 'https://shop.test/api/webhook/mollie');
      st.payments[id] = { id, status: 'open', amount: b.amount, metadata: b.metadata };
      return res(201, { id, status: 'open', _links: { checkout: { href: 'https://www.mollie.test/checkout/' + id } } });
    }
    let m = /\/v2\/payments\/([^/?]+)\/refunds$/.exec(u);
    if (m && method === 'POST') { st.refunds.push(JSON.parse(opts.body)); return res(201, { id: 're_1' }); }
    m = /\/v2\/payments\/([^/?]+)$/.exec(u);
    if (m && method === 'GET') { const p = st.payments[m[1]]; return p ? res(200, p) : res(404, {}); }
    return res(500, {});
  };
  return st;
}

async function boot() {
  const mollie = fakeMollie(), printed = [];
  const db = open(':memory:');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bassma-mollie-'));
  const app = createApp({
    env: { MOLLIE_API_KEY: 'test_sleutel', PAYMENT_PROVIDER: 'mollie', PUBLIC_URL: 'https://shop.test', PRINTER_HOST: 'printer.local' },
    db, dataDir, deps: { fetch: mollie.fetch, now: () => NOW0 },
    sendRaw: async (host, port, buf) => { printed.push(buf.toString('latin1')); }
  });
  await new Promise((r) => app.server.listen(0, r));
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const stop = () => { app.stop(); fs.rmSync(dataDir, { recursive: true, force: true }); };
  return { app, db, mollie, printed, base, stop };
}

const ORDER = { items: [{ id: 'wraps|Shoarma', qty: 1, menu: true }], type: 'pickup', slot: { date: '2026-10-21', time: '18:00' }, customer: { name: 'Test Klant', phone: '0612345678', email: 'klant@example.com' }, payment: 'online', method: 'ideal' };

test('Mollie: iDEAL starten, melding als formulier, pas na controle bij Mollie bon en betaald', async () => {
  const c = await boot();
  const cfg = await (await fetch(c.base + '/api/config')).json();
  assert.equal(cfg.payment.provider, 'mollie');
  assert.equal(cfg.payment.available, true);
  assert.ok(cfg.payment.methods.some((m) => m.id === 'ideal'));

  const r = await fetch(c.base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'mollie-test-1' }, body: JSON.stringify(ORDER) });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.checkoutUrl, 'https://www.mollie.test/checkout/tr_test1');
  assert.equal(c.mollie.calls[0].method, 'ideal');
  assert.equal(c.mollie.calls[0].amount.value, '14.90');

  const webhook = (body) => fetch(c.base + '/api/webhook/mollie', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const order = () => c.db.prepare('SELECT * FROM orders WHERE checkout_id = ?').get('tr_test1');

  /* een melding terwijl Mollie nog "open" zegt, verandert niets (we vertrouwen alleen Mollie zelf) */
  assert.equal((await webhook('id=tr_test1')).status, 200);
  await new Promise((r2) => setTimeout(r2, 100));
  assert.equal(order().pay_status, 'pending');
  assert.equal(c.printed.length, 0);

  /* onzin of een vreemd id wordt stil genegeerd */
  assert.equal((await webhook('id=iets-anders')).status, 200);
  assert.equal((await webhook('')).status, 200);

  /* Mollie zegt "paid": nu is de bestelling betaald en komt de bon */
  c.mollie.payments.tr_test1.status = 'paid';
  assert.equal((await webhook('id=tr_test1')).status, 200);
  const t0 = Date.now();
  while (order().pay_status !== 'paid' && Date.now() - t0 < 3000) await new Promise((r2) => setTimeout(r2, 20));
  assert.equal(order().pay_status, 'paid');
  const t1 = Date.now();
  while (!c.printed.length && Date.now() - t1 < 3000) await new Promise((r2) => setTimeout(r2, 20));
  assert.equal(c.printed.length, 1);

  /* dezelfde melding nog eens: geen tweede bon */
  assert.equal((await webhook('id=tr_test1')).status, 200);
  await new Promise((r2) => setTimeout(r2, 150));
  assert.equal(c.printed.length, 1);
  c.stop();
});

test('Mollie: geannuleerde betaling blijft onbetaald en maakt geen bon', async () => {
  const c = await boot();
  await fetch(c.base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'mollie-test-2' }, body: JSON.stringify(ORDER) });
  c.mollie.payments.tr_test1.status = 'canceled';
  await fetch(c.base + '/api/webhook/mollie', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'id=tr_test1' });
  await new Promise((r) => setTimeout(r, 200));
  const o = c.db.prepare('SELECT * FROM orders WHERE checkout_id = ?').get('tr_test1');
  assert.notEqual(o.pay_status, 'paid');
  assert.equal(c.printed.length, 0);
  c.stop();
});
