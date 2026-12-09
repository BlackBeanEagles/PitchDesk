# SignalDesk

An evidence-backed research desk with local Ollama agents, a forecast ledger, paper portfolio stress testing and beginner explanations.

See [GUIDE.md](GUIDE.md) for setup, dataset schema, architecture, limits, validation and demo instructions.

```
ollama serve
node scripts/build.mjs
node server.mjs
```

Open http://127.0.0.1:4173. No npm installation or API key is needed. On this Windows computer, Start-SignalDesk.cmd finds the bundled Node runtime.

The official market dataset has not been supplied. Included data is synthetic. Hosted previews use labelled deterministic rules; local Ollama executes three analyst calls and a judge call.

AI coding assistant: OpenAI Codex. Research inference: Ollama when enabled. Education and paper trading only; forecasts are uncalibrated and returns are not promised.

The enhanced workspace includes streamed agent progress, 20 saved research sessions in browser IndexedDB, before/after shock comparisons, a five-step guided tour, and a printable client report with exact source passages. The Data room validates JSON and maps price CSV columns, reviews coverage before import, and provides a fully synthetic 50-company demo. Official organiser files remain pending.
