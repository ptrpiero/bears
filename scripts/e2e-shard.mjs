/** Print one round-robin slice of Playwright's project-qualified list for --test-list. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const [shard, count] = process.argv.slice(2).map(Number);
if (!Number.isInteger(shard) || !Number.isInteger(count) || shard < 1 || shard > count) {
  throw new Error('Usage: node scripts/e2e-shard.mjs <one-based shard> <shard count>');
}

const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
const output = execFileSync(process.execPath, [cli, 'test', '--list', '--reporter=list'], { encoding: 'utf8' });
const list = stripVTControlCharacters(output);
const tests = list.split(/\r?\n/).filter(line => /^\s*\[.+?\] › /.test(line));
// Fail loudly if Playwright's listing format changes and would drop tests from CI.
const total = list.match(/^Total: (\d+) tests? in /m);
if (!total || tests.length !== Number(total[1]) || tests.length < count) {
  throw new Error(`Cannot split Playwright list: found ${tests.length} tests, expected ${total?.[1] ?? 'a total'}`);
}

// Adjacent cases often repeat the same slow audio exercise in different languages.
for (let i = shard - 1; i < tests.length; i += count) console.log(tests[i]);
