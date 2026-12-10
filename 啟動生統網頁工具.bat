@echo off
chcp 65001 >nul
echo ============================================================
echo   ATELIER BIOSTATISTICA — 啟動本地生物統計與 Seaborn 伺服器
echo   網址: http://localhost:8000
echo ============================================================
start "" "http://localhost:8000"
if exist "C:\Users\morris4837\AppData\Local\Programs\Python\Python310\python.exe" (
    "C:\Users\morris4837\AppData\Local\Programs\Python\Python310\python.exe" "%~dp0server.py" 8000
) else (
    python "%~dp0server.py" 8000
)
pause
