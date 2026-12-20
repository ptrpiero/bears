/**
 * Entry of the interval exercises (Listen and Sing) for App.tsx: the static imports only. The exercise
 * view, `components/IntervalExercise.tsx`, is loaded lazily by its own dynamic import and must not be
 * re-exported here, or it would join the startup bundle.
 */
export { useIntervalTraining } from './app/useIntervalTraining';
export type { IntervalPair } from './logic/set';
export { default as Start } from './components/Start';
