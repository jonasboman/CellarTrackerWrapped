import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { version } from '../scripts/version.js';

test('version: patch counts commits since major or minor was changed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'version-'));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, stdio: 'pipe' });
  const commit = (v, extra = {}) => {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ version: v, ...extra }, null, 2));
    git('add', '-A'); git('commit', '--allow-empty', '-m', 'x');
    return version(dir);
  };
  try {
    git('init', '-q');
    assert.equal(commit('1.0.0'), '1.0.0');
    assert.equal(commit('1.0.0'), '1.0.1');
    assert.equal(commit('1.0.0', { other: 'change' }), '1.0.2');
    assert.equal(commit('1.1.0', { other: 'change' }), '1.1.0');
    assert.equal(commit('1.1.0', { other: 'change' }), '1.1.1');
    assert.equal(commit('2.0.0'), '2.0.0');
    assert.equal(commit('2.0.7'), '2.0.1'); // the patch in the file is ignored
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
