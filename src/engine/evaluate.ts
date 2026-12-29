import type { Feedback, SymbolId } from './types';

/** Scores a guess against a secret (SPEC.md section 3). Pure. */
export function evaluate(secret: readonly SymbolId[], guess: readonly SymbolId[]): Feedback {
  if (secret.length !== guess.length) {
    throw new RangeError('Secret and guess must have the same length');
  }

  let exact = 0;
  const unmatchedSecret = new Map<SymbolId, number>();
  const unmatchedGuess: SymbolId[] = [];
  secret.forEach((symbol, i) => {
    const guessed = guess[i]!;
    if (symbol === guessed) {
      exact++;
    } else {
      unmatchedSecret.set(symbol, (unmatchedSecret.get(symbol) ?? 0) + 1);
      unmatchedGuess.push(guessed);
    }
  });

  // Consuming one secret occurrence per match gives min(secretCount, guessCount).
  let elsewhere = 0;
  for (const symbol of unmatchedGuess) {
    const left = unmatchedSecret.get(symbol) ?? 0;
    if (left > 0) {
      elsewhere++;
      unmatchedSecret.set(symbol, left - 1);
    }
  }
  return { exact, elsewhere };
}
