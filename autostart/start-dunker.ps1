# Dunker server + tunnel watchdog.
# Keeps the local game server on :4100 and a public tunnelmole HTTPS tunnel alive.
# When the tunnel URL changes it re-registers the Telegram bot menu button and restarts
# the game server with the new PUBLIC_URL. Runs hidden at logon via DunkerServer.vbs.
$ErrorActionPreference = 'Continue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$mainLog = Join-Path $logDir 'watchdog.log'
$stateFile = Join-Path $logDir 'state.json'
$serverOut = Join-Path $logDir 'server.out.log'
$serverErr = Join-Path $logDir 'server.err.log'
$tunnelOut = Join-Path $logDir 'tunnel.out.log'
$tunnelErr = Join-Path $logDir 'tunnel.err.log'

if ((Test-Path $mainLog) -and ((Get-Item $mainLog).Length -gt 1MB)) {
  Move-Item -Force $mainLog ($mainLog + '.old')
}

function Log([string]$msg) {
  Add-Content -Path $mainLog -Value ("[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg) -Encoding ASCII
}

function Test-Url([string]$u, [int]$timeoutSec = 12) {
  if (-not $u) { return $false }
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri $u -TimeoutSec $timeoutSec
    return ($r.StatusCode -eq 200)
  } catch {
    return $false
  }
}

function Stop-Proc([int]$procId) {
  if ($procId -gt 0) {
    try { & taskkill.exe /PID $procId /T /F 2>$null | Out-Null } catch { }
  }
}

$script:Token = [Environment]::GetEnvironmentVariable('TELEGRAM_BOT_TOKEN', 'User')
if (-not $script:Token) { $script:Token = $env:TELEGRAM_BOT_TOKEN }
if (-not $script:Token) {
  Log 'ERROR: TELEGRAM_BOT_TOKEN is not set in user environment. Exiting.'
  exit 1
}

$state = @{ tunnelPid = 0; serverPid = 0; url = '' }
if (Test-Path $stateFile) {
  try {
    $saved = Get-Content -Path $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($saved.tunnelPid) { $state.tunnelPid = [int]$saved.tunnelPid }
    if ($saved.serverPid) { $state.serverPid = [int]$saved.serverPid }
    if ($saved.url) { $state.url = [string]$saved.url }
  } catch { }
}

function Save-State {
  try {
    ($state | ConvertTo-Json -Compress) | Set-Content -Path $stateFile -Encoding ASCII
  } catch { }
}

function Start-Tunnel {
  Stop-Proc $state.tunnelPid
  Remove-Item -Force -ErrorAction SilentlyContinue $tunnelOut, $tunnelErr
  Log 'Starting tunnelmole on port 4100...'
  $p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npx -y tunnelmole 4100' `
    -WorkingDirectory $root -RedirectStandardOutput $tunnelOut -RedirectStandardError $tunnelErr `
    -WindowStyle Hidden -PassThru
  $state.tunnelPid = $p.Id
  $url = ''
  for ($i = 0; $i -lt 45; $i++) {
    Start-Sleep -Seconds 2
    if (Test-Path $tunnelOut) {
      $txt = Get-Content -Path $tunnelOut -Raw -ErrorAction SilentlyContinue
      if ($txt -and ($txt -match 'https://[a-z0-9-]+\.tunnelmole\.net')) {
        $url = $Matches[0]
        break
      }
    }
    if ($p.HasExited) { Log ("tunnelmole exited early, code " + $p.ExitCode); break }
  }
  if ($url) {
    Log ("Tunnel URL: " + $url)
    $state.url = $url
    Save-State
  } else {
    Log 'ERROR: could not obtain tunnel URL'
  }
  return $url
}

function Set-MenuButton([string]$url) {
  if (-not $url) { return }
  try {
    $body = @{ menu_button = @{ type = 'web_app'; text = 'Bunker'; web_app = @{ url = ($url.TrimEnd('/') + '/') } } } | ConvertTo-Json -Depth 5 -Compress
    $r = Invoke-RestMethod -Method Post -Uri ("https://api.telegram.org/bot" + $script:Token + "/setChatMenuButton") -ContentType 'application/json' -Body $body -TimeoutSec 20
    Log ("Menu button updated: " + $r.ok + " -> " + $url)
  } catch {
    Log ("ERROR updating menu button: " + $_.Exception.Message)
  }
}

function Start-Server([string]$publicUrl) {
  Stop-Proc $state.serverPid
  $env:PORT = '4100'
  $env:TELEGRAM_BOT_TOKEN = $script:Token
  $env:TELEGRAM_BOT_USERNAME = 'dunker_game_bot'
  $env:PUBLIC_URL = $publicUrl
  Log ("Starting game server (PUBLIC_URL=" + $publicUrl + ")...")
  $p = Start-Process -FilePath 'node' -ArgumentList 'server/index.js' `
    -WorkingDirectory $root -RedirectStandardOutput $serverOut -RedirectStandardError $serverErr `
    -WindowStyle Hidden -PassThru
  $state.serverPid = $p.Id
  Save-State
  for ($i = 0; $i -lt 10; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Url 'http://localhost:4100/health' 5) {
      Log ("Game server up (pid " + $p.Id + ")")
      return $true
    }
  }
  Log 'ERROR: game server did not pass health check'
  return $false
}

Log ("Watchdog started (pid " + $PID + ")")
$tunnelFails = 0

while ($true) {
  try {
    if (-not (Test-Url 'http://localhost:4100/health' 10)) {
      Log 'Local server is down, starting it...'
      Start-Server $state.url
    }

    $tunnelOk = $false
    if ($state.url) { $tunnelOk = Test-Url ($state.url.TrimEnd('/') + '/health') 20 }

    if ($tunnelOk) {
      $tunnelFails = 0
    } else {
      $tunnelFails++
      Log ("Tunnel check failed (" + $tunnelFails + "/2)")
      if ($tunnelFails -ge 2) {
        $newUrl = Start-Tunnel
        $tunnelFails = 0
        if ($newUrl) {
          Set-MenuButton $newUrl
          Start-Server $newUrl
        }
      }
    }
    Save-State
  } catch {
    Log ("ERROR in loop: " + $_.Exception.Message)
  }
  Start-Sleep -Seconds 40
}
