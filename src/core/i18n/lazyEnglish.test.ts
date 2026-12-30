import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dictionary as startup } from './locales/en';
import { dictionary as onboardingViews } from './locales/en.onboarding';
import { dictionary as settingsViews } from './locales/en.settings';
import { dictionary as statsViews } from './locales/en.stats';
import { dictionary as voiceViews } from './locales/en.voice';

const sources = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter(file => /\.tsx?$/.test(file) && !/\.test\./.test(file) && !/^test\/|\/locales\//.test(file))
  .map(file => ({ file: join('src', file), text: readFileSync(join('src', file), 'utf8') }));

/** The files that name a key, or the base of a plural. */
const using = (key: string) => sources.filter(({ text }) => text.includes(`'${key.replace(/\.(one|other)$/, '')}'`)).map(({ file }) => file);

/** Every view of Voice that App loads on demand: each brings the strings with it. */
const voiceEntries = [...readFileSync('src/App.tsx', 'utf8').matchAll(/import\('\.\/(features\/voice\/[^']+)'\)/g)].map(match => `src/${match[1]}.tsx`);

describe.each([
  { part: 'en.voice', strings: voiceViews, home: /^src\/features\/voice\/components\//, entries: voiceEntries },
  {
    part: 'en.onboarding', strings: onboardingViews, home: /\/(Onboarding|PlacementTest|RangeCheck|RangeSheet|RangeQuestion)\.tsx$|\/onboardingRange\.ts$/,
    entries: ['src/features/onboarding/components/Onboarding.tsx', 'src/features/voice/components/RangeQuestion.tsx'],
  },
  { part: 'en.settings', strings: settingsViews, home: /^src\/shell\/components\/(Settings|Look|Privacy)\.tsx$/, entries: ['src/shell/components/Settings.tsx'] },
  {
    part: 'en.stats', strings: statsViews, home: /\/(Stats|FunctionalStats|statsParts)\.tsx$/,
    entries: ['src/features/stats/components/Stats.tsx', 'src/features/functional/components/FunctionalStats.tsx'],
  },
])('$part, out of the startup bundle', ({ part, strings, home, entries }) => {
  it('holds only strings of its own views', () => {
    const elsewhere = Object.keys(strings).flatMap(key => using(key).filter(file => !home.test(file)).map(file => `${key} in ${file}`));
    expect(elsewhere).toEqual([]);
  });

  it('repeats nothing of the startup part', () => {
    expect(Object.keys(strings).filter(key => key in startup)).toEqual([]);
  });

  it('comes with each view loaded on demand', () => {
    expect(entries.length).toBeGreaterThan(0);
    const without = entries.filter(file => !new RegExp(`import '[./]+/core/i18n/locales/${part}'`).test(readFileSync(file, 'utf8')));
    expect(without).toEqual([]);
  });
});
