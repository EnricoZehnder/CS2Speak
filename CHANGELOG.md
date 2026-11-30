# Changelog

## 1.0.0 - 2026-11-30

First release.

- Reads CS2 chat from `console.log` (needs `-condebug`) and finds the game through the Steam
  library folders
- Overlay in the style of the in-game chat with team colors, location and `*DEAD*` tags
- Overlay and floating button hide while CS2 isn't the active window (can be turned off)
- Translation through DeepL, Google or LibreTranslate, with language detection and caching
- Skips your own messages, messages already in your language and short slang like `gg`
- Reply tab: translate your answer and send it in game through a `.cfg` file and a key bind
- Chat history, tray icon, hotkeys, start with Windows
- API keys stored encrypted
