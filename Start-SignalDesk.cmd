@echo off
setlocal
cd /d "%~dp0"
set "SIGNALDESK_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "SIGNALDESK_NODE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1208-852-0_26.1208.852.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
"%SIGNALDESK_NODE%" scripts/build.mjs
if errorlevel 1 goto failed
echo Start Ollama separately with: ollama serve
echo Open http://127.0.0.1:4173 in your browser.
"%SIGNALDESK_NODE%" server.mjs
:failed
pause
