// Prints the version to deploy. Major and minor come from package.json. The patch number is the number
// of commits since major or minor was last changed there, so it starts again from 0 by itself.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const majorMinor = json => /^\d+\.\d+(?=\.\d+$)/.exec(JSON.parse(json).version ?? '')?.[0];

export function version(cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const current = majorMinor(readFileSync(`${cwd}/package.json`, 'utf8'));
  if (!current) throw new Error('package.json needs a version such as 1.0.0.');
  if (git('rev-parse', '--is-shallow-repository') === 'true') throw new Error('The full Git history is needed to count commits.');
  let since;
  for (const commit of git('log', '--first-parent', '--format=%H', '--', 'package.json').split('\n').filter(Boolean)) {
    if (majorMinor(git('show', `${commit}:package.json`)) !== current) break;
    since = commit;
  }
  return `${current}.${since ? git('rev-list', '--count', '--first-parent', `${since}..HEAD`) : 0}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(version());
