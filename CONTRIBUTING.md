# Contributing

Thanks for wanting to help. A few things to know before you start.

## The one hard rule

CS2Speak stays outside the game. It reads `console.log`, draws its own windows and writes a
`.cfg` file the player runs themselves. Pull requests that inject into `cs2.exe`, read or write
game memory, hook anything or simulate input will be closed, no matter how useful the feature is.
Keeping people's accounts safe matters more.

## Getting started

```bash
npm install
npm start
```

`npm run watch` rebuilds TypeScript on save. HTML and CSS changes need a restart of the app.

Before opening a pull request:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
```

CI runs the same steps on Windows and Linux.

## Where things are

- `src/main/chat-parser.ts` turns console lines into chat messages. If CS2 changes its log
  format, this is the place, and `test/fixtures/console.log` should get a new example.
- `src/main/translate/` has one file per translation service.
- `src/renderer/` holds the three windows. No framework, just TypeScript and CSS.

## Bug reports

Please include your Windows version, the CS2 display mode and, if chat isn't detected, a few
lines of your `console.log` around a chat message. Blank out player names if you like.

## Style

Prettier and ESLint decide formatting. Keep comments short and only where the code doesn't
explain itself. Commit messages: short, lowercase, describe what changed
("fix overlay position on second monitor").
