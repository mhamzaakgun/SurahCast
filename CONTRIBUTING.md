# Contributing to SurahCast

Thank you for your interest in improving **SurahCast**!

## Ways to Contribute

1. **Report Sync or Translation Issues:** Open an issue with the exact URL (e.g. `/2/255?reciter=qdc-97`), reciter name, and timestamp.
2. **Add / Improve UI Translations:** Edit `src/lib/i18n.ts` and ensure all `UiStrings` keys compile cleanly with `npx tsc --noEmit`.
3. **Word Timing & Reciter Contributions:** Submit millisecond timing JSON updates under `public/data/ea-timings/` or `public/data/mp3q-timings/`.

## Development Workflow

```bash
npm install
npm run dev
```

Before opening a Pull Request, verify that TypeScript and the production bundle succeed cleanly:

```bash
npm run build
```
