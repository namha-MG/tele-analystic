@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
 if exist "%LocalAppData%\Programs\Python\Python313\python.exe" (
  "%LocalAppData%\Programs\Python\Python313\python.exe" -m venv .venv
 ) else (
  py -3 -m venv .venv
 )
)
.venv\Scripts\python.exe -m pip install -r requirements.txt --disable-pip-version-check || goto done
.venv\Scripts\python.exe server.py
:done
pause
