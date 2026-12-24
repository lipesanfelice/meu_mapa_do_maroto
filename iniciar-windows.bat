@echo off
rem De dois cliques neste arquivo para abrir o Mapa da Casa.
rem Sem acentos de proposito: o Windows pode trocar as letras.
title Mapa da Casa
cd /d "%~dp0"

if not exist "scripts\iniciar.mjs" goto dentro_do_zip
node --version >nul 2>nul
if errorlevel 1 goto sem_node

:rodar
node scripts\iniciar.mjs
if errorlevel 1 pause
exit /b

:dentro_do_zip
echo.
echo Este arquivo precisa ficar junto com o resto do projeto.
echo Se voce abriu o ZIP, clique nele com o botao direito, escolha "Extrair Tudo"
echo e abra o iniciar-windows de dentro da pasta extraida.
echo.
pause
exit /b 1

:sem_node
echo.
echo Falta o Node.js, o programa gratuito que faz o app funcionar.
winget --version >nul 2>nul
if errorlevel 1 goto pelo_site
echo Posso instalar agora. Ao responder S, voce aceita os termos do Node.js e do winget.
echo.
choice /c SN /m "Instalar o Node.js"
if errorlevel 2 goto pelo_site
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
rem Esta janela ainda nao conhece o programa recem-instalado.
set "PATH=%PATH%;%ProgramFiles%\nodejs"
node --version >nul 2>nul
if not errorlevel 1 goto rodar

:pelo_site
echo.
echo Instale a versao LTS pela pagina que vai abrir e depois abra este arquivo de novo.
start "" "https://nodejs.org/pt/download"
echo.
pause
exit /b 1
