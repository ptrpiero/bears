/**
 * Entry of the Degrees domain for App.tsx, the only bridge to it (D18): the static imports only. The
 * views (`DegreesPage`, `FunctionalExercise`, `FunctionalSingExercise`, `FunctionalStats`) are loaded
 * lazily by their own dynamic imports and must not be re-exported here.
 */
export { useFunctionalStore, type FunctionalStore } from './app/useFunctionalStore';
export { useFunctionalSing } from './app/useFunctionalSing';
export { useFunctionalTraining } from './app/useFunctionalTraining';
