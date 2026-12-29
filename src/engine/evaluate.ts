import type { Feedback, ColorId } from './types';

/** Scores a guess against a secret (SPEC.md section 3). Pure. */
export function evaluate(secret: readonly ColorId[], guess: readonly ColorId[]): Feedback {
  if (secret.length !== guess.length) {
    throw new RangeError('Secret and guess must have the same length');
  }

  let exact = 0;
  const unmatchedSecret = new Map<ColorId, number>();
  const unmatchedGuess: ColorId[] = [];
  secret.forEach((color, i) => {
    const guessed = guess[i]!;
    if (color === guessed) {
      exact++;
    } else {
      unmatchedSecret.set(color, (unmatchedSecret.get(color) ?? 0) + 1);
      unmatchedGuess.push(guessed);
    }
  });

  // Consuming one secret occurrence per match gives min(secretCount, guessCount).
  let elsewhere = 0;
  for (const color of unmatchedGuess) {
    const left = unmatchedSecret.get(color) ?? 0;
    if (left > 0) {
      elsewhere++;
      unmatchedSecret.set(color, left - 1);
    }
  }
  return { exact, elsewhere };
}
