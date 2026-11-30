<div align="center">

<img src="assets/logo.svg" width="88" alt="CS2Speak logo" />

# CS2Speak

**Live chat translation for Counter-Strike 2.**<br />
Read what your teammates write, in your language, right where the chat is.

[![CI](https://github.com/YOUR_GITHUB_USERNAME/cs2speak/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR_GITHUB_USERNAME/cs2speak/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/YOUR_GITHUB_USERNAME/cs2speak?color=4c8a3f)](https://github.com/YOUR_GITHUB_USERNAME/cs2speak/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/YOUR_GITHUB_USERNAME/cs2speak/total?color=4c8a3f)](https://github.com/YOUR_GITHUB_USERNAME/cs2speak/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-4c8a3f)](LICENSE)
![Windows](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-1b1e22)

<img src="docs/screenshot.jpg" alt="CS2Speak overlay next to the in-game chat, with the settings window open" />

</div>

## What it does

You queue into a match, someone types `два на б, нужна помощь` and nobody knows what it means.
CS2Speak picks up every chat message as it arrives, translates it and shows it on top of the
game, styled like the in-game chat:

```
Dmitry @ B Site: two on B, need help
RU  два на б, нужна помощь
```

- **Live overlay** in the CS2 chat style: team colors, `*DEAD*` and location tags, fades out like
  the real chat. Click-through, so it never gets in your way.
- **Only there when you play.** The overlay hides as soon as you alt-tab out of CS2.
- **Good translations.** DeepL (free key) for the best results, Google with zero setup, or your
  own LibreTranslate server. Language detection is automatic.
- **Skips the noise.** Messages already in your language, your own messages and things like `gg`,
  `ez` or `1v3` are left alone.
- **Reply in their language.** Type your answer, CS2Speak translates it and you send it with one
  key in game.
- **Chat history** of the last 100 messages, in case one faded out too fast.
- Floating button, tray icon and hotkeys. Starts with Windows if you want.

## Is this safe to use with VAC?

CS2Speak was built around one rule: **it never touches the game.**

| CS2Speak does                                                 | CS2Speak never does                 |
| ------------------------------------------------------------- | ----------------------------------- |
| Read `console.log`, a text file CS2 writes when you ask it to | Inject DLLs or hook into `cs2.exe`  |
| Draw its own transparent window on top of the game            | Read or write game memory           |
| Ask Windows for the title of the active window                | Send keyboard or mouse input to CS2 |
| Write a `.cfg` file that _you_ run with your own key bind     | Modify game files                   |

That is the same category of tool as Discord's or OBS's own windows sitting above a game.
No third-party tool can promise anything on Valve's behalf, but CS2Speak stays strictly on the
outside of the game process. Pull requests that change this will not be merged.

## Install

1. Download the latest **`CS2Speak-Setup-x.y.z.exe`** (installer) or
   **`CS2Speak-x.y.z-portable.exe`** from the [releases page](https://github.com/YOUR_GITHUB_USERNAME/cs2speak/releases/latest).
2. Windows SmartScreen may warn you because the app isn't code-signed. Click
   _More info_ &rarr; _Run anyway_.

## Setup (once)

1. **Tell CS2 to write the console log.** In Steam, right-click _Counter-Strike 2_ &rarr;
   _Properties_ &rarr; _Launch options_ and add:
   ```
   -condebug
   ```
2. **Use Fullscreen Windowed.** In CS2: _Settings_ &rarr; _Video_ &rarr; _Display Mode_ &rarr;
   _Fullscreen Windowed_. Nothing can draw over exclusive fullscreen, that's a Windows
   limitation.
3. **Start CS2Speak.** It finds your CS2 install through your Steam library automatically. If you
   have an unusual setup, pick `game\csgo\console.log` by hand under _Settings_.

That's it. Join a match and the translations show up above the chat.

## Using it

| Where            | What                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Overlay          | Shows translated chat. _Settings &rarr; Move overlay_ to drag it where you want, then _Done_. |
| Floating button  | Click to open the CS2Speak window, drag to move it. Can be turned off.                        |
| Tray icon        | Open the window, toggle the overlay, quit.                                                    |
| `Ctrl+Shift+F9`  | Toggle the overlay                                                                            |
| `Ctrl+Shift+F10` | Open or close the CS2Speak window                                                             |

Both hotkeys can be changed in the settings. They are registered the normal way through
Windows, not through a keyboard hook.

<img src="docs/panel.png" alt="The Chat, Reply and Settings tabs" />

### Translation services

| Service            | Setup                                                                                            | Quality                                        |
| ------------------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| **DeepL**          | Free API key at [deepl.com/pro-api](https://www.deepl.com/pro-api), 500,000 characters/month     | Best, handles casual chat well                 |
| **Google**         | None, works out of the box (default)                                                             | Good, may be rate limited if chat is very busy |
| **LibreTranslate** | URL of a [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) server, optional key | Depends on the server, fully self-hostable     |

API keys are stored encrypted with Windows' own data protection.

### Replying in another language

CS2Speak doesn't type into the game. Instead:

1. Run this **once** in the CS2 console (or put it in your `autoexec.cfg`):
   ```
   bind "F8" "exec cs2speak_reply"
   ```
2. In the _Reply_ tab, type your message, pick a language (or _Language of the last message_)
   and click **Save to cfg** (or press `Ctrl+Enter`).
3. Back in CS2, press `F8`. Your translated message is sent like any other chat message.

You can change the key in the _Reply_ tab, the shown command updates with it.

## Troubleshooting

<details>
<summary><b>The overlay doesn't show up over the game</b></summary>

- Set CS2 to _Fullscreen Windowed_ (see setup).
- If _Only while CS2 is the active window_ is on, the overlay hides while you're tabbed out.
  That's intended. Turn it off to always see it.
- Check that _Show overlay_ is on and press _Test message_.

</details>

<details>
<summary><b>The status says "Waiting for CS2" or nothing gets translated</b></summary>

- `-condebug` must be in the launch options and CS2 restarted afterwards.
- Look at _Settings &rarr; Game_. The path must point to
  `...\steamapps\common\Counter-Strike Global Offensive\game\csgo\console.log`.
- CS2Speak only sees what CS2 writes to `console.log`. Match chat is written there; if a kind of
  chat never appears in that file, CS2Speak can't pick it up.

</details>

<details>
<summary><b>"Google: rate limited"</b></summary>

The free Google endpoint throttles busy users. Switch to DeepL with a free key, it is also the
better translator.
</details>

<details>
<summary><b>My own messages get translated</b></summary>

Enter your in-game name under _Settings &rarr; Translation &rarr; Your name in game_.
</details>

## Privacy

Chat messages are sent to the translation service you pick, nothing else leaves your PC.
No accounts, no analytics, no telemetry. Settings live in `%APPDATA%\CS2Speak\settings.json`.

## Building from source

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/cs2speak.git
cd cs2speak
npm install
npm start          # build and run
npm test           # unit tests
npm run dist       # Windows installer + portable exe in release/
```

```
src/
  main/        Electron main process: log tailer, chat parser, translation, windows, tray
  preload/     the small API the windows get access to
  renderer/    overlay, floating button and the settings window (plain TypeScript, no framework)
  shared/      types and helpers used on both sides
test/          vitest tests, including a sample console.log
```

## Contributing

Bug reports and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).
If you play in a language that gets translated badly, an issue with a few example messages helps
a lot.

## License

[MIT](LICENSE) &copy; 2026 Enrico

Fonts: [Roboto Condensed](https://fonts.google.com/specimen/Roboto+Condensed) and
[Barlow Condensed](https://github.com/jpt/barlow), both under the SIL Open Font License.

CS2Speak is not affiliated with or endorsed by Valve Corporation. Counter-Strike is a trademark
of Valve Corporation.
