<#
.SYNOPSIS
  Starts, checks or stops the dev servers for chaim, lip, peace and tithe
  (ports 7172-7175). Chief (7171) is left alone: run it yourself with
  `pnpm dev:host`.

.DESCRIPTION
  Each app gets its own process and its own log in %TEMP%, so one app
  stopping does not take the others with it.

  The processes are created through WMI (Win32_Process.Create), so they do
  not belong to the window or tool that ran this script. A process started
  with Start-Process or `turbo run dev` from a terminal or an automation
  shell lives in that shell's Windows job object. When that shell closes,
  everything in the job is killed with no error in the log. That is why
  7172-7175 kept stopping. Servers started here keep running until you
  stop them or sign out.

  Shutting down from the Start menu signs you out too. With Windows Fast
  Startup on, "Shut down" logs the session off and hibernates, so every
  program you started (these, Chief on 7171 and PocketBase on 8091) is
  gone when you sign back in. To have these four start again on their own
  each time you sign in, run this once with -InstallStartup; it puts a
  small .cmd in your Startup folder. -RemoveStartup takes it out.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1 -Status
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1 -Stop
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1 -Only lip
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1 -InstallStartup
  powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1 -RemoveStartup
#>
param(
	[switch]$Status,
	[switch]$Stop,
	[string[]]$Only,
	[switch]$InstallStartup,
	[switch]$RemoveStartup
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apps = [ordered]@{ chaim = 7172; lip = 7173; peace = 7174; tithe = 7175 }
if ($Only) {
	foreach ($name in $Only) { if (-not $apps.Contains($name)) { throw "Unknown app '$name'. Use: $($apps.Keys -join ', ')" } }
}

$startupCmd = Join-Path ([Environment]::GetFolderPath('Startup')) 'azbolt_B dev servers.cmd'
if ($InstallStartup) {
	$body = "@echo off`r`npowershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`"`r`n"
	[System.IO.File]::WriteAllText($startupCmd, $body, (New-Object System.Text.UTF8Encoding $false))
	"Installed: $startupCmd"
	"Chaim, LIP, Peace and Tithe will start each time you sign in."
	return
}
if ($RemoveStartup) {
	Remove-Item $startupCmd -ErrorAction SilentlyContinue
	"Removed: $startupCmd"
	return
}

function Get-Listener([int]$port) {
	Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
}

function Get-Tree([int]$id) {
	# The process and everything below it, children first.
	$all = Get-CimInstance Win32_Process
	$out = New-Object System.Collections.Generic.List[int]
	$walk = {
		param($p)
		foreach ($c in ($all | Where-Object { $_.ParentProcessId -eq $p })) { & $walk $c.ProcessId }
		$out.Add($p)
	}
	& $walk $id
	$out
}

foreach ($name in $apps.Keys) {
	if ($Only -and $Only -notcontains $name) { continue }
	$port = $apps[$name]
	$log = Join-Path $env:TEMP "azb_b_dev_$name.log"
	$listen = Get-Listener $port

	if ($Status) {
		$state = if ($listen) { "up (pid $($listen.OwningProcess))" } else { 'down' }
		'{0,-6} {1}  {2}  log: {3}' -f $name, $port, $state, $log
		continue
	}

	if ($Stop) {
		$pidFile = Join-Path $env:TEMP "azb_b_dev_$name.pid"
		$ids = @()
		if (Test-Path $pidFile) { $ids += Get-Tree ([int](Get-Content $pidFile)) }
		if ($listen) { $ids += $listen.OwningProcess }
		foreach ($id in ($ids | Select-Object -Unique)) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
		Remove-Item $pidFile -ErrorAction SilentlyContinue
		"$name stopped"
		continue
	}

	if ($listen) {
		"$name already up on $port (pid $($listen.OwningProcess))"
		continue
	}

	$dir = Join-Path $root "apps\$name"
	# No "--" before --host: pnpm passes it on as a literal "--", and vite
	# then ignores --host and listens on ::1 only, so 127.0.0.1 and the LAN
	# could not reach it even though `localhost` could.
	# When vite ends by itself, the log's last line says when and how. A
	# log that just stops was ended from outside (its window closed, sign-out).
	$cmd = "cmd.exe /d /c `"pnpm run dev --host > `"$log`" 2>&1 & echo [dev-others] exited %date% %time% code %errorlevel% >> `"$log`"`""
	# No window (SW_HIDE = 0): a minimised console on the taskbar was easy to
	# close by mistake, which stops the server with nothing in its log.
	$startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }
	$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
		CommandLine = $cmd
		CurrentDirectory = $dir
		ProcessStartupInformation = $startup
	}
	if ($r.ReturnValue -ne 0) { throw "Could not start $name (WMI error $($r.ReturnValue))" }
	Set-Content -Path (Join-Path $env:TEMP "azb_b_dev_$name.pid") -Value $r.ProcessId -Encoding ascii
	"$name starting on $port (pid $($r.ProcessId)), log: $log"
}

if (-not $Status -and -not $Stop) {
	# Wait up to a minute for every app started here to listen.
	$want = @($apps.Keys | Where-Object { -not $Only -or $Only -contains $_ })
	for ($i = 0; $i -lt 60; $i++) {
		$down = @($want | Where-Object { -not (Get-Listener $apps[$_]) })
		if (-not $down) { break }
		Start-Sleep -Seconds 1
	}
	foreach ($name in $want) {
		$up = [bool](Get-Listener $apps[$name])
		'{0,-6} {1}  {2}' -f $name, $apps[$name], $(if ($up) { 'up' } else { 'NOT UP: see the log' })
	}
}
