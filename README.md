# Compact Notice (Paseo plugin)

A lightweight [Paseo](https://paseo.sh) plugin that shows a centered `Compact completed` divider in the chat timeline, hides the completed `/compact` user message, and sends a Paseo notification when context compaction finishes.

Works with both native providers (emitting `compaction` timeline items) and ACP providers (such as Antigravity) where `/compact` runs as a regular slash command.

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
