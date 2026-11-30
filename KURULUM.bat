@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0KURULUM.ps1"
echo.
echo Kapatmak icin herhangi bir tusa basin. Hata olusursa kurulum-log.txt dosyasini inceleyin.
pause >nul
