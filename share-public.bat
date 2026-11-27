@echo off
REM ---------------------------------------------------------------
REM  Rafiq: share the app on the internet with a temporary link.
REM  Double-click this file. Close both windows to stop sharing.
REM ---------------------------------------------------------------
cd /d "%~dp0"

where cloudflared >nul 2>nul
if errorlevel 1 (
  echo.
  echo  cloudflared is not installed yet. Installing it now (one time only)...
  echo.
  winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
  echo.
  echo  Installed. Please CLOSE this window and double-click share-public.bat again.
  pause
  exit /b
)

echo.
set /p ACCESS_CODE=Choose an access code that visitors must type (e.g. rafiq2026): 
if "%ACCESS_CODE%"=="" (
  echo An access code is required for a public link.
  pause
  exit /b
)

echo.
echo  Starting the app in a second window...
start "Rafiq app (close to stop)" cmd /k "npm start"
timeout /t 3 /nobreak >nul

echo.
echo  ============================================================
echo   Your public link appears below, ending in .trycloudflare.com
echo   Share it together with the access code: %ACCESS_CODE%
echo   (Visitors: any user name, password = the access code)
echo   The link works only while this window stays open.
echo  ============================================================
echo.
cloudflared tunnel --url http://localhost:3000
