import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expand, isBundle, kindOf, landedByEnv, modulesOf, parseTitle, placesOf, prKey, summaryOf, titleKey } from '../lib/changes.ts';
import { activeFreeze, healthAlert, stuckAfter } from '../lib/monitor-rules.ts';

test('titles become readable features with a kind', () => {
  assert.equal(parseTitle('[qa] fix(ims): Monthly export opens with the right columns (#12)').text, 'Monthly export opens with the right columns');
  assert.deepEqual(parseTitle('fix(ipd, icu-chart): x').scopes, ['ipd', 'icu-chart']);
  assert.equal(parseTitle('[preprod] fix(prints): Label on the print (port of #11)').text, 'Label on the print');
  assert.equal(kindOf('feat(billing): x'), 'feature');
  assert.equal(kindOf('[qa] fix(ims): x'), 'fix');
  assert.equal(kindOf('Fix/text fields on the form'), 'fix');
  assert.equal(kindOf('chore: bump'), 'other');
});

test('modules: scope, then title, then folders, then description', () => {
  assert.deepEqual(modulesOf({ title: 'fix(ipd,ims): x' }), ['IPD', 'Pharmacy and inventory']);
  assert.deepEqual(modulesOf({ title: 'fix(calendar-v2): x' }), ['Calendar and appointments']);
  assert.deepEqual(modulesOf({ title: 'fix cryo colour' }), ['Cryo storage']);
  assert.deepEqual(modulesOf({ title: 'Small things', files: ['apps/ipd/a.py', 'apps/ipd/b.py', 'apps/billing/c.py', 'docs/x.md'] }), ['IPD', 'Billing']);
  assert.deepEqual(modulesOf({ title: 'Small things', files: ['src/pages/SemenAnalysis/a.tsx'] }), ['Andrology']);
  assert.deepEqual(modulesOf({ title: 'Small things', body: '## What changes\n- Radiology list loads faster' }), ['Radiology']);
  assert.deepEqual(modulesOf({ title: 'Small things' }), ['General']);
});

test('summary takes the "what changes" part and drops markdown, tables and code', () => {
  const body = 'Intro line.\r\n\r\n## Why\nBecause.\n\n## What changes\n- **Dark** is selected [first](http://x)\n  and stays so\n- `b` second\n\n| a | b |\n|---|---|\n\n```\ncode\n```\n- third\n- fourth\n## Tests\n- no';
  assert.deepEqual(summaryOf(body), ['Dark is selected first and stays so', 'b second', 'third']);
  assert.deepEqual(summaryOf('Just a sentence.'), ['Just a sentence.']);
  assert.deepEqual(summaryOf(''), []);
  assert.deepEqual(summaryOf('<!-- template -->\n🤖 Generated with [Claude Code](https://x)'), []);
});

test('promotions are recognised, feature branches are not', () => {
  assert.ok(isBundle({ title: 'Preprod to prod neo', head: 'preprod' }));
  assert.ok(isBundle({ title: 'Dev', head: 'merge/dev-into-preprod-rela-4' }));
  assert.ok(!isBundle({ title: 'fix(ims): x', head: 'fix/x' }));
});

const pr = (number, title, extra = {}) => ({ repo: 'backend', number, title, body: '', base: 'dev', head: 'fix/x', state: 'MERGED', mergedAt: null, author: '', url: '', files: [], bundle: false, includes: [], loose: [], truncated: false, ...extra });
const T = 'fix(ims): Monthly export opens with the right columns';
const prs = new Map([pr(1, T), pr(2, `[qa] ${T}`), pr(3, 'feat(ipd): bed board'), pr(10, 'dev to stage', { bundle: true, includes: [1, 3], loose: ['fix(ipd): loose'] }), pr(20, 'stage to prod', { bundle: true, includes: [10, 99] })].map((p) => [prKey('backend', p.number), p]));
const get = (k) => prs.get(k);

test('a promotion expands to the PRs inside it, also through another promotion', () => {
  const x = expand('backend', 20, get);
  assert.deepEqual(x.prs.map((p) => p.number), [1, 3]);
  assert.deepEqual(x.missing, [99]);
  assert.deepEqual(x.loose, ['fix(ipd): loose']);
});

const dep = (id, env, status, at, ...n) => ({ id, env, repos: ['backend'], status, at, url: '', prs: n.map((number) => ({ repo: 'backend', number })) });
test('where a PR is: direct, inside a promotion, as a port', () => {
  const landed = landedByEnv([dep('a', 'Preview', 'ok', 1, 1), dep('b', 'QA', 'ok', 2, 2), dep('c', 'Prod', 'ok', 3, 20), dep('d', 'Demo', 'ok', 4, 3)]);
  assert.deepEqual(placesOf(prs.get('backend#1'), landed, get).map((p) => [p.env, p.via, p.port]), [['Preview', null, null], ['QA', null, 2], ['Prod', 20, null]]);
});
test('a failed run arrives with the next success; a rollback takes it out again', () => {
  const failed = [dep('a', 'QA', 'lost', 1, 1)];
  assert.equal(landedByEnv(failed).size, 0);
  const next = [...failed, dep('b', 'QA', 'ok', 2, 3)];
  assert.deepEqual(landedByEnv(next).get('QA|backend').map((l) => [l.number, l.deployId]), [[1, 'b'], [3, 'b']]);
  assert.deepEqual(landedByEnv([...next, dep('c', 'QA', 'rollback', 3)]).get('QA|backend'), []);
});
test('vague titles are never treated as ports', () => {
  assert.equal(titleKey('Dev'), '');
  assert.equal(titleKey('fix: typo'), '');
  assert.equal(titleKey(T), titleKey(`[qa] ${T} (#12)`));
});

test('health alerts need two checks in a row', () => {
  assert.equal(healthAlert(['OFFLINE'], false), null);
  assert.equal(healthAlert(['OFFLINE', 'HEALTHY'], false), null);
  assert.equal(healthAlert(['OFFLINE', 'DEGRADED'], false), 'down');
  assert.equal(healthAlert(['OFFLINE', 'OFFLINE'], true), null);
  assert.equal(healthAlert(['HEALTHY', 'OFFLINE'], true), null);
  assert.equal(healthAlert(['HEALTHY', 'HEALTHY'], true), 'recovered');
});
test('stuck deploys: past the limit, but not forgotten rows', () => {
  assert.equal(stuckAfter('In Progress', 119), null);
  assert.equal(stuckAfter('Rerun - In Progress', 130), 120);
  assert.equal(stuckAfter('Awaiting approval', 130), null);
  assert.equal(stuckAfter('Awaiting approval', 300), 240);
  assert.equal(stuckAfter('In Progress', 60 * 72), null);
  assert.equal(stuckAfter('Success', 999), null);
});
test('freeze applies to its environment or to all, only while active', () => {
  const w = (environment, a, b) => ({ environment, starts_at: new Date(a), ends_at: new Date(b) });
  assert.ok(activeFreeze([w('*', 0, 100)], 'QA', 50));
  assert.ok(activeFreeze([w('qa', 0, 100)], 'QA ', 50));
  assert.equal(activeFreeze([w('Stage', 0, 100)], 'QA', 50), null);
  assert.equal(activeFreeze([w('*', 0, 100)], 'QA', 100), null);
});
