@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\sw.js" (
  if not exist "node_modules\vite\bin\vite.js" (
    call npm ci
    if errorlevel 1 goto failed
  )
  call npm run build
  if errorlevel 1 goto failed
)
node scripts\play.mjs --open
if errorlevel 1 goto failed
exit /b 0

:failed
echo Khong mo duoc game. Kiem tra Node.js, npm va cong 4287.
pause
exit /b 1
