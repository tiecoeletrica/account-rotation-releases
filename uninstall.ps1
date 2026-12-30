# Desinstalador do ClaudEco para Windows. Apaga tudo o que o app gravou neste PC, para começar do zero:
#   irm https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/uninstall.ps1 | iex
#
# O que sai:
#   - o app instalado (%LOCALAPPDATA%\AccountRotation: Node, versões, lançador, logs, a janela do app)
#   - a pasta da extensão do Chrome (%LOCALAPPDATA%\ClaudEco)
#   - os dados das contas: ~/.claude/account-rotation, ~/.claude/claude-hub (logins guardados, uso, tokens do Desktop)
#     e ~/.claude/claude-seats (o Chrome de admin e os assentos)
#   - a statusline no ~/.claude/settings.json (volta a que existia antes do app, ou sai) e a cópia que o app guardou dele
#   - os atalhos "ClaudEco" (área de trabalho e menu Iniciar), o registro das notificações e as pastas temporárias
# O que fica: o login do Claude Code e do Claude Desktop (são deles, a conta em uso continua logada) e o Google Chrome.
# A extensão carregada no Chrome sai à mão, em chrome://extensions (o Chrome não deixa outro programa tirá-la).
#
# Variáveis para teste: AR_BASE (pasta da instalação), AR_ATALHOS (pasta dos atalhos)
& {
$ErrorActionPreference = 'Stop'

$Base = if ($env:AR_BASE) { $env:AR_BASE } else { Join-Path $env:LOCALAPPDATA 'AccountRotation' }
$Atalhos = if ($env:AR_ATALHOS) { @($env:AR_ATALHOS) } else { @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')) }
$Claude = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $env:USERPROFILE '.claude' }
$Settings = Join-Path $Claude 'settings.json'

function Passo($t) { Write-Host "`n> $t" -ForegroundColor Green }
function Apagar($p) {
  if (-not (Test-Path $p)) { return }
  # um processo que acabou de fechar pode segurar arquivo por alguns segundos
  for ($i = 0; $i -lt 10; $i++) {
    try { Remove-Item $p -Recurse -Force -ErrorAction Stop; Write-Host "  apagado: $p"; return } catch { Start-Sleep -Milliseconds 700 }
  }
  Write-Warning "Não consegui apagar $p (feche o que estiver usando e rode de novo)"
}

try {
  Write-Host 'Desinstalando o ClaudEco' -ForegroundColor Cyan

  # 1. Fecha o app: o servidor (o Node da pasta do app) e os Chromes dele (a janela do app, o de admin, os de login).
  #    O Chrome do dia a dia não é tocado: só os que rodam com um perfil do ClaudEco.
  Passo 'Fechando o ClaudEco...'
  $marcas = @($Base, (Join-Path $Claude 'claude-seats'), 'claudeco-login-')
  $procs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe' OR Name = 'chrome.exe' OR Name = 'wscript.exe' OR Name = 'powershell.exe'" |
    Where-Object {
      $c = $_.CommandLine
      $_.ProcessId -ne $PID -and $c -and @($marcas | Where-Object { $c.IndexOf($_, [StringComparison]::OrdinalIgnoreCase) -ge 0 }).Count -gt 0
    }
  # o notificador (powershell com o notificacoes.ps1) roda de dentro da pasta de versões, e já entra pela marca $Base
  foreach ($p in $procs) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  if ($procs) { Start-Sleep -Seconds 2 }

  # 2. Statusline: devolve a que existia antes do app (guardada em statusline.json), ou tira a chave
  Passo 'Devolvendo a statusline do Claude Code...'
  if (Test-Path $Settings) {
    $anterior = $null
    try { $anterior = (Get-Content (Join-Path $Base 'statusline.json') -Raw | ConvertFrom-Json).anterior } catch { }
    $node = Join-Path $Base 'node\node.exe'
    # pelo Node do app, que grava o JSON igual ao Claude Code; o PowerShell 5 estraga a formatação e os acentos
    $js = @'
const fs = require('fs');
const [arq, anterior] = process.argv.slice(1);
const cfg = JSON.parse(fs.readFileSync(arq, 'utf8') || '{}');
const cmd = cfg.statusLine?.command || '';
if (!/statusline\.mjs/.test(cmd) || !/AccountRotation/i.test(cmd)) { console.log('  a statusline não é a do ClaudEco: ficou como está'); process.exit(0); }
if (anterior) { cfg.statusLine.command = anterior; console.log('  voltou a statusline de antes: ' + anterior); }
else { delete cfg.statusLine; console.log('  statusline do ClaudEco tirada'); }
const tmp = arq + '.' + process.pid + '.tmp';
fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n');
fs.renameSync(tmp, arq);
'@
    if (Test-Path $node) { & $node -e $js $Settings ([string]$anterior); if ($LASTEXITCODE -ne 0) { Write-Warning 'Não consegui mexer no settings.json: tire a chave statusLine à mão' } }
    else { Write-Warning 'O Node do app não está mais aqui: se a statusline do ClaudEco continuar no settings.json, tire a chave statusLine à mão' }
  }
  Apagar "$Settings.account-rotation.bak"

  # 3. Os dados das contas e o app
  Passo 'Apagando os dados das contas e o app...'
  Apagar (Join-Path $Claude 'account-rotation')
  Apagar (Join-Path $Claude 'claude-hub')
  Apagar (Join-Path $Claude 'claude-seats')
  Apagar (Join-Path $env:LOCALAPPDATA 'ClaudEco')
  Apagar $Base

  # 4. Atalhos, registro das notificações e temporários
  Passo 'Tirando os atalhos e os restos...'
  foreach ($pasta in $Atalhos) {
    Apagar (Join-Path $pasta 'ClaudEco.lnk')
    Apagar (Join-Path $pasta 'Account Rotation.lnk')
  }
  Apagar 'HKCU:\Software\Classes\AppUserModelId\EcoEletrica.AccountRotation'
  Get-ChildItem $env:TEMP -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like 'claudeco-login-*' -or $_.Name -eq 'claudeco-gravacoes' -or $_.Name -like 'ar-instalador-*' } |
    ForEach-Object { Apagar $_.FullName }
  # a cópia que o botão "Desinstalar" do app roda (o PowerShell já leu, pode sair)
  Apagar (Join-Path $env:TEMP 'claudeco-desinstalar.ps1')

  Passo 'Pronto! O ClaudEco saiu deste PC.'
  Write-Host '  Falta só tirar a extensão do Chrome: abra chrome://extensions e clique em "Remover" no ClaudEco.'
  Write-Host '  O login do Claude Code e do Claude Desktop continua: a conta em uso segue logada.'
  Write-Host "`nPara instalar de novo, do zero:" -ForegroundColor Cyan
  Write-Host '  irm https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/install.ps1 | iex'
}
catch {
  Write-Host "`nA desinstalação parou: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'Rode o mesmo comando de novo. Se continuar, mande esta mensagem para o TI.' -ForegroundColor Red
}
}
