@echo off
setlocal
cd /d "%~dp0"

set NODE="%CD%\.tools\node\node.exe"
set NPM="%CD%\.tools\node\npm.cmd"

if not exist %NODE% (
  echo Portable Node.js was not found in .tools\node
  echo Install Node.js LTS, then run: npm install ^&^& npm start
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo Installing dependencies...
  call %NPM% install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting Discover Bahir Dar...
echo Open http://localhost:3000  (login is the first page)
echo.
%NODE% server.js
pause
