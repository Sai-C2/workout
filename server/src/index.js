// Workout sync + daily alarm. One small storage box per linked group of devices; no dependencies, no secrets to set up.
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };

/* ---------- when does the alarm go off next? ---------- */
const wall = (t, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) };
export function nextFire(time, tz, after) {
  const [h, m] = time.split(':').map(Number), now = new Date(wall(after, tz));
  for (let d = 0; d < 3; d++) {
    const want = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + d, h, m);
    let t = want; for (let i = 0; i < 3; i++) t += want - wall(t, tz); // settles across clock changes
    if (t > after) return t;
  }
  return after + 864e5;
}

/* ---------- Web Push (RFC 8291 + 8292) ---------- */
async function hkdf(salt, ikm, info, n) { const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8)) }
export async function seal(sub, text) {
  const ua = un64(sub.p256dh), me = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const them = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: them }, me.privateKey, 256));
  const ikm = await hkdf(un64(sub.auth), secret, join(enc.encode('WebPush: info\0'), ua, pub), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, ct);
}
async function push(sub, msg, vapid, site) {
  const head = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(enc.encode(JSON.stringify({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 43200, sub: site })));
  const k = await crypto.subtle.importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(head)));
  return fetch(sub.endpoint, { method: 'POST', body: await seal(sub, JSON.stringify(msg)), headers: { Authorization: `vapid t=${head}.${sig}, k=${vapid.pub}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '1800', Urgency: 'high', Topic: 'workout' } });
}
const PUSH = /(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const okSub = (s, env) => { try { const u = new URL(s.endpoint); return (u.protocol === 'https:' && PUSH.test(u.hostname) || env.TEST_PUSH && u.origin === env.TEST_PUSH) && un64(s.p256dh).length === 65 && un64(s.auth).length === 16 } catch { return false } };
const okTz = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return typeof z === 'string' } catch { return false } };

/* ---------- storage box ---------- */
export class Box {
  constructor(state, env) { this.s = state.storage; this.env = env }
  box(name) { return this.env.BOX.get(this.env.BOX.idFromName(name)) }
  async vapid() { return (await this.box('vapid').fetch('https://x/vapid')).json() }
  async fetch(req) {
    const u = new URL(req.url), op = u.pathname.slice(1), b = req.method === 'GET' ? {} : await req.json(), J = (x, status = 200) => Response.json(x, { status });
    if (op === 'vapid') {
      let v = await this.s.get('vapid');
      if (!v) { const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']); v = { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }; await this.s.put('vapid', v) }
      return J(v);
    }
    if (op === 'hold') { await this.s.put('key', b.key); await this.s.setAlarm(Date.now() + 6e5); return J({}) }
    if (op === 'take') { const key = await this.s.get('key'); await this.s.deleteAll(); return key ? J({ key }) : J({ error: 'code' }, 404) }
    const rev = await this.s.get('rev') || 0, alarm = await this.s.get('alarm') || null, subs = await this.s.get('subs') || {};
    const out = async x => ({ rev, alarm: await this.s.get('alarm') || null, devices: Object.keys(await this.s.get('devs') || {}).length, ...x });
    if (op === 'get') { const v = await this.vapid(), devs = await this.s.get('devs') || {}, d = u.searchParams.get('dev'); if (d && !devs[d] && Object.keys(devs).length < 12) { devs[d] = 1; await this.s.put('devs', devs) } return J(await out({ doc: +u.searchParams.get('rev') === rev ? null : await this.s.get('doc') || null, vapid: v.pub })) }
    if (op === 'put') { if (b.rev !== rev) return J(await out({ doc: await this.s.get('doc') || null }), 409); await this.s.put({ doc: b.doc, rev: rev + 1 }); return J(await out({ rev: rev + 1 })) }
    if (op === 'alarm') {
      const a = b.alarm; if (!a || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) || !okTz(a.tz)) return J({ error: 'alarm' }, 400);
      const n = { on: !!a.on, time: a.time, repeat: a.repeat !== false, tz: a.tz, next: null }; if (n.on) n.next = nextFire(n.time, n.tz, Date.now());
      await this.s.put('alarm', n); if (n.on) await this.s.setAlarm(n.next); else await this.s.deleteAlarm(); return J(await out());
    }
    if (op === 'sub') { if (!okSub(b.sub, this.env)) return J({ error: 'sub' }, 400); for (const k in subs) if (subs[k].endpoint === b.sub.endpoint) delete subs[k]; if (Object.keys(subs).length >= 12) return J({ error: 'many' }, 400); subs[b.dev] = { endpoint: b.sub.endpoint, p256dh: b.sub.p256dh, auth: b.sub.auth }; await this.s.put('subs', subs); return J(await out()) }
    if (op === 'test') { const r = subs[b.dev] ? await this.ring({ [b.dev]: subs[b.dev] }, true) : 0; return J({ sent: r }) }
    if (op === 'leave') { const devs = await this.s.get('devs') || {}; delete devs[b.dev]; delete subs[b.dev]; await this.s.put({ devs, subs }); if (!Object.keys(devs).length) { await this.s.deleteAlarm(); await this.s.deleteAll() } return J({}) }
    return J({ error: 'op' }, 404);
  }
  async ring(list, test) {
    const v = await this.vapid(); let sent = 0; const gone = [];
    await Promise.all(Object.entries(list).map(async ([d, s]) => { try { const r = await push(s, { test: !!test }, v, this.env.SITE); if (r.ok) sent++; else if (r.status === 404 || r.status === 410) gone.push([d, s.endpoint]); else console.log('push', r.status, await r.text()) } catch (e) { console.log('push', e.message) } }));
    if (gone.length) { const subs = await this.s.get('subs') || {}; for (const [d, e] of gone) if (subs[d]?.endpoint === e) delete subs[d]; await this.s.put('subs', subs) }
    return sent;
  }
  async alarm() {
    const a = await this.s.get('alarm'); if (!a) { if (await this.s.get('key')) await this.s.deleteAll(); return }
    if (!a.on || !a.next) return; const due = a.next;
    if (Date.now() < due - 1000) { await this.s.setAlarm(due); return } // Cloudflare can run an alarm twice: the second run must not ring or skip a day
    // book the next one first, so a failed or repeated run can never ring twice or stop the daily alarm
    if (a.repeat) { a.next = nextFire(a.time, a.tz, Math.max(Date.now(), due)); await this.s.put('alarm', a); await this.s.setAlarm(a.next) } else { a.on = false; a.next = null; await this.s.put('alarm', a) }
    if (Date.now() - due < 18e5) await this.ring(await this.s.get('subs') || {});
  }
}

/* ---------- web front ---------- */
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', ID = /^[0-9a-f]{32}$/;
export default {
  async fetch(req, env) {
    const u = new URL(req.url), site = new URL(env.SITE).origin, H = { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Headers': 'content-type,x-key', 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const J = (x, status = 200) => Response.json(x, { status, headers: H });
    if (req.method === 'OPTIONS') return new Response(null, { headers: H });
    if (u.pathname === '/') return new Response('Workout sync is running.', { headers: H });
    if (req.headers.get('Origin') !== site) return J({ error: 'origin' }, 403);
    try {
      const box = n => env.BOX.get(env.BOX.idFromName(n)), op = u.pathname.slice(1), send = (n, o, body, q = '') => box(n).fetch('https://x/' + o + q, body ? { method: 'POST', body: JSON.stringify(body) } : {});
      let b = null; if (req.method === 'POST') { const t = await req.text(); if (t.length > 15e5) return J({ error: 'big' }, 413); b = JSON.parse(t) }
      if (op === 'join' && b) { const c = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return J({ error: 'code' }, 404); const r = await send('p:' + c, 'take', {}); return J(await r.json(), r.status) }
      const key = req.headers.get('x-key') || ''; if (!ID.test(key)) return J({ error: 'key' }, 401);
      if (b?.dev != null && !ID.test(b.dev)) return J({ error: 'dev' }, 400);
      if (op === 'pair' && b) { const code = [...crypto.getRandomValues(new Uint8Array(6))].map(x => ABC[x % ABC.length]).join(''); await send('p:' + code, 'hold', { key }); return J({ code }) }
      if (op === 'get' && !b) { const d = u.searchParams.get('dev'), r = await send('g:' + key, 'get', null, `?rev=${+u.searchParams.get('rev') || 0}${ID.test(d) ? '&dev=' + d : ''}`); return J(await r.json(), r.status) }
      if (['put', 'alarm', 'sub', 'test', 'leave'].includes(op) && b && (['put', 'alarm'].includes(op) || b.dev)) { const r = await send('g:' + key, op, b); return J(await r.json(), r.status) }
      return J({ error: 'op' }, 404);
    } catch (e) { console.log(e.stack); return J({ error: 'server' }, 500) }
  }
};
