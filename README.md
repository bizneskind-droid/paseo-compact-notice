# Compact Notice (Paseo plugin)

A lightweight [Paseo](https://paseo.sh) plugin that shows a centered `Compact completed` / `Compress completed` divider in the chat timeline, hides the completed `/compact` or `/compress` user message, and sends a Paseo notification when context compaction finishes.

Works with both native providers (emitting `compaction` timeline items) and ACP/CLI providers (such as Antigravity, Gemini CLI, and Hermes) where `/compact` or `/compress` runs as a regular slash command.

![Compact completed divider](assets/screenshot.png)

## Installation

```bash
paseo plugin add git:bizneskind-droid/paseo-compact-notice
```

## Development

```bash
npm install
npm run typecheck
```

## License

MIT
