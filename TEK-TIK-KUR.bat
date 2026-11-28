@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0KUR.ps1"
echo.
echo Kapatmak icin bir tusa bas. (Hata varsa kurulum-log.txt dosyasini gonder)
pause >nul
