// One-time, owner-run upgrade of the existing shared Worker. The API token is
// needed only here. No existing secret value needs to be read or exported.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import deployment from './deployment.json' with { type: 'json' };

const { account_id, name, site_origin, auth_origin, main_module } = deployment;
const host = new URL(site_origin).hostname;
const apiBase = 'https://api.cloudflare.com/client/v4/accounts/' + account_id;
const script = '/workers/scripts/' + name;
const widgets = '/challenges/widgets';
const widgetName = 'Lunar Vow United portfolio';
const sitekeyName = 'PORTFOLIO_TURNSTILE_SITEKEY';
const secretName = 'PORTFOLIO_TURNSTILE_SECRET';
const route = '/v1/portfolio/verification';

function requireCondition(ok, message) {
  if (!ok) throw new Error(message);
}

function checkBindings(version, archiveId, withWidget = false) {
  const list = version?.resources?.bindings;
  requireCondition(Array.isArray(list), 'Worker bindings unavailable. No deployment.');
  const map = new Map(list.map(item => [item.name, item]));
  requireCondition(map.size === list.length, 'Duplicated bindings. No deployment.');
  for (const binding of [...deployment.secret_names, deployment.lunar_vault_bindings.secret]) {
    requireCondition(map.get(binding)?.type === 'secret_text', 'Missing expected Worker secret ' + binding);
  }
  for (const entry of [deployment.durable_object, deployment.passkey_registry]) {
    const item = map.get(entry.binding);
    requireCondition(item?.type === 'durable_object_namespace' && item.class_name === entry.class_name,
      'Unexpected Durable Object ' + entry.binding);
  }
  for (const [key, expected] of [['SITE_ORIGIN', site_origin], ['ARCHIVE_ID', archiveId]]) {
    const binding = map.get(key);
    requireCondition(binding?.type === 'plain_text' && binding.text === expected, 'Unexpected Worker configuration for ' + key);
  }
  requireCondition(map.get(deployment.lunar_vault_bindings.variable)?.type === 'plain_text',
    'Cannot validate original archive configuration.');
  if (withWidget) {
    requireCondition(map.get(sitekeyName)?.type === 'plain_text' && map.get(secretName)?.type === 'secret_text',
      'Turnstile bindings missing from staged version.');
  }
  return map;
}

export async function deploy({ apiToken, archiveId, bundle, request = fetch, wait = delay, checkOnly = false }) {
  requireCondition(typeof apiToken === 'string' && apiToken.trim(), 'Set CLOUDFLARE_API_TOKEN privately before deployment.');
  requireCondition(typeof archiveId === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(archiveId), 'Missing archive identifier.');
  if (!checkOnly) requireCondition(bundle?.length && bundle.includes(route), 'Build the verification Worker first.');
  async function api(path, payload) {
    const headers = { Authorization: 'Bearer ' + apiToken };
    const options = { headers, method: payload === undefined ? 'GET' : 'POST', redirect: 'error', signal: AbortSignal.timeout(30000) };
    if (payload instanceof FormData) options.body = payload;
    else if (payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    }
    const reply = await request(apiBase + path, options);
    const data = await reply.json().catch(() => null);
    // Never include an API response or request body in an error or log.
    requireCondition(reply.ok && data?.success === true,
      'Cloudflare API failed (HTTP ' + reply.status + ', code ' + (Number(data?.errors?.[0]?.code) || 'unknown') + ').');
    return data.result;
  }
  async function current() {
    const list = await api(script + '/deployments');
    const active = (list.deployments ?? list)[0]?.versions;
    requireCondition(active?.length === 1 && active[0].percentage === 100 && active[0].version_id,
      'Expected one active Worker version with 100% of traffic.');
    return active[0].version_id;
  }
  const activate = id => api(script + '/deployments', {
    strategy: 'percentage', versions: [{ version_id: id, percentage: 100 }],
  });
  const previous = await current();
  const latest = await api(script + '/versions');
  requireCondition((latest.items ?? latest)[0]?.id === previous,
    'An unpublished Worker version already exists. Review it before upgrading.');
  const deployed = await api(script + '/versions/' + previous);
  // Preflight only checks the deployed version, binding types and public
  // identifiers. It never requests widget secrets or stages a Worker.
  const original = checkBindings(deployed, archiveId, checkOnly);
  if (checkOnly) return { checked: true };
  const runtime = deployed.resources.script_runtime;
  requireCondition(runtime?.compatibility_date, 'Missing runtime metadata.');
  const all = await api(widgets + '?per_page=100');
  const matches = all.filter(v => v.name === widgetName);
  requireCondition(matches.length < 2, 'More than one portfolio widget exists.');
  const widget = matches.length
    ? await api(widgets + '/' + encodeURIComponent(matches[0].sitekey))
    : await api(widgets, { name: widgetName, domains: [host], mode: 'managed' });
  requireCondition(widget.mode === 'managed' && widget.domains?.length === 1 && widget.domains[0] === host &&
    [widget.sitekey, widget.secret].every(v => typeof v === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(v) && !/^[123]x0{10}/.test(v)),
    'The portfolio widget does not match the production hostname or mode.');
  const bindings = [...original.keys()].filter(n => n !== sitekeyName && n !== secretName)
    .map(name => ({ type: 'inherit', name }));
  bindings.push({ name: sitekeyName, type: 'plain_text', text: widget.sitekey },
    { name: secretName, type: 'secret_text', text: widget.secret });
  // Inheritance resolves against the latest upload. Do not proceed past a
  // concurrent change or use a destructive migration for either namespace.
  const beforeUpload = await api(script + '/versions');
  requireCondition((beforeUpload.items ?? beforeUpload)[0]?.id === previous && await current() === previous,
    'The Worker changed during preparation. No version was uploaded.');
  const form = new FormData();
  form.set('metadata', new Blob([JSON.stringify({
    main_module, compatibility_date: runtime.compatibility_date,
    compatibility_flags: runtime.compatibility_flags ?? [], bindings,
    ...(runtime.limits ? { limits: runtime.limits } : {}),
    annotations: { 'workers/message': 'Use Turnstile for the encrypted portfolio only' },
  })], { type: 'application/json' }));
  form.set(main_module, new Blob([bundle], { type: 'application/javascript+module' }), main_module);
  const staged = await api(script + '/versions?bindings_inherit=strict', form);
  requireCondition(staged.id && staged.id !== previous, 'Could not stage a Worker version.');
  const next = checkBindings(await api(script + '/versions/' + staged.id), archiveId, true);
  for (const [key, old] of original) {
    if (key === sitekeyName || key === secretName) continue;
    const item = next.get(key);
    requireCondition(item?.type === old.type &&
      (old.type !== 'plain_text' || item.text === old.text) &&
      (!old.namespace_id || old.namespace_id === item.namespace_id), 'Staged version does not preserve ' + key);
  }
  requireCondition(next.get(sitekeyName).text === widget.sitekey && await current() === previous,
    'Staged widget or current deployment changed.');
  await activate(staged.id);
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const response = await request(auth_origin + route, {
        headers: { Origin: site_origin }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      const body = await response.json();
      if (response.ok && body.ok === true && body.action === 'portfolio_open' && body.sitekey === widget.sitekey &&
          body.archiveId === archiveId && !('key' in body) && response.headers.get('access-control-allow-origin') === site_origin) {
        return { deployed: staged.id, previous };
      }
    } catch { /* Allow a short propagation delay. */ }
    await wait(2000);
  }
  if (await current() === staged.id) {
    await activate(previous);
    throw new Error('The readiness check failed. Reactivated the previous Worker version.');
  }
  throw new Error('Readiness check failed. Another deployment is already active.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { archiveId } = JSON.parse(readFileSync(new URL('../docs/protected-site.json', import.meta.url), 'utf8'));
    const flags = process.argv.slice(2);
    const checkOnly = flags.length === 1 && flags[0] === '--check';
    requireCondition(checkOnly || !flags.length, 'Unexpected arguments. Use --check for a read-only preflight.');
    const bundle = checkOnly ? undefined : readFileSync(new URL('../.private/' + main_module, import.meta.url));
    const result = await deploy({ apiToken: process.env.CLOUDFLARE_API_TOKEN, archiveId, bundle, checkOnly });
    if (checkOnly) console.log('Current archive and verification bindings match. No deployment.');
    else console.log('Portfolio verification is ready. Active version ' + result.deployed + '. Previous version ' + result.previous + '.');
  } catch (error) {
    console.error('Deployment stopped. ' + error.message);
    process.exitCode = 1;
  }
}
