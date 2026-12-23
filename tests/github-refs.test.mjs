import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_REPOS, isGitRef } from '../lib/github-refs.ts';

test('branches, tags and commits are accepted', () => {
  for (const r of ['main', 'prod_neo', 'release/usw-prod', 'v1.2.3', 'f745bc513bb4919a808670bc5067d8e10d1bc44f']) assert.equal(isGitRef(r), true, r);
});

test('values that could change the GitHub path are refused', () => {
  for (const r of ['', '../../other/compare/main', 'a..b', 'main?x=1', 'main#x', '%2e%2e/x', 'a b', 'a\\b', 'main\n', 'x'.repeat(101)]) assert.equal(isGitRef(r), false, JSON.stringify(r));
});

test('only the two app repos can be compared', () => {
  assert.equal(APP_REPOS.has('vidaisolutions/vidai-backend'), true);
  for (const r of ['vidaisolutions/other', 'vidaisolutions/vidai-backend/../other', 'VIDAISOLUTIONS/vidai-backend', '']) assert.equal(APP_REPOS.has(r), false, r);
});
