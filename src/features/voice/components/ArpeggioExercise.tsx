import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playSchedule, type ScheduledNote } from '../../../core/audio/engine';
import { audibleTimbre } from '../../../core/audio/envelope';
import { useI18n } from '../../../core/i18n';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { firstClick } from '../../../core/ui/components/firstClick';
import { ChevronDownIcon, PlayIcon } from '../../../core/ui/components/icons';
import { Spoken } from '../../../core/ui/components/Spoken';
import { chipClass, mainButtonClass } from '../../../core/ui/components/styles';
import { useExerciseFlow } from '../app/useExerciseFlow';
import { useSoundingNote } from '../app/useSoundingNote';
import type { VoiceStore } from '../app/useVoiceStore';
import { arpeggioLines, arpeggioNotes, arpeggioRules, ARPEGGIOS, BEAT_MS, byEar, climbed, inTime, TUNE_CENTS, type ArpeggioVerdict } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS } from '../logic/data';
import { heightOf, type Scale } from '../logic/display';
import { isLastTurn, type Flow } from '../logic/flow';
import { changeGrowth, moveTo, offered, stay } from '../logic/growth';
import { arpeggioRoot, PATTERN_SPAN } from '../logic/notes';
import ExerciseEnding from './ExerciseEnding';
import ExerciseFrame from './ExerciseFrame';
import HigherOffer from './HigherOffer';
import LevelOffer from './LevelOffer';
import LevelsSheet from './LevelsSheet';
import PitchDisplay, { type VoiceDrawing } from './PitchDisplay';
import ResultActions from './ResultActions';

/** Semitones in view, and how many of them are above the highest note. */
const VIEW = { semitones: 10, above: 1.5 };
/** Silence between two notes of the guide (s). */
const GAP_S = 0.08;
/** Compare is heard at twice the pace, with a rest of one of its beats between the two. */
const COMPARE_BEAT_S = 0.5;
/** Three arpeggios, each a little higher: the voice at the ending. */
const TUNE = 'M150 150C159 150 159 168 168 168H177C180 168 179 124 182 124H191C194 124 193 91 196 91H205C208 91 207 124 210 124H219C222 124 221 158 224 158H233C236 158 235 114 238 114H247C250 114 249 81 252 81H261C264 81 263 114 266 114H275C278 114 277 148 280 148H289C292 148 291 104 294 104H303C306 104 305 71 308 71H317C320 71 319 104 322 104H331C334 104 333 148 336 148H345';

/** The notes in time for the engine, from `at` (s). */
const scheduled = (notes: readonly number[], beat: number, at = 0): ScheduledNote[] =>
  inTime(notes).map((note) => ({ midi: note.midi, at: at + note.at * beat, duration: note.beats * beat - GAP_S }));

/**
 * Arpeggios: heard, then sung in one breath, three turns. Each landed turn moves the next one up a semitone; the third is
 * sung without the voice line. After it, three more can follow, a little higher. The level is the player's: offered on Ready
 * (`growth.ts`), or chosen in the levels sheet.
 */
export default function ArpeggioExercise({ settings, range, store: { data, update }, dayStreak, onPractised, onHome }: {
  settings: Settings;
  range: NoteRange;
  store: VoiceStore;
  dayStreak: number;
  /** The ending was reached with the voice heard: the day counts. `landed`: per turn. */
  onPractised: (landed: readonly boolean[]) => void;
  onHome: () => void;
}) {
  const { t, noteName, spokenNoteName } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const arpeggio = ARPEGGIOS[data.arpeggio.level];
  const { degrees } = arpeggio;
  /** Only minor can be offered: the rule never offers the first level, and there are two. */
  const nextLevel = offered(data.arpeggio, ARPEGGIO_LEVELS);
  const [choosingLevel, setChoosingLevel] = useState(false);
  const rootOf = useCallback((at: Flow<ArpeggioVerdict>) => arpeggioRoot(range, climbed(at)), [range]);
  const notesOf = useCallback((at: Flow<ArpeggioVerdict>) => arpeggioNotes(rootOf(at), degrees), [rootOf, degrees]);
  const rules = useMemo(() => arpeggioRules(notesOf), [notesOf]);
  const scaleOf = (root: number): Scale => ({ top: root + PATTERN_SPAN + VIEW.above, semitones: VIEW.semitones });
  const sound = (root: number) => ({ volume: settings.volume, timbre: audibleTimbre(settings.timbre, root) });

  const drawing = useRef<VoiceDrawing>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const { sounding, play, forget } = useSoundingNote();

  const run = useExerciseFlow<ArpeggioVerdict>({
    rules,
    play: (now) => play(scheduled(notesOf(now), BEAT_MS / 1000), sound(rootOf(now))),
    onStep(now) {
      const { lines, current } = arpeggioLines(now.samples, notesOf(now), scaleOf(rootOf(now)), now.phase === 'sing');
      const hidden = byEar(now);
      drawing.current?.draw(hidden ? [] : lines, now.phase === 'sing', hidden ? current : null);
    },
    onEnding(ended) {
      if (ended.heard) onPractised(ended.landed);
    },
  });
  const { flow, start, retry, next, more, again } = run;
  const { phase, result } = flow;
  useEffect(() => {
    if (phase !== 'listen') forget();
  }, [phase, forget]);

  if (phase === 'ending') {
    const sung = flow.sung.filter(Boolean).length;
    return (
      <ExerciseEnding palette={settings.palette} title={t('voice.finished')} done={sung > 0 ? t.plural('voice.arpeggio.done', sung) : undefined} tune={TUNE}
        dayStreak={flow.heard ? dayStreak : null} onDone={onHome} onAgain={again} />
    );
  }

  const root = rootOf(flow);
  const notes = notesOf(flow);
  const scale = scaleOf(root);
  const timed = inTime(notes);
  const beats = timed.reduce((sum, note) => sum + note.beats, 0);
  const verdict = result?.heard ? result.verdict : null;
  const { kind, worst } = verdict ?? { kind: null, worst: null };
  /** Three more turns can follow: this one landed, and there is a semitone more in the safe range. */
  const higher = !!result?.landed && isLastTurn(flow) && arpeggioRoot(range, climbed(flow) + 1) > root;
  const said = worst === null ? '' : t(`voice.arpeggio.${kind === 'low' ? 'lowAt' : 'highAt'}`, { n: worst + 1, total: notes.length });
  const octave = !verdict || kind !== 'landed' || verdict.octave === 0 ? null
    : t(verdict.octave === -1 ? 'voice.arpeggio.octaveBelow' : verdict.octave === 1 ? 'voice.arpeggio.octaveAbove' : 'voice.arpeggio.octaves');
  const picture = t('voice.arpeggio.notes', { degrees: degrees.map(spokenDegree).join(', '), note: spokenNoteName(root) });
  const mode = t(`functional.mode.${arpeggio.mode}`);
  /** Halfway between the note and the voice when it stands beside them: under the lowest note and over the highest there is no room. */
  const arrow = worst === null ? null : arrowTo(worst);

  function arrowTo(on: number) {
    const midi = notes[on]!;
    const sung = verdict!.sung[on]!;
    const up = kind === 'low';
    const outside = midi === (up ? Math.min(...notes) : Math.max(...notes));
    return {
      on, up, x: 50,
      y: heightOf(outside ? midi + Math.max(-1, Math.min(1, sung - midi)) / 2 : sung, scale),
      beside: outside ? (on === notes.length - 1 ? 'left' as const : 'right' as const) : null,
    };
  }

  function compare(): void {
    if (!verdict) return;
    const mine = scheduled(verdict.sung, COMPARE_BEAT_S);
    void playSchedule([...mine, ...scheduled(notes, COMPARE_BEAT_S, (beats + 1) * COMPARE_BEAT_S)], sound(root)).catch(() => undefined);
  }

  return (
    <>
      <ExerciseFrame
        palette={settings.palette}
        title={t('voice.arpeggio.title')}
        task={t('voice.arpeggio.task')}
        help={t('voice.arpeggio.help')}
        run={run}
        mainRef={mainRef}
        offer={nextLevel}
        marks="voice.arpeggio.progress"
        onHome={onHome}
        action={phase === 'ready' || (result?.landed && !higher) ? null : { label: t(higher ? 'common.done' : result ? 'exercise.next' : 'sing.skip'), onClick: next }}
        chip={phase === 'ready' && (
          <button type="button" onClick={() => setChoosingLevel(true)} aria-haspopup="dialog" className={`${chipClass} text-base`}>
            {t('voice.arpeggio.level', { n: arpeggio.level, mode })}
            <ChevronDownIcon className="-mr-1 shrink-0" />
          </button>
        )}
        result={!result ? null : !kind ? t('sing.noVoice')
          : worst !== null ? <span><Spoken visible={t(`voice.arpeggio.${kind}`)} spoken={said} /></span>
            : <span>{t(`voice.arpeggio.${kind}`)}{octave && <span className="sr-only"> {octave}</span>}</span>}
        actions={phase === 'ready' ? nextLevel !== null ? (
          <LevelOffer
            question={t('voice.arpeggio.offerMinor')}
            accept={t('voice.arpeggio.tryMinor')}
            onAccept={() => update(changeGrowth('arpeggio', (growth) => moveTo(growth, nextLevel)))}
            onStay={() => update(changeGrowth('arpeggio', stay))}
          />
        ) : (
          <button type="button" onClick={firstClick(start)} className={`${mainButtonClass} w-full`}>
            <PlayIcon className="text-xl" /> {t('start.begin')}
          </button>
        ) : higher ? (
          <HigherOffer onStay={next} onHigher={more} />
        ) : result && (
          <ResultActions landed={result.landed} heard={result.heard} again={kind === 'most' ? 'voice.arpeggio.listenAgain' : 'sing.retry'} mainRef={mainRef}
            onRetry={retry} onNext={next} onCompare={worst === null ? null : compare} />
        )}
      >
        <PitchDisplay
          ref={drawing}
          label={[picture, verdict && t('voice.hold.drawn'), said].filter(Boolean).join(' ')}
          scale={scale}
          noteCents={2 * TUNE_CENTS}
          notes={timed.map(({ midi, at, beats: length }) => ({ midi, from: at / beats, to: (at + length) / beats }))}
          names={degrees.flatMap((degree, i) => (degrees.indexOf(degree) === i ? [{ midi: notes[i]!, name: symbol(degree), note: degree === '1' ? noteName(root) : undefined }] : []))}
          sounding={phase === 'listen' ? sounding : null}
          arrow={arrow}
          faint={kind === 'most'}
        >
          {octave && <span className="absolute right-1 bottom-3.5 left-13 text-center text-[0.9375rem] leading-tight font-bold text-secondary-text short-portrait:bottom-2 short-portrait:text-sm short-landscape:bottom-1 short-landscape:text-sm">{octave}</span>}
        </PitchDisplay>
      </ExerciseFrame>
      <LevelsSheet
        open={choosingLevel}
        level={data.arpeggio.level}
        onChoose={(level) => {
          update(changeGrowth('arpeggio', (growth) => moveTo(growth, level)));
          setChoosingLevel(false);
        }}
        onClose={() => setChoosingLevel(false)}
      />
    </>
  );
}
