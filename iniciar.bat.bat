@echo off
title GESTASSP CRM - Servidor

echo.
echo  ================================================
echo   GESTASSP CRM - Iniciando servidores...
echo  ================================================
echo.

:: Mata processos antigos na porta 3001
echo [1/3] Limpando processos anteriores...
taskkill /IM node.exe /F >nul 2>&1
timeout /t 2 >nul

:: Inicia o backend em janela separada
echo [2/3] Iniciando Backend (porta 3001)...
start "GESTASSP - Backend" cmd /k "cd /d "%~dp0" && node --env-file=.env.local server.cjs"

:: Aguarda o backend subir
timeout /t 3 >nul

:: Inicia o frontend em janela separada
echo [3/3] Iniciando Frontend (porta 3000)...
start "GESTASSP - Frontend" cmd /k "cd /d "%~dp0" && npm run dev"

:: Aguarda o frontend subir
timeout /t 5 >nul

:: Abre o navegador automaticamente
echo.
echo  Abrindo navegador...
start "" "http://localhost:3000/#/proposals"

echo.
echo  ================================================
echo   Tudo iniciado! Pode fechar esta janela.
echo  ================================================
echo.
pause
