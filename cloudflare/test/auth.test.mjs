import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare, Log, LogLevel } from 'miniflare';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const bundled = (await build({entryPoints:[resolve(root,'test/harness.mjs')],bundle:true,format:'esm',platform:'browser',target:'es2022',external:['cloudflare:workers'],write:false})).outputFiles[0].text;
const origin = 'https://bernie8026.github.io';
const password = randomBytes(32).toString('base64url');
const adminToken = randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('hex');
const bindings = {
  SITE_ORIGIN: origin,
  ARCHIVE_ID: 'c77a1599-531a-40f5-bf58-614d0aed2524',
  ARCHIVE_KEY_B64: randomBytes(32).toString('base64'),
  IP_HMAC_KEY_B64: randomBytes(32).toString('base64'),
  ADMIN_TOKEN_SHA256: hash(adminToken),
};
function instance(overrides = {}, persist, outboundService) {
  return new Miniflare({
    name: 'lunarvow-auth-test',
    modules: true,
    script: bundled,
    // Pinned workerd's newest supported date; production uses 2026-11-01.
    compatibilityDate: '2026-07-30',
    durableObjects: { IP_GUARD: { className: 'TestGuard', useSQLite: true }, PASSKEYS:{className:'TestRegistry',useSQLite:true} },
    durableObjectsPersist: persist,
    cf: false, outboundService,
    bindings: { ...bindings, ...overrides },
    log: new Log(LogLevel.NONE),
  });
}
let mf;
before(async () => { mf = instance(); await mf.ready; });
after(async () => { await mf?.dispose(); });

async function call(path, { ip = '192.0.2.1', body, headers = {}, method, target = mf } = {}) {
  const response = await target.dispatchFetch(`https://auth.test${path}`, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    headers: { Origin: origin, 'CF-Connecting-IP': ip,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const value = response.status === 204 ? null : await response.json();
  return { response, value };
}
const unlock = (ip, supplied = 'incorrect', extra = {}) => call('/v1/unlock', {
  ip, body: { password: supplied, archiveId: bindings.ARCHIVE_ID }, ...extra,
});
async function seedLegacyLock(ip, failures, cooldown = false, target = mf) {
  const url = new URL('https://auth.test/__test/state');
  url.searchParams.set('ip', ip);
  url.searchParams.set('failures', String(failures));
  if (cooldown) url.searchParams.set('cooldown', '1');
  assert.equal((await target.dispatchFetch(url.href)).status, 200);
}
function denied(result, status, code) {
  assert.equal(result.response.status, status);
  assert.equal(result.value.code, code);
  assert.equal(result.value.ok, false);
  assert.ok(!('key' in result.value));
  assert.match(result.response.headers.get('cache-control'), /no-store/);
}

const humanRoute = '/v1/portfolio/verification';
const sitekey = randomBytes(18).toString('base64url');
const secret = randomBytes(24).toString('base64url');
const humanBindings = {
  PORTFOLIO_TURNSTILE_SITEKEY: sitekey, PORTFOLIO_TURNSTILE_SECRET: secret,
  AUTH_PASSWORD_SHA256: hash(password),
  LUNAR_VAULT_ARCHIVE_ID: 'separate-original-archive',
  LUNAR_VAULT_KEY_B64: randomBytes(32).toString('base64'),
  LUNAR_VAULT_PASSWORD_SHA256: hash('different-password'),
};
const proof = { archiveId: bindings.ARCHIVE_ID, token: 'test-response' };
const valid = { success: true, hostname: new URL(origin).hostname, action: 'portfolio_open', cdata: bindings.ARCHIVE_ID };

test('only a server-verified, single-use Turnstile response releases the portfolio key', async t => {
  const requests = [];
  const target = instance(humanBindings, undefined, async req => {
    requests.push({ url: req.url, method: req.method, params: Object.fromEntries(new URLSearchParams(await req.text())) });
    return Response.json(requests.length === 1 ? valid : { success: false, 'error-codes': ['timeout-or-duplicate'] });
  });
  t.after(() => target.dispose());
  const get = await call(humanRoute, { target });
  assert.deepEqual(get.value, { ok: true, sitekey, archiveId: bindings.ARCHIVE_ID, action: valid.action });
  assert.match(get.response.headers.get('Cache-Control'), /no-store/);
  const preflight = await call(humanRoute, { target, method: 'OPTIONS' });
  assert.equal(preflight.response.status, 204);
  assert.equal(preflight.response.headers.get('access-control-allow-origin'), origin);
  const result = await call(humanRoute, { target, body: proof, headers: { 'X-Forwarded-For': '192.0.2.9' } });
  assert.deepEqual(requests, [{ method: 'POST', url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    params: { secret, response: proof.token, remoteip: '192.0.2.1' } }]);
  assert.deepEqual(result.value, { ok: true, archiveId: bindings.ARCHIVE_ID, key: bindings.ARCHIVE_KEY_B64 });
  assert.match(result.response.headers.get('Cache-Control'), /no-store/);
  denied(await call(humanRoute, { target, body: proof }), 403, 'verification_failed');
  assert.equal(requests.length, 2);
});

test('wrong hostname, action, archive, failed or unavailable Siteverify all fail closed', async t => {
  let reply;
  const target = instance(humanBindings, undefined, () => reply);
  t.after(() => target.dispose());
  for (const change of [{ hostname: 'example.org' }, { action: 'other' }, { cdata: 'other-archive' },
    { success: 'true' }, { success: false }, { cdata: undefined }]) {
    reply = Response.json({ ...valid, ...change });
    denied(await call(humanRoute, { target, body: proof }), 403, 'verification_failed');
  }
  for (reply of [new Response('not-json'), Response.json(valid, { status: 503 }),
      Response.redirect('https://example.org/redirected')]) {
    denied(await call(humanRoute, { target, body: proof }), 503, 'verification_unavailable');
  }
});

test('portfolio verification rejects bad requests and never opens the other archive', async t => {
  let count = 0;
  const target = instance(humanBindings, undefined, () => { count++; return Response.json(valid); });
  t.after(() => target.dispose());
  const lunarId = humanBindings.LUNAR_VAULT_ARCHIVE_ID;
  denied(await call(humanRoute, { target, body: { ...proof, archiveId: lunarId } }), 409, 'archive_mismatch');
  denied(await call(humanRoute, { target, method: 'DELETE' }), 405, 'method_not_allowed');
  denied(await call(humanRoute, { target, body: proof, headers: { Origin: 'https://example.org' } }), 403, 'origin_not_allowed');
  for (const token of [null, undefined, '', true, ' ', 'x'.repeat(2049)]) {
    denied(await call(humanRoute, { target, body: { ...proof, token } }), 400, 'invalid_request');
  }
  denied(await call(humanRoute, { target, body: { ...proof, token: 'x'.repeat(4096) } }), 413, 'body_too_large');
  for (const path of ['/v1/unlock', '/v1/passkeys/auth/options', '/v1/passkeys/auth/verify',
      '/v1/passkeys/register/options', '/v1/passkeys/register/verify']) {
    denied(await call(path, { target, body: { ...proof, password } }), 410, 'human_verification_required');
  }
  const lunar = await call('/v1/unlock', { target, body: { archiveId: lunarId, password: 'different-password' } });
  assert.equal(lunar.value.key, humanBindings.LUNAR_VAULT_KEY_B64);
  assert.equal(count, 0);
});

test('missing or dummy Turnstile bindings never issue keys', async t => {
  denied(await call(humanRoute, { body: proof }), 503, 'verification_unavailable');
  for (const missing of [{ PORTFOLIO_TURNSTILE_SECRET: '' }, { PORTFOLIO_TURNSTILE_SITEKEY: '1x00000000000000000000AA' },
      { PORTFOLIO_TURNSTILE_SECRET: '1x0000000000000000000000000000000AA' }]) {
    const target = instance({ ...humanBindings, ...missing }, undefined, () => Response.json(valid));
    t.after(() => target.dispose());
    denied(await call(humanRoute, { target }), 503, 'verification_unavailable');
    denied(await call(humanRoute, { target, body: proof }), 503, 'verification_unavailable');
    denied(await unlock('192.0.2.17', password, { target }), 410, 'human_verification_required');
  }
});

test('Turnstile throttling is separate from lifetime password failures and passkey limits', async t => {
  const target = instance(humanBindings, undefined, () => Response.json({success:false}));
  t.after(() => target.dispose());
  for (let i = 0; i < 20; i++) {
    denied(await call(humanRoute, { target, body: proof }), 403, 'verification_failed');
  }
  const throttled = await call(humanRoute, { target, body: proof });
  denied(throttled, 429, 'rate_limited');
  assert(Number(throttled.response.headers.get('retry-after')) > 0);
  assert.equal((await call('/v1/status', { target })).value.failures, 0);
  const check = await call('/v1/passkeys/auth/options', { target, body: { archiveId: humanBindings.LUNAR_VAULT_ARCHIVE_ID } });
  assert.equal(check.value.code, 'no_passkeys');
});

test('password access is opt-in, verifies server-side and releases only the selected archive key', async () => {
  const lunarPassword = randomBytes(32).toString('base64url');
  const lunar = { LUNAR_VAULT_ARCHIVE_ID:'5a384e78-5555-4222-aaaa-cb2bf52644dc',
    LUNAR_VAULT_KEY_B64:randomBytes(32).toString('base64'), LUNAR_VAULT_PASSWORD_SHA256:hash(lunarPassword) };
  const enabled = instance({ AUTH_PASSWORD_SHA256: hash(password), ...lunar });
  try {
    await enabled.ready;
    denied(await unlock('192.0.2.2', password), 410, 'passkey_required');
    for (const [archiveId, supplied, key] of [
      [bindings.ARCHIVE_ID,password,bindings.ARCHIVE_KEY_B64],
      [lunar.LUNAR_VAULT_ARCHIVE_ID,lunarPassword,lunar.LUNAR_VAULT_KEY_B64]
    ]) {
      const result = await call('/v1/unlock',{target:enabled,ip:'192.0.2.3',body:{archiveId,password:supplied}});
      assert.equal(result.response.status,200);
      assert.deepEqual(result.value,{ok:true,archiveId,key,failures:0});
      assert.match(result.response.headers.get('cache-control'),/no-store/);
    }
    denied(await call('/v1/unlock',{target:enabled,ip:'192.0.2.4',body:{archiveId:lunar.LUNAR_VAULT_ARCHIVE_ID,password}}),401,'invalid_password');
    denied(await unlock('192.0.2.5','incorrect',{target:enabled}),401,'invalid_password');
    const before = await call('/v1/status',{target:enabled,ip:'192.0.2.6'});
    for (const value of [null,'','x'.repeat(513)]) denied(await unlock('192.0.2.6',value,{target:enabled}),400,'invalid_request');
    assert.equal((await call('/v1/status',{target:enabled,ip:'192.0.2.6'})).value.failures,before.value.failures);
  } finally { await enabled.dispose(); }
});

test('password attempts are atomic: third failure locks five minutes and lifetime tenth requires owner recovery', async () => {
  const enabled=instance({AUTH_PASSWORD_SHA256:hash(password)});
  try {
    await enabled.ready;
    const ip='192.0.2.7';
    const results=await Promise.all(Array.from({length:8},()=>unlock(ip,'incorrect',{target:enabled})));
    assert.equal(results.filter(r=>r.value.code==='invalid_password').length,2);
    assert.equal(results.filter(r=>r.value.code==='cooldown').length,6);
    const cooled=await unlock(ip,password,{target:enabled});denied(cooled,429,'cooldown');
    assert.equal(cooled.value.failures,3);assert(cooled.value.retryAfterSeconds>=299);
    await seedLegacyLock(ip,9,false,enabled);
    denied(await unlock(ip,'incorrect',{target:enabled}),403,'permanent_lock');
    denied(await unlock(ip,password,{target:enabled}),403,'permanent_lock');
    const reset=await call('/v1/admin/unblock',{target:enabled,ip,body:{ip:'self'},headers:{Authorization:'Bearer '+adminToken}});
    assert.equal(reset.response.status,200);
    assert.equal((await unlock(ip,password,{target:enabled})).response.status,200);
  } finally {await enabled.dispose();}
});

test('legacy cooldown and permanent records retain their status and expire or unblock as intended', async () => {
  const ip = '192.0.2.10';
  await seedLegacyLock(ip, 3, true);
  const status = await call('/v1/status', { ip });
  denied(status, 429, 'cooldown');
  assert.equal(status.value.failures, 3);
  assert.ok(status.value.retryAfterSeconds >= 299 && status.value.retryAfterSeconds <= 300);
  assert.equal(status.response.headers.get('retry-after'), String(status.value.retryAfterSeconds));
  assert.match(status.response.headers.get('access-control-expose-headers'), /Date, Retry-After/);
  await seedLegacyLock(ip, 3);
  assert.equal((await call('/v1/status', { ip })).value.code, 'ready');
  await seedLegacyLock(ip, 10);
  denied(await call('/v1/status', { ip }), 403, 'permanent_lock');
  assert.equal((await call('/v1/status', { ip: '192.0.2.11' })).value.failures, 0);
});

test('IP identity is normalized, ignores browser IP overrides, and rejects missing or invalid platform IP', async () => {
  await seedLegacyLock('2001:0DB8:0000:0000:0000:0000:0000:0001', 1);
  let status = await call('/v1/status', { ip: '2001:db8::1' });
  assert.equal(status.value.failures, 1);
  await seedLegacyLock('::ffff:192.0.2.30', 1);
  status = await call('/v1/status', { ip: '192.0.2.30' });
  assert.equal(status.value.failures, 1);
  status = await call('/v1/status', { ip: '192.0.2.30', headers: {
    'X-Forwarded-For': '192.0.2.32', 'X-Real-IP': '192.0.2.32',
  } });
  assert.equal(status.value.failures, 1);
  denied(await call('/v1/status', { ip: 'invalid-ip' }), 400, 'invalid_ip');
  denied(await call('/v1/status', { ip: '192.0.2.1, 192.0.2.2' }), 400, 'invalid_ip');
  // Miniflare injects a platform header, so the local harness explicitly removes it.
  const missing = await mf.dispatchFetch('https://auth.test/__test/no-ip', { headers: { Origin: origin } });
  assert.equal(missing.status, 503);
});

test('stale archive, malformed and oversized passkey requests fail without a key', async () => {
  const path = '/v1/passkeys/auth/options', ip = '192.0.2.40';
  denied(await call(path, { ip, body: { archiveId: 'stale-archive-generation' } }), 409, 'archive_mismatch');
  denied(await call(path, { ip, body: '{' }), 400, 'invalid_request');
  denied(await call(path, { ip, body: { archiveId: bindings.ARCHIVE_ID, other: 'x'.repeat(17000) } }), 413, 'body_too_large');
  denied(await call(path, { ip, body: 'bad', headers: { 'Content-Type': 'text/plain' } }), 415, 'json_required');
  assert.equal((await call('/v1/status', { ip })).value.failures, 0);
});

test('only exact configured browser origins get CORS access and password preflight is allowed', async () => {
  const path = '/v1/passkeys/auth/options';
  denied(await call(path, { headers: { Origin: 'https://evil.test' }, body: {} }), 403, 'origin_not_allowed');
  denied(await call(path, { headers: { Origin: 'https://bernie8026.github.io.evil.test' }, body: {} }), 403, 'origin_not_allowed');
  const preflight = await call(path, { method: 'OPTIONS' });
  assert.equal(preflight.response.status, 204);
  assert.equal(preflight.response.headers.get('access-control-allow-origin'), origin);
  assert.equal(preflight.response.headers.get('access-control-allow-credentials'), null);
  assert.equal((await call('/v1/unlock', { method: 'OPTIONS' })).response.status,204);
  const noOrigin = await mf.dispatchFetch('https://auth.test/v1/status');
  assert.equal(noOrigin.status, 403);
});

test('manual recovery requires independent admin token and can reset persisted legacy locks', async () => {
  const ip = '192.0.2.60';
  await seedLegacyLock(ip, 10);
  denied(await call('/v1/admin/unblock', { ip, body: { ip: 'self' } }), 401, 'unauthorized');
  denied(await call('/v1/admin/unblock', { ip, body: { ip: 'self' }, headers: { Authorization: `Bearer ${password}` } }), 401, 'unauthorized');
  denied(await call('/v1/status', { ip }), 403, 'permanent_lock');
  const clear = await call('/v1/admin/unblock', { ip, body: { ip: 'self' }, headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(clear.response.status, 200);
  assert.equal(clear.value.failures, 0);
  assert.ok(!('key' in clear.value));
  assert.equal((await call('/v1/status', { ip })).value.code, 'ready');
  await seedLegacyLock('2001:db8::60', 3, true);
  const targetClear = await call('/v1/admin/unblock', { ip, body: { ip: '2001:0db8:0:0:0:0:0:60' }, headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(targetClear.response.status, 200);
  assert.equal((await call('/v1/status', { ip: '2001:db8::60' })).value.failures, 0);
});

test('legacy lock records survive actual workerd disposal and restart with SQLite persistence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lunarvow-auth-test-'));
  let persistent;
  try {
    persistent = instance({}, directory);
    await persistent.ready;
    await seedLegacyLock('192.0.2.70', 3, true, persistent);
    await persistent.dispose();
    persistent = instance({}, directory);
    await persistent.ready;
    const status = await call('/v1/status', { ip: '192.0.2.70', target: persistent });
    denied(status, 429, 'cooldown');
    assert.equal(status.value.failures, 3);
  } finally {
    await persistent?.dispose();
    await rm(directory, { recursive: true, force: true });
  }
});

test('missing or malformed essential secret fails closed without a key', async () => {
  const broken = instance({ ARCHIVE_KEY_B64: '' });
  try {
    await broken.ready;
    denied(await call('/v1/status', { target: broken }), 503, 'service_unavailable');
  } finally { await broken.dispose(); }
});
