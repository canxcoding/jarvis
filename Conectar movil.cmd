@echo off
rem Hace visible el Jarvis de este PC en tu red privada de Tailscale, y solo en ella.
rem Para quitarlo: tailscale serve reset
title canx.jarvis - conectar el movil
set "TS=%ProgramFiles%\Tailscale\tailscale.exe"
if not exist "%TS%" (
  echo.
  echo   Falta instalar Tailscale en este PC: https://tailscale.com/download
  echo.
  pause
  exit /b 1
)
"%TS%" serve --bg 5190
echo.
echo   Si arriba sale un enlace, abrelo: es para permitir HTTPS en tu red. Luego vuelve a abrir este archivo.
echo   Si no, ya esta: en Jarvis, ajustes, conectar el movil.
echo.
pause
