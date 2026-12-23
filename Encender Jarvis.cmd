@echo off
rem Doble clic: enciende el cerebro de Jarvis y abre la app en este PC.
rem Para apagarlo, cierra esta ventana.
title canx.jarvis
node "%~dp0cerebro\servidor.mjs" --abrir
pause
