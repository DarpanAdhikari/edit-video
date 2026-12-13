@echo off
cd /d "%~dp0"
where ffmpeg >nul 2>nul || (echo FFmpeg not found. Install it with: winget install Gyan.FFmpeg  ^(then reopen this window^) & pause & exit /b 1)
if not exist .venv python -m venv .venv
call .venv\Scripts\activate
pip install -q -r requirements.txt
if "%CUTROOM_HOST%"=="" set CUTROOM_HOST=127.0.0.1
start "" http://127.0.0.1:8000
python -m uvicorn app:app --host %CUTROOM_HOST% --port 8000
pause
