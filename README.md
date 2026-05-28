# Dual N-Back

A browser-based implementation of the Dual N-Back cognitive training task — no build tools, no dependencies, just three files.

## What is Dual N-Back?

Each trial shows a highlighted square on a 3×3 grid and plays a spoken letter. Your job is to remember both streams independently and respond when either one matches what appeared **N steps ago**.

Research suggests regular practice improves working memory and fluid intelligence.

## How to Play

1. Open `index.html` in any modern browser.
2. Choose an N level (default: 2).
3. Click **Start**.
4. During each 3-second trial:
   - Press **A** (or click Position) if the grid position matches the one from N trials ago.
   - Press **L** (or click Letter) if the spoken letter matches the one from N trials ago.
5. After 20 trials, a results table and trial-by-trial log are shown.

You can stop a session early with the **Stop** button and restart immediately from the results screen.

## Scoring

| Outcome | Meaning |
|---|---|
| **H** Hit | There was a match and you responded |
| **M** Miss | There was a match but you didn't respond |
| **FA** False Alarm | You responded but there was no match |

Accuracy = Hits / (Hits + Misses + False Alarms)

## Configuration

Edit the `config` object at the top of `game.js`:

```js
const config = {
  trialDurationMs:   3000,   // how long each stimulus is shown (ms)
  feedbackDurationMs: 500,   // how long the hit/miss feedback flashes (ms)
  letters: ['C','H','K','L','Q','R','S','T'],  // letter pool
  totalTrials:       20,     // trials per session
  matchChance:       0.33,   // probability of a match on any given trial
};
```

## Files

```
index.html   — layout and DOM structure
style.css    — dark-theme styling
game.js      — all game logic (trial generation, scoring, audio, rendering)
```

## Browser Requirements

- Web Speech API for letter audio (supported in Chrome, Edge, Firefox, Safari)
- No internet connection required
