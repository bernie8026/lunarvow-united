import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { deploy } from '../deploy-verification.mjs';
import config from '../deployment.json' with { type: 'json' };

const archiveId = 'synthetic-archive-2026';
const word = () => randomBytes(24).toString('base64url');
const apiToken = word();
const bundle = Buffer.from('/v1/portfolio/verification');
function fixture({ readiness = true, existing = false, wrongOrigin = false, draft = false, missingBinding = false, checkOnly = false } = {}) {
  const base = '/client/v4/accounts/' + config.account_id;
  const script = base + '/workers/scripts/' + config.name;
  const widgets = base + '/challenges/widgets';
  const headers = { 'Access-Control-Allow-Origin': config.site_origin };
  const widget = { sitekey: word(), secret: word(), mode: 'managed', domains: [new URL(config.site_origin).hostname], name: 'Lunar Vow United portfolio' };
  const old = [
    ...[...config.secret_names, config.lunar_vault_bindings.secret, ...config.optional_password_secret_names]
      .map(name => ({name,type:'secret_text'})),
    ...[config.durable_object, config.passkey_registry].map(item => ({
      name:item.binding, type:'durable_object_namespace', namespace_id:word(), class_name:item.class_name,
    })),
    { name:'SITE_ORIGIN', type:'plain_text', text:wrongOrigin ? 'https://invalid.test' : config.site_origin },
    { name:'ARCHIVE_ID', type:'plain_text', text:archiveId },
    { name:config.lunar_vault_bindings.variable, type:'plain_text', text:'other-archive-id' },
  ];
  if (checkOnly && existing) old.push(
    {name:'PORTFOLIO_TURNSTILE_SITEKEY',type:'plain_text',text:widget.sitekey},
    {name:'PORTFOLIO_TURNSTILE_SECRET',type:'secret_text'}
  );
  const changes = [], versions = { old };
  let active = 'old';
  const api = result => Response.json({success:true, result});
  return { changes, run: () => deploy({ apiToken, bundle: checkOnly ? undefined : bundle, archiveId, checkOnly, wait:async()=>{}, request:async (url, opts) => {
    const {origin, pathname, search} = new URL(url);
    if (checkOnly) {
      assert.equal(opts.method, 'GET');
      assert(pathname.startsWith(script + '/'));
      assert.equal(opts.body, undefined);
    }
    if (origin === config.auth_origin) {
      assert.equal(opts.headers.Authorization, undefined);
      assert.equal(pathname, '/v1/portfolio/verification');
      assert.equal(opts.headers.Origin, config.site_origin);
      return Response.json({ ok:readiness, archiveId, sitekey:widget.sitekey, action:'portfolio_open' }, {headers});
    }
    assert.equal(origin, 'https://api.cloudflare.com');
    assert.equal(opts.headers.Authorization, 'Bearer ' + apiToken);
    assert.equal(opts.redirect, 'error');
    if (pathname === script + '/deployments') {
      if (opts.method === 'GET') return api({deployments:[{versions:[{version_id:active,percentage:100}]}]});
      const update = JSON.parse(opts.body);
      active = update.versions[0].version_id;
      assert.equal(update.versions[0].percentage, 100);
      changes.push('activate-' + active);
      return api({id:active});
    }
    if (pathname === script + '/versions' && opts.method === 'GET') return api({items:[{id:draft ? 'draft' : active}]});
    if (pathname.startsWith(script + '/versions/')) {
      const id = pathname.split('/').at(-1);
      return api({ id, resources:{bindings:versions[id], script_runtime:{compatibility_date:config.compatibility_date}} });
    }
    if (pathname === widgets && opts.method === 'GET') return api(existing ? [widget] : []);
    if (pathname === widgets && opts.method === 'POST') {
      assert.deepEqual(JSON.parse(opts.body), { name:widget.name, domains:widget.domains, mode:'managed' });
      changes.push('widget'); return api(widget);
    }
    if (pathname === widgets + '/' + widget.sitekey) return api(widget);
    assert.equal(pathname, script + '/versions');
    assert.equal(search,'?bindings_inherit=strict');
    const meta = JSON.parse(await opts.body.get('metadata').text());
    assert.equal(meta.migrations, undefined);
    assert.equal(await opts.body.get(meta.main_module).text(), bundle.toString());
    const inherited = meta.bindings.filter(b => b.type === 'inherit').map(b => b.name);
    assert.deepEqual(inherited, old.map(b => b.name));
    assert.equal(meta.bindings.find(b => b.name === 'PORTFOLIO_TURNSTILE_SECRET').text, widget.secret);
    const next = meta.bindings.map(binding => binding.type === 'inherit'
      ? old.find(b => b.name === binding.name) : binding);
    versions.next = missingBinding ? next.filter(item => item.name !== 'LUNAR_VAULT_PASSWORD_SHA256') : next;
    changes.push('stage'); return api({id:'next'});
  }}) };
}
test('a manual deployment preserves both archives, reuses the widget and verifies the public settings', async () => {
  for (const existing of [false,true]) {
    const task = fixture({existing});
    assert.deepEqual(await task.run(), {deployed:'next', previous:'old'});
    assert.deepEqual(task.changes, [...existing ? [] : ['widget'],'stage','activate-next']);
  }
});
test('a different deployment, incorrect origin or dropped binding cannot replace the active Worker', async () => {
  for (const settings of [{wrongOrigin:true}, {draft:true}, {missingBinding:true}]) {
    const task = fixture(settings); await assert.rejects(task.run);
    assert.deepEqual(task.changes, settings.missingBinding ? ['widget','stage'] : []);
  }
});
test('a failed readiness check restores the active version without touching the encrypted archive', async () => {
  const task = fixture({ readiness:false });
  await assert.rejects(task.run, /Reactivated/);
  assert.deepEqual(task.changes, ['widget','stage','activate-next','activate-old']);
});
test('no network request is possible without explicit Cloudflare deployment access', async () => {
  let calls = 0;
  await assert.rejects(deploy({archiveId,bundle,request:()=>{calls++;}}), /CLOUDFLARE_API_TOKEN/);
  assert.equal(calls, 0);
});

test('read-only preflight validates the deployed bindings without a build, widget API or writes', async () => {
  const task = fixture({existing:true,checkOnly:true});
  assert.deepEqual(await task.run(), {checked:true});
  assert.deepEqual(task.changes, []);
  for (const settings of [{existing:false},{existing:true,wrongOrigin:true},{existing:true,draft:true}]) {
    const invalid = fixture({...settings,checkOnly:true});
    await assert.rejects(invalid.run);
    assert.deepEqual(invalid.changes, []);
  }
});
