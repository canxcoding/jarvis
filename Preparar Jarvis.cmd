@echo off
rem La primera vez: mira que falta en este PC. No descarga nada sin preguntarte.
title jarvis - preparar
where node >nul 2>nul || (echo. & echo   Falta Node: instalalo desde https://nodejs.org y vuelve a abrir esto. & echo. & pause & exit /b 1)
node "%~dp0cerebro\preparar.mjs"
pause
