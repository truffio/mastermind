# Mastermind — Codebreaker Web App
**Product specification v1.0** | Proposed implementation name: **Codebreaker** | 2026-12-29

## Current rules (these override everything below)

- The code is always 4 colors, chosen from 8. There are no difficulty levels or presets.
- The only new-game option is whether repeats are allowed.
- Pieces are plain round colors: no letters, symbols or other shapes. Color names are still given to screen readers.
- Feedback is dots only, with no numbers or words: one black dot per right color in the right place, one white dot per right color in the wrong place. Black dots come first, so order never hints at position.
- The hidden code is not drawn during play. If the player loses, it appears in the end-of-game panel.
- Pegs are the same small size in the history, the current guess and the palette, leaving the most room for the history.
- 10 attempts per game (proposed, not yet confirmed).
- The current game is saved in the browser and survives a refresh. Damaged saved data starts a new game.
- This replaces the presets, symbol shapes, A-H keys and monochrome requirement (UI-02) described below.

## 1. Concept

A single-player browser-based logic puzzle in the code-breaking genre. The player deduces a hidden sequence of symbols by submitting guesses and interpreting aggregate clues. The experience emphasizes reasoning rather than speed, works on phones, tablets and desktops, and has an original visual identity, configurable challenges and an optional deduction notebook. It is inspired by the general code-breaking mechanic, not a reproduction of a commercial game's board, artwork or branding.

### Goals
- Learn the interaction in under a minute without a lengthy tutorial.
- Make each guess meaningful and all feedback mathematically consistent.
- Support short casual games as well as advanced deductive challenges.
- Run entirely client-side for the initial release; no account or backend.
- Keep the engine independent of the UI so other puzzle modes can be added.

### Non-goals (v1)
Multiplayer, online leaderboards, user accounts, advertising, monetization, AI-generated puzzles, and server-authoritative anti-cheat.

## 2. Game rules

A puzzle configuration specifies code length L, symbol alphabet of size K, whether symbols may repeat, maximum attempts N, and available hint behavior. The engine selects a secret code when a game starts; it remains immutable until the game ends.

1. The player begins with an empty guess of L slots.
2. Select a symbol to fill the active slot; slots can be replaced or cleared.
3. Submit a complete, valid guess.
4. The game returns two aggregate counts:
   - **Exact**: symbols that are in the correct position.
   - **Elsewhere**: correct symbols found in different positions, after accounting for all exact matches.
5. The guess and feedback become immutable history. The next editable row opens.
6. L exact matches wins immediately. If the last permitted guess is incorrect, reveal the secret and end the game.
7. The player may review historical guesses, use the optional notebook, or start a new game.

Feedback is intentionally not associated with individual guess positions. No clue may expose which specific slots are correct. The complement L - Exact - Elsewhere is the number of unmatched symbols.

### Difficulty presets

| Level | Code length | Alphabet size | Repeats | Attempts | Candidate-space size |
|---|---:|---:|---|---:|---:|
| Elementary | 3 | 5 | No | 7 | 60 |
| Secondary | 4 | 7 | No | 9 | 840 |
| College (default) | 5 | 7 | Yes | 11 | 16,807 |
| University | 6 | 8 | Yes | 13 | 262,144 |

The names, limits and attempt budgets are proposed tuning values, not validated solve-rate guarantees. Difficulty depends on the combination of alphabet, length, repeats and clue strategy. Presets must be data-driven rather than hard-coded into the engine. A later custom mode can configure parameters within supported bounds.

## 3. Scoring logic (normative)

Given secret S and guess G, with equal lengths L:
- Count positions i where S[i] equals G[i] as exact.
- Remove those matching positions from both arrays.
- For each symbol c, count its occurrences in the remaining secret and guess.
- Elsewhere is the sum of min(remainingSecretCount[c], remainingGuessCount[c]) across the alphabet.

Invariant: 0 <= exact <= L; 0 <= elsewhere <= L - exact. Every occurrence can contribute at most once. The evaluator is deterministic, pure, and does not mutate its inputs.

| Secret | Guess | Exact | Elsewhere |
|---|---|---:|---:|
| A B C D | A B C D | 4 | 0 |
| A B C D | D C B A | 0 | 4 |
| A A B C | A A A A | 2 | 0 |
| A A B C | A B A D | 1 | 2 |
| A A B C | B B A A | 0 | 3 |
| A B C D | E E E E | 0 | 0 |

These examples apply to any configuration that permits the illustrated sequences. A no-repeat puzzle rejects guesses containing duplicate symbols (rather than evaluating them).

Use an unbiased random draw for ordinary play: select each slot independently for repeat-enabled games; shuffle the alphabet using Fisher–Yates and take the first L for no-repeat games. Prefer browser cryptographic randomness with rejection sampling over biased modulo reduction; inject a deterministic RNG for tests.

## 4. Features and interaction

### MVP features
- **Play**: start a randomly generated puzzle using one of the four presets.
- **Tutorial**: a small interactive example using a fixed practice secret and explanatory feedback. Practice is not counted in statistics.
- **Guess editor**: tap/click a symbol, select an existing slot, clear a slot, undo the last editing action, or clear the current guess. Disable submit until valid.
- **History**: show attempt number, chosen symbols, Exact and Elsewhere counts. Submitted rows are read-only.
- **Notebook**: optional player-maintained notes per symbol (unknown, suspected, eliminated) and per position (possible / ruled out). Notes are personal annotations and never change engine evaluation.
- **Finish state**: win/loss, secret reveal, attempts used, time spent (informational only), and replay at the same or a new difficulty.
- **Local statistics**: games finished, wins, win rate, best successful attempt count, average successful attempts and histogram by preset. Exclude abandoned games and tutorials from finished-game statistics.
- **Session recovery**: resume an unfinished game after refresh or reopening the same browser.
- **Settings**: theme, sound toggle (off by default if audio is added), reduced motion, reset statistics with confirmation.

### Follow-up release
- **Daily Challenge**: one deterministic secret per UTC date, preset and algorithm version, identical across devices; local completion history. No competitive claims because secrets are generated client-side.
- **Coach mode**: show how clues eliminate possibilities after a player requests help; mark the game assisted. Candidate count and suggested guesses are computed from history, not by looking at the secret. Keep assisted statistics separate.
- **Custom rules**: choose supported code length, alphabet, duplicates and attempt budget; use a separate statistics bucket.
- **Pass-and-play**: one person chooses a secret, the other deduces it on the same device; conceal the entry screen before handing over the device. Optional remote multiplayer is explicitly out of scope.

## 5. UI and visual design

Use a clean, distinct digital puzzle interface built around a scrollable clue timeline and a fixed guess composer, rather than a copy of any commercial board.

### Main screen
- Compact header: app name, difficulty picker, new game, settings.
- Puzzle status: attempts remaining, hidden-code length, repeat rule.
- History: submitted guesses listed from oldest to newest; each has prominent labeled numeric Exact and Elsewhere badges, not position-aligned feedback.
- Guess composer: L selectable slots, symbol palette, undo, clear, submit.
- Optional notebook: collapsible side panel on desktop, expandable sheet on mobile.
- End-of-game panel: result, revealed sequence, replay and statistics actions.

### Visual identity
A modern, quiet puzzle-lab aesthetic; neutral background, high-contrast text and softly colored geometric symbols. Each of eight symbols has its own label, shape and color (e.g. A circle, B triangle, C square, D diamond, E hexagon, F star, G arch, H cross). Symbols must remain distinguishable in monochrome. Exact/Elsewhere are differentiated by text and icon, not exclusively by color. No commercial artwork, branded pegboard or copied interface.

### Responsive and accessible behavior
- A 320 CSS-pixel-wide viewport remains usable without horizontal scrolling.
- Composer stays readily accessible on touch screens; scroll history to the newest result.
- Minimum 44 x 44 CSS-pixel interactive targets where practical; visible keyboard focus.
- Keyboard: A–H or 1–8 inserts available symbols; arrows select slots; Backspace clears; Enter submits only if valid. Escape closes dialogs.
- Accessible symbol names, labeled feedback, and an aria-live announcement of submitted results and terminal state. No automatic focus loss after selection; focus moves to next editable slot after submission.
- Respect prefers-reduced-motion. Target WCAG 2.2 AA contrast and keyboard operability without requiring hover or drag-and-drop.

## 6. Software architecture

Recommended stack for this small standalone app:
- TypeScript, Vite, semantic HTML and CSS; no UI framework required initially.
- Vitest for engine and persistence tests; Playwright for browser-level tests.
- Build a static site for GitHub Pages or containerized Nginx on the owner's existing VPS. No database or API in v1.

Proposed layout:

```text
src/
  engine/
    types.ts            # Configuration, symbols, game state
    evaluate.ts         # Pure clue evaluator
    generator.ts        # Secret generation, RNG abstraction
    reducer.ts          # Rules/state transitions
    presets.ts          # Difficulty definitions
    solver.ts           # Optional Phase 2; candidate filtering
  storage/
    persistence.ts      # Versioned localStorage adapter
    statistics.ts       # Derived and aggregated statistics
  ui/
    board.ts
    composer.ts
    notebook.ts
    settings.ts
    styles.css
  main.ts
tests/
  unit/
  e2e/
SPEC.md
README.md
```

Keep types independent of DOM APIs. The UI dispatches actions to a single state store and renders the returned state. The engine is authoritative for validation and transition rules; the UI is not the only enforcement point.

### Domain model

```ts
type SymbolId = string;
type Status = 'playing' | 'won' | 'lost' | 'abandoned';
interface PuzzleConfig {
  presetId: string;
  alphabet: SymbolId[];
  length: number;
  allowRepeats: boolean;
  maxAttempts: number;
}
interface Feedback { exact: number; elsewhere: number; }
interface Attempt { guess: SymbolId[]; feedback: Feedback; }
interface GameState {
  gameId: string;
  config: PuzzleConfig;
  secret: SymbolId[];
  attempts: Attempt[];
  draft: (SymbolId | null)[];
  status: Status;
  startedAt: number;
  finishedAt?: number;
  assisted: boolean;
}
```

Runtime validation is required even with TypeScript. Store player notes and UI preferences separately from puzzle evaluation. Derive remaining attempts from config.maxAttempts - attempts.length rather than maintaining two counters. Do not expose the secret in visible markup, accessibility labels or console logs before completion.

### State transitions

| Current state | Event / guard | Next state / effect |
|---|---|---|
| No game | New valid puzzle | Playing; generate secret and empty draft |
| Playing | Edit draft | Playing; no attempt consumed |
| Playing | Submit invalid draft | Playing; reject, preserve attempts |
| Playing | Submit valid, exact = L | Won; append guess, reveal secret, record result |
| Playing | Submit valid, incorrect, attempts remain | Playing; append guess, clear draft |
| Playing | Submit valid, incorrect, no attempts remain | Lost; append guess, reveal secret, record result |
| Playing | Confirm restart | Abandoned; start new game |
| Won/Lost | Edit or submit | Reject; no data change |
| Won/Lost | Replay | New playing game, new secret |

A winning final attempt takes priority over the exhausted-attempt condition. Guard against duplicate submission and count a terminal game exactly once by gameId.

### Persistence
Use versioned localStorage for the active session, preferences and compact result history. Save after each accepted state change. Validate restored data (preset/config bounds, secret, guesses, feedback, state and attempt totals); recompute feedback for consistency. On corruption or unsupported schema, recover gracefully and offer a fresh game without crashing. Use try/catch for unavailable storage; gameplay still works in-memory and show a non-blocking recovery warning. Multi-tab edits are last-write-wins in v1 (no concurrent session guarantee). Keep a compact bounded result history or aggregate older results without losing statistics. No personal data or external tracking.

A local player can inspect the secret in browser developer tools or localStorage. This is acceptable for a noncompetitive single-player game; true secret protection and online leaderboards would require a server-authoritative design.

## 7. Requirements and acceptance criteria

| ID | Requirement / expected result |
|---|---|
| GAME-01 | A new valid puzzle generates a fixed secret consistent with the selected preset. |
| GAME-02 | A partial, out-of-alphabet, or duplicate guess in a no-repeat game cannot consume an attempt. |
| GAME-03 | Each valid guess produces the exact feedback defined in section 3, including repeated symbols. |
| GAME-04 | Feedback contains only aggregate counts; no explicit mapping to guess positions. |
| GAME-05 | A correct guess ends the game even when it is the last attempt. |
| GAME-06 | An incorrect final guess ends the game and reveals the secret; further submissions have no effect. |
| GAME-07 | Restart during play asks for confirmation; cancelling leaves the game unchanged. |
| GAME-08 | Notebook actions never change the secret, attempts or feedback. |
| DATA-01 | Refresh restores the current puzzle, draft, notes and history. |
| DATA-02 | A completed game updates statistics once, even after multiple reloads. |
| DATA-03 | Invalid storage or disabled localStorage cannot prevent a new game. |
| UI-01 | All core actions work with touch, mouse and keyboard. |
| UI-02 | Symbols and feedback can be identified without color. |
| UI-03 | The UI fits a 320px viewport, with readable history and reachable composer. |
| UI-04 | Feedback and terminal game state are announced to screen readers. |
| PERF-01 | Standard game engine evaluation runs synchronously in under 10 ms on a typical modern browser (target to measure). |
| DEPLOY-01 | Production build works from a static host, including a repository subpath, without server endpoints. |

## 8. Testing and development plan

### Test strategy
- Unit: all scoring vectors above; exhaustive pairwise scoring for small alphabets/lengths against an independent reference implementation; randomized invariants for larger presets; invalid input; generation constraints; transition guards; last-attempt win.
- Persistence: valid serialization/restoration, corrupt data, schema mismatch, interrupted/abandoned sessions, duplicate-result protection, unavailable storage.
- End-to-end: deterministic puzzle injection in test builds only, solve/loss flow, reload/resume, restart cancellation, notebook, keyboard and narrow-screen play.
- Accessibility: automated checks plus manual keyboard and screen-reader review.
- Phase 2 solver: independently verify that every retained candidate satisfies all historical clues and that the actual secret remains among candidates. For large spaces, use a Web Worker or bounded incremental processing; never block the main UI.

### Implementation sequence

| Milestone | Deliverable | Exit criterion |
|---|---|---|
| M1 | Pure engine and presets | Unit tests cover feedback, generation and state transitions |
| M2 | Playable browser UI | Complete games on desktop and mobile, all four levels |
| M3 | Persistence, notebook and statistics | Refresh, terminal recording and recovery tests pass |
| M4 | Accessibility, polish and deployment | E2E tests pass; static production build deployed |
| M5 (optional) | Daily Challenge and Coach | Determinism and independent candidate filtering verified |

### Definition of done
- M1–M4 requirements fulfilled and tested.
- No known critical functional, accessibility or data-loss defects.
- README includes setup, development, testing, build and deployment commands.
- CI runs lint/type-check, unit tests, build and E2E smoke tests.
- All visual assets are original or appropriately licensed.
- Difficulty parameters are play-tested and adjusted before calling them balanced.

## 9. Decisions to confirm later

The specification assumes single-player-first, no backend, TypeScript with lightweight vanilla UI, local storage and four difficulty presets. It intentionally defers the final public product name, puzzle tuning, daily challenge implementation and optional multiplayer. These can be changed without rewriting the core feedback engine.
