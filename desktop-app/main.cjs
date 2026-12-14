const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const SITE_URL = 'https://fortnite-ultimate-tweaks.higgsfield.app';

const TWEAK_CHECKS = {
  'net-energy': {
    name: 'Energiesparen des Netzwerkadapters',
    script: "Get-NetAdapter -ErrorAction Stop | ForEach-Object { try { $p=Get-NetAdapterPowerManagement -Name $_.Name -ErrorAction Stop; \"$($_.Name): Energiesparmodus $($p.AllowComputerToTurnOff)\" } catch { \"$($_.Name): Prüfung nicht möglich: $($_.Exception.Message)\" } }"
  },
  'net-background': {
    name: 'Hintergrund-Downloads',
    script: "Get-Service BITS,DoSvc -ErrorAction SilentlyContinue | ForEach-Object { \"$($_.DisplayName): $($_.Status)\" }"
  },
  'net-dns': {
    name: 'DNS-Einstellungen',
    script: "Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses.Count -gt 0 } | ForEach-Object { \"$($_.InterfaceAlias): $($_.ServerAddresses -join ', ')\" }"
  },
  'fn-replays': {
    name: 'Fortnite-Wiederholungen',
    script: "$p = Join-Path $env:LOCALAPPDATA 'FortniteGame\\Saved\\Config\\WindowsClient\\GameUserSettings.ini'; if (Test-Path $p) { $m = Select-String -Path $p -Pattern 'Replay|RecordReplays' ; if ($m) { $m.Line } else { 'Keine Replay-Einstellung in der Konfigurationsdatei gefunden.' } } else { 'Fortnite-Konfigurationsdatei nicht gefunden. Fortnite einmal starten und erneut prüfen.' }"
  },
  'fn-background': {
    name: 'Hintergrundprogramme',
    script: "Get-Process | Sort-Object CPU -Descending | Select-Object -First 6 | ForEach-Object { \"$($_.ProcessName): CPU-Zeit $([math]::Round($_.CPU,1)) s\" }"
  },
  'fn-fullscreen': {
    name: 'Vollbildoptimierungen',
    script: "$p = 'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers'; if (Test-Path $p) { (Get-ItemProperty $p).PSObject.Properties | Where-Object { $_.Name -match 'FortniteClient' } | ForEach-Object { \"$($_.Name): $($_.Value)\" } } else { 'Keine benutzerdefinierten Kompatibilitätseinträge gefunden.' }"
  },
  'cpu-amd-chipset': {
    name: 'AMD-Prozessor / Chipsatz',
    script: "Get-CimInstance Win32_Processor | ForEach-Object { \"$($_.Name) — $($_.Manufacturer)\" }"
  },
    'cpu-amd-power': {
    name: 'Windows-Energieprofil',
    script: "powercfg /getactivescheme"
  },
  'cpu-intel-chipset': {
    name: 'Intel-Prozessor / Plattform',
    script: "Get-CimInstance Win32_Processor | ForEach-Object { \"$($_.Name) — $($_.Manufacturer)\" }"
  },
  'cpu-intel-power': {
    name: 'Windows-Energieprofil',
    script: "powercfg /getactivescheme"
  },
  'gpu-nv-lowlatency': {
    name: 'NVIDIA Low Latency',
    manual: 'Das NVIDIA-Treiberprofil lässt sich nicht zuverlässig über eine allgemeine Windows-Schnittstelle auslesen. Bitte in der NVIDIA-Systemsteuerung prüfen.'
  },
  'gpu-nv-shader': {
    name: 'NVIDIA Shader-Cache',
    manual: 'Die Shader-Cache-Einstellung bitte in der NVIDIA-Systemsteuerung unter 3D-Einstellungen prüfen.'
  },
  'gpu-nv-reflex': {
    name: 'NVIDIA Reflex',
    manual: 'NVIDIA Reflex wird direkt in Fortnite unter Video / Erweiterte Grafik geprüft.'
  },
  'gpu-amd-antilag': {
    name: 'AMD Radeon Anti-Lag',
    manual: 'Radeon Anti-Lag bitte im AMD Software: Adrenalin Edition-Profil für Fortnite prüfen.'
  },
  'gpu-amd-chill': {
    name: 'AMD Radeon Chill',
    manual: 'Radeon Chill bitte im AMD Software: Adrenalin Edition-Profil für Fortnite prüfen.'
  },
  'gpu-amd-sync': {
    name: 'AMD Synchronisierung',
    manual: 'V-Sync und Synchronisierung bitte im AMD-Treiberprofil und in Fortnite prüfen.'
  },
  'input-key-repeat': {
    name: 'Tastatur-Wiederholrate',
    script: "$p = Get-ItemProperty 'HKCU:\\Control Panel\\Keyboard'; \"Verzögerung: $($p.KeyboardDelay); Wiederholrate: $($p.KeyboardSpeed)\""
  },
  'input-key-filter': {
    name: 'Einrast- und Filtertasten',
    script: "$a = Get-ItemProperty 'HKCU:\\Control Panel\\Accessibility\\StickyKeys' -ErrorAction SilentlyContinue; $b = Get-ItemProperty 'HKCU:\\Control Panel\\Accessibility\\Keyboard Response' -ErrorAction SilentlyContinue; \"Einrasttasten-Flags: $($a.Flags); Filtertasten-Flags: $($b.Flags)\""
  },
  'input-mouse-accel': {
    name: 'Mausbeschleunigung',
    script: "$p=Get-ItemProperty 'HKCU:\\Control Panel\\Mouse'; \"MouseSpeed: $($p.MouseSpeed); Schwelle 1: $($p.MouseThreshold1); Schwelle 2: $($p.MouseThreshold2)\""
  },
  'ram-info': {
    name: 'Arbeitsspeicher',
    script: "$c=Get-CimInstance Win32_ComputerSystem; $o=Get-CimInstance Win32_OperatingSystem; \"Installiert: $([math]::Round($c.TotalPhysicalMemory/1GB,1)) GB; verfügbar: $([math]::Round($o.FreePhysicalMemory/1MB,1)) GB\""
  },
  'storage-info': {
    name: 'Laufwerke',
    script: "Get-Volume | Where-Object DriveLetter | ForEach-Object { \"$($_.DriveLetter): $($_.FileSystemLabel) — frei $([math]::Round($_.SizeRemaining/1GB,1)) GB von $([math]::Round($_.Size/1GB,1)) GB\" }"
  },
  'services-info': {
    name: 'Windows-Dienste',
    script: "Get-Service -Name BITS,DoSvc,SysMain,WSearch -ErrorAction SilentlyContinue | ForEach-Object { \"$($_.DisplayName): $($_.Status)\" }"
  },
  'input-usb-power': {
    name: 'USB-Geräte',
    script: "Get-PnpDevice -Class USB -ErrorAction SilentlyContinue | Where-Object Status -eq 'OK' | Select-Object -First 12 | ForEach-Object { $_.FriendlyName }"
  },
  'input-controller-game': {
    name: 'Controller-Erkennung',
    script: "Get-PnpDevice -Class HIDClass -ErrorAction SilentlyContinue | Where-Object { $_.FriendlyName -match 'controller|gamepad|Xbox|DualSense|Wireless Controller' } | ForEach-Object { \"$($_.FriendlyName): $($_.Status)\" }"
  },
  'win-game-mode': {
    name: 'Windows Game Mode',
    script: "$p = 'HKCU:\\Software\\Microsoft\\GameBar'; if (Test-Path $p) { $v = Get-ItemProperty $p; \"AutoGameModeEnabled: $($v.AutoGameModeEnabled); AllowAutoGameMode: $($v.AllowAutoGameMode)\" } else { 'Game-Mode-Registrywerte nicht vorhanden.' }"
  },
  'win-capture': {
    name: 'Game DVR und Hintergrundaufnahme',
    script: "$a = Get-ItemProperty 'HKCU:\\System\\GameConfigStore' -ErrorAction SilentlyContinue; $b = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -ErrorAction SilentlyContinue; \"GameDVR_Enabled: $($a.GameDVR_Enabled); AppCaptureEnabled: $($b.AppCaptureEnabled)\""
  },
  'win-startup': {
    name: 'Autostart-Apps',
    script: "$paths = @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'); foreach ($p in $paths) { if (Test-Path $p) { (Get-ItemProperty $p).PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object { \"$($_.Name): $($_.Value)\" } } }; Get-ChildItem ([Environment]::GetFolderPath('Startup')) -ErrorAction SilentlyContinue | ForEach-Object { \"Autostart-Ordner: $($_.Name)\" }"
  },
  'win-power': {
    name: 'Windows-Energieplan',
    script: 'powercfg /getactivescheme'
  }
};


// Only these reversible Windows changes are currently supported.
// Snapshots are stored locally before the first change and are never overwritten.
const REVERSIBLE_TWEAKS = {
  'win-game-mode': {
    name: 'Windows Game Mode',
    snapshot: "$k='HKCU:\\Software\\Microsoft\\GameBar'; $exists=Test-Path $k; $p=Get-ItemProperty -Path $k -ErrorAction SilentlyContinue; $v=@{}; foreach($n in @('AutoGameModeEnabled','AllowAutoGameMode')) { $has=$null -ne $p -and ($p.PSObject.Properties.Name -contains $n); $v[$n]=@{exists=$has;value=$(if($has){[int]$p.$n}else{$null})} }; [pscustomobject]@{keyExists=$exists;values=$v}|ConvertTo-Json -Compress -Depth 5",
    apply: "$k='HKCU:\\Software\\Microsoft\\GameBar'; New-Item -Path $k -Force|Out-Null; New-ItemProperty -Path $k -Name AutoGameModeEnabled -PropertyType DWord -Value 1 -Force; New-ItemProperty -Path $k -Name AllowAutoGameMode -PropertyType DWord -Value 1 -Force",
    restore: "$b=$env:TWEAK_BACKUP|ConvertFrom-Json; $k='HKCU:\\Software\\Microsoft\\GameBar'; if($b.keyExists){New-Item -Path $k -Force|Out-Null; foreach($n in @('AutoGameModeEnabled','AllowAutoGameMode')){$x=$b.values.$n;if($x.exists){New-ItemProperty -Path $k -Name $n -PropertyType DWord -Value ([int]$x.value) -Force}else{Remove-ItemProperty -Path $k -Name $n -ErrorAction SilentlyContinue}}}else{foreach($n in @('AutoGameModeEnabled','AllowAutoGameMode')){Remove-ItemProperty -Path $k -Name $n -ErrorAction SilentlyContinue}; if(Test-Path $k){$r=(Get-ItemProperty -Path $k).PSObject.Properties|Where-Object{$_.Name -notmatch '^PS'};if(-not $r){Remove-Item -Path $k -Force -ErrorAction SilentlyContinue}}}"
  },
  'win-capture': {
    name: 'Game DVR und Hintergrundaufnahme',
    snapshot: "$items=@(@{path='HKCU:\\System\\GameConfigStore';name='GameDVR_Enabled'},@{path='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR';name='AppCaptureEnabled'}); $out=@(); foreach($i in $items){$exists=Test-Path $i.path;$p=Get-ItemProperty -Path $i.path -ErrorAction SilentlyContinue;$has=$null -ne $p -and ($p.PSObject.Properties.Name -contains $i.name);$out+=@{path=$i.path;name=$i.name;keyExists=$exists;valueExists=$has;value=$(if($has){[int]$p.($i.name)}else{$null})}}; ConvertTo-Json -InputObject $out -Compress -Depth 4",
    apply: "New-Item -Path 'HKCU:\\System\\GameConfigStore' -Force|Out-Null; New-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name GameDVR_Enabled -PropertyType DWord -Value 0 -Force; New-Item -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Force|Out-Null; New-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name AppCaptureEnabled -PropertyType DWord -Value 0 -Force",
    restore: "$items=$env:TWEAK_BACKUP|ConvertFrom-Json; foreach($i in $items){if($i.keyExists){New-Item -Path $i.path -Force|Out-Null;if($i.valueExists){New-ItemProperty -Path $i.path -Name $i.name -PropertyType DWord -Value ([int]$i.value) -Force}else{Remove-ItemProperty -Path $i.path -Name $i.name -ErrorAction SilentlyContinue}}else{Remove-ItemProperty -Path $i.path -Name $i.name -ErrorAction SilentlyContinue; if(Test-Path $i.path){$r=(Get-ItemProperty -Path $i.path).PSObject.Properties|Where-Object{$_.Name -notmatch '^PS'};if(-not $r){Remove-Item -Path $i.path -Force -ErrorAction SilentlyContinue}}}}"
  },
  'win-power': {
    name: 'Windows-Energieplan (Höchstleistung)',
    snapshot: "$s=powercfg /getactivescheme | Out-String; if($s -match '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})'){$Matches[1]}else{throw 'Aktiver Energieplan konnte nicht ermittelt werden.'}",
    apply: "powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; if($LASTEXITCODE -ne 0){throw 'Höchstleistungs-Energieplan konnte nicht aktiviert werden.'}",
    restore: "powercfg /setactive $env:TWEAK_BACKUP; if($LASTEXITCODE -ne 0){throw 'Gesicherter Energieplan konnte nicht wiederhergestellt werden.'}"
  },
  'input-key-repeat': {
    name: 'Tastatur-Wiederholrate',
    snapshot: "$p=Get-ItemProperty 'HKCU:\\Control Panel\\Keyboard'; @{KeyboardDelay=[string]$p.KeyboardDelay;KeyboardSpeed=[string]$p.KeyboardSpeed}|ConvertTo-Json -Compress",
    apply: "$k='HKCU:\\Control Panel\\Keyboard'; Set-ItemProperty -Path $k -Name KeyboardDelay -Value '0'; Set-ItemProperty -Path $k -Name KeyboardSpeed -Value '31'",
    restore: "$b=$env:TWEAK_BACKUP|ConvertFrom-Json; $k='HKCU:\\Control Panel\\Keyboard'; Set-ItemProperty -Path $k -Name KeyboardDelay -Value ([string]$b.KeyboardDelay); Set-ItemProperty -Path $k -Name KeyboardSpeed -Value ([string]$b.KeyboardSpeed)"
  },
  'input-key-filter': {
    name: 'Einrast- und Filtertasten',
    snapshot: "$paths=@('HKCU:\\Control Panel\\Accessibility\\StickyKeys','HKCU:\\Control Panel\\Accessibility\\Keyboard Response'); $o=@(); foreach($p in $paths){$x=Get-ItemProperty -Path $p -ErrorAction SilentlyContinue; $o+=@{path=$p;exists=(Test-Path $p);flags=$(if($null -ne $x){[string]$x.Flags}else{$null})}}; ConvertTo-Json -InputObject $o -Compress -Depth 4",
    apply: "$a='HKCU:\\Control Panel\\Accessibility\\StickyKeys'; $b='HKCU:\\Control Panel\\Accessibility\\Keyboard Response'; New-Item -Path $a -Force|Out-Null; New-Item -Path $b -Force|Out-Null; Set-ItemProperty -Path $a -Name Flags -Value '506'; Set-ItemProperty -Path $b -Name Flags -Value '122'",
    restore: "$items=$env:TWEAK_BACKUP|ConvertFrom-Json; foreach($i in $items){if($i.exists){New-Item -Path $i.path -Force|Out-Null; if($null -ne $i.flags){Set-ItemProperty -Path $i.path -Name Flags -Value ([string]$i.flags)}else{Remove-ItemProperty -Path $i.path -Name Flags -ErrorAction SilentlyContinue}}else{Remove-ItemProperty -Path $i.path -Name Flags -ErrorAction SilentlyContinue}}"
  },
  'input-mouse-accel': {
    name: 'Mausbeschleunigung',
    snapshot: "$p=Get-ItemProperty 'HKCU:\\Control Panel\\Mouse'; @{MouseSpeed=[string]$p.MouseSpeed;MouseThreshold1=[string]$p.MouseThreshold1;MouseThreshold2=[string]$p.MouseThreshold2}|ConvertTo-Json -Compress",
    apply: "$k='HKCU:\\Control Panel\\Mouse'; Set-ItemProperty -Path $k -Name MouseSpeed -Value '0'; Set-ItemProperty -Path $k -Name MouseThreshold1 -Value '0'; Set-ItemProperty -Path $k -Name MouseThreshold2 -Value '0'",
    restore: "$b=$env:TWEAK_BACKUP|ConvertFrom-Json; $k='HKCU:\\Control Panel\\Mouse'; Set-ItemProperty -Path $k -Name MouseSpeed -Value ([string]$b.MouseSpeed); Set-ItemProperty -Path $k -Name MouseThreshold1 -Value ([string]$b.MouseThreshold1); Set-ItemProperty -Path $k -Name MouseThreshold2 -Value ([string]$b.MouseThreshold2)"
  },
  'cpu-amd-power': {
    name: 'AMD-System: Windows-Energieplan',
    snapshot: "$s=powercfg /getactivescheme | Out-String; if($s -match '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})'){$Matches[1]}else{throw 'Aktiver Energieplan konnte nicht ermittelt werden.'}",
    apply: "powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; if($LASTEXITCODE -ne 0){throw 'Höchstleistungs-Energieplan konnte nicht aktiviert werden.'}",
    restore: "powercfg /setactive $env:TWEAK_BACKUP; if($LASTEXITCODE -ne 0){throw 'Gesicherter Energieplan konnte nicht wiederhergestellt werden.'}"
  },
  'cpu-intel-power': {
    name: 'Intel-System: Windows-Energieplan',
    snapshot: "$s=powercfg /getactivescheme | Out-String; if($s -match '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})'){$Matches[1]}else{throw 'Aktiver Energieplan konnte nicht ermittelt werden.'}",
    apply: "powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; if($LASTEXITCODE -ne 0){throw 'Höchstleistungs-Energieplan konnte nicht aktiviert werden.'}",
    restore: "powercfg /setactive $env:TWEAK_BACKUP; if($LASTEXITCODE -ne 0){throw 'Gesicherter Energieplan konnte nicht wiederhergestellt werden.'}"
  },
  'fn-replays': {
    name: 'Fortnite-Wiederholungen',
    snapshot: "$p=Join-Path $env:LOCALAPPDATA 'FortniteGame\\Saved\\Config\\WindowsClient\\GameUserSettings.ini'; if(-not (Test-Path $p)){throw 'Fortnite-Konfigurationsdatei nicht gefunden. Starte Fortnite einmal und versuche es erneut.'}; $content=[IO.File]::ReadAllText($p); @{path=$p;contentBase64=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($content))}|ConvertTo-Json -Compress",
    apply: "if(Get-Process FortniteClient-Win64-Shipping -ErrorAction SilentlyContinue){throw 'Bitte Fortnite vor der Änderung vollständig schließen.'}; $p=Join-Path $env:LOCALAPPDATA 'FortniteGame\\Saved\\Config\\WindowsClient\\GameUserSettings.ini'; if(-not (Test-Path $p)){throw 'Fortnite-Konfigurationsdatei nicht gefunden.'}; $s=[IO.File]::ReadAllText($p); if($s -match '(?m)^bEnableReplayRecording='){ $s=[regex]::Replace($s,'(?m)^bEnableReplayRecording=.* = () => path.join(app.getPath('userData'), 'tweak-backups.json');
function loadBackups() {
  try { return JSON.parse(fs.readFileSync(backupFile(), 'utf8')); }
  catch { return {}; }
}
function saveBackups(backups) {
  fs.mkdirSync(path.dirname(backupFile()), { recursive: true });
  const temp = backupFile() + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(backups, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temp, backupFile());
}
async function runPowerShell(script, extraEnv = {}) {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `$ErrorActionPreference = 'Stop'; ${script}`],
    { windowsHide: true, timeout: 15000, maxBuffer: 256 * 1024, env: { ...process.env, ...extraEnv } }
  );
  return stdout.trim();
}
function validateTweakIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32 ||
      ids.some((id) => typeof id !== 'string' || id.length === 0 || id.length > 100)) {
    throw new Error('Bitte wähle zwischen 1 und 32 gültige Einstellungen aus.');
  }
  // The UI can send a mixed selection. Keep unsupported entries isolated so
  // they cannot prevent supported tweaks in the same selection from running.
  return [...new Set(ids)];
}

ipcMain.handle('windows:applyTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Änderungen sind nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    if (!tweak) {
      results.push({ id, name: id, status: 'unsupported', details: 'Dieser Eintrag ist derzeit nur eine Prüfung oder manuelle Einstellung und kann nicht automatisch geändert werden.' });
      continue;
    }
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    try {
      if (!backups[backupKey]) {
        const raw = await runPowerShell(tweak.snapshot);
        backups[backupKey] = { snapshot: ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? raw.trim() : JSON.parse(raw), savedAt: new Date().toISOString(), sourceId: id, applied: false };
        saveBackups(backups);
      }
      await runPowerShell(tweak.apply);
      backups[backupKey] = { ...backups[backupKey], sourceId: id, applied: true };
      saveBackups(backups);
      results.push({ id, name: tweak.name, status: 'applied', details: 'Änderung wurde angewendet. Die ursprüngliche Einstellung ist lokal gesichert.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Änderung fehlgeschlagen.' });
    }
  }
  return { results };
});

ipcMain.handle('windows:restoreTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Wiederherstellen ist nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    if (!tweak) {
      results.push({ id, name: id, status: 'unsupported', details: 'Dieser Eintrag kann nicht automatisch zurückgesetzt werden, weil er nicht als reversibler Windows-Tweak freigegeben ist.' });
      continue;
    }
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    if (!backups[backupKey]) {
      results.push({ id, name: tweak.name, status: 'no-backup', details: 'Für diesen Tweak wurde in dieser App noch keine Sicherung erstellt.' });
      continue;
    }
    try {
      const snapshot = backups[backupKey].snapshot;
      const backupValue = ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? String(snapshot) : JSON.stringify(snapshot);
      await runPowerShell(tweak.restore, { TWEAK_BACKUP: backupValue });
      delete backups[backupKey];
      saveBackups(backups);
      results.push({ id, name: tweak.name, status: 'restored', details: 'Ursprüngliche Einstellung wurde wiederhergestellt.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Wiederherstellen fehlgeschlagen.' });
    }
  }
  return { results };
});

function assertTrustedSender(event) {
  const senderUrl = event.senderFrame?.url;
  if (!senderUrl || new URL(senderUrl).origin !== new URL(SITE_URL).origin) {
    throw new Error('Nicht erlaubter Aufrufer.');
  }
}

async function runReadOnlyPowerShell(script) {
  if (process.platform !== 'win32') {
    throw new Error('Diese Prüfung ist nur unter Windows verfügbar.');
  }

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, timeout: 12000, maxBuffer: 256 * 1024 }
  );
  return stdout.trim() || 'Keine passenden Informationen gefunden.';
}

ipcMain.handle('windows:getStatus', (event) => {
  assertTrustedSender(event);
  return {
    connected: process.platform === 'win32',
    platform: process.platform,
    version: process.getSystemVersion(),
    integrationVersion: '1.3.1'
  };
});

ipcMain.handle('windows:getTweakStates', (event) => {
  assertTrustedSender(event);
  const backups = loadBackups();
  const activeIds = Object.entries(backups)
    .filter(([, record]) => record && record.applied !== false)
    .map(([key, record]) => record.sourceId || key);
  return { activeIds };
});

ipcMain.handle('windows:inspectTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') {
    throw new Error('Die Windows-Anbindung ist nur unter Windows verfügbar.');
  }
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32) {
    throw new Error('Bitte wähle zwischen 1 und 32 Einstellungen aus.');
  }
  if (ids.some((id) => typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(TWEAK_CHECKS, id))) {
    throw new Error('Die Auswahl enthält eine unbekannte Einstellung.');
  }

  const uniqueIds = [...new Set(ids)];
  const results = [];
  for (const id of uniqueIds) {
    const check = TWEAK_CHECKS[id];
    if (check.manual) {
      results.push({ id, name: check.name, status: 'manual', details: check.manual });
      continue;
    }
    try {
      const details = await runReadOnlyPowerShell(check.script);
      results.push({ id, name: check.name, status: 'checked', details });
    } catch (error) {
      results.push({
        id,
        name: check.name,
        status: 'unavailable',
        details: error?.message || 'Die Einstellung konnte nicht ausgelesen werden.'
      });
    }
  }
  return { inspectedAt: new Date().toISOString(), results };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    title: 'Fortnite Ultimate Tweaks',
    autoHideMenuBar: true,
    backgroundColor: '#0b0d12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== new URL(SITE_URL).origin) event.preventDefault();
  });
  win.loadURL(SITE_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
,'bEnableReplayRecording=False') } elseif($s -match '(?m)^\\[/Script/FortniteGame.FortGameUserSettings\\]\\s* = () => path.join(app.getPath('userData'), 'tweak-backups.json');
function loadBackups() {
  try { return JSON.parse(fs.readFileSync(backupFile(), 'utf8')); }
  catch { return {}; }
}
function saveBackups(backups) {
  fs.mkdirSync(path.dirname(backupFile()), { recursive: true });
  const temp = backupFile() + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(backups, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temp, backupFile());
}
async function runPowerShell(script, extraEnv = {}) {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `$ErrorActionPreference = 'Stop'; ${script}`],
    { windowsHide: true, timeout: 15000, maxBuffer: 256 * 1024, env: { ...process.env, ...extraEnv } }
  );
  return stdout.trim();
}
function validateTweakIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32 ||
      ids.some((id) => typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(REVERSIBLE_TWEAKS, id))) {
    throw new Error('Diese Auswahl enthält Tweaks, die noch nicht sicher angewendet werden können. Wähle nur unterstützte Windows-Tweaks.');
  }
  return [...new Set(ids)];
}

ipcMain.handle('windows:applyTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Änderungen sind nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    try {
      if (!backups[backupKey]) {
        const raw = await runPowerShell(tweak.snapshot);
        backups[backupKey] = { snapshot: ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? raw.trim() : JSON.parse(raw), savedAt: new Date().toISOString() };
        saveBackups(backups);
      }
      await runPowerShell(tweak.apply);
      results.push({ id, name: tweak.name, status: 'applied', details: 'Änderung wurde angewendet. Die ursprüngliche Einstellung ist lokal gesichert.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Änderung fehlgeschlagen.' });
    }
  }
  return { results };
});

ipcMain.handle('windows:restoreTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Wiederherstellen ist nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    if (!backups[backupKey]) {
      results.push({ id, name: tweak.name, status: 'no-backup', details: 'Für diesen Tweak wurde in dieser App noch keine Sicherung erstellt.' });
      continue;
    }
    try {
      const snapshot = backups[backupKey].snapshot;
      const backupValue = ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? String(snapshot) : JSON.stringify(snapshot);
      await runPowerShell(tweak.restore, { TWEAK_BACKUP: backupValue });
      delete backups[backupKey];
      saveBackups(backups);
      results.push({ id, name: tweak.name, status: 'restored', details: 'Ursprüngliche Einstellung wurde wiederhergestellt.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Wiederherstellen fehlgeschlagen.' });
    }
  }
  return { results };
});

function assertTrustedSender(event) {
  const senderUrl = event.senderFrame?.url;
  if (!senderUrl || new URL(senderUrl).origin !== new URL(SITE_URL).origin) {
    throw new Error('Nicht erlaubter Aufrufer.');
  }
}

async function runReadOnlyPowerShell(script) {
  if (process.platform !== 'win32') {
    throw new Error('Diese Prüfung ist nur unter Windows verfügbar.');
  }

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, timeout: 12000, maxBuffer: 256 * 1024 }
  );
  return stdout.trim() || 'Keine passenden Informationen gefunden.';
}

ipcMain.handle('windows:getStatus', (event) => {
  assertTrustedSender(event);
  return {
    connected: process.platform === 'win32',
    platform: process.platform,
    version: process.getSystemVersion(),
    integrationVersion: '1.3.0'
  };
});

ipcMain.handle('windows:inspectTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') {
    throw new Error('Die Windows-Anbindung ist nur unter Windows verfügbar.');
  }
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32) {
    throw new Error('Bitte wähle zwischen 1 und 32 Einstellungen aus.');
  }
  if (ids.some((id) => typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(TWEAK_CHECKS, id))) {
    throw new Error('Die Auswahl enthält eine unbekannte Einstellung.');
  }

  const uniqueIds = [...new Set(ids)];
  const results = [];
  for (const id of uniqueIds) {
    const check = TWEAK_CHECKS[id];
    if (check.manual) {
      results.push({ id, name: check.name, status: 'manual', details: check.manual });
      continue;
    }
    try {
      const details = await runReadOnlyPowerShell(check.script);
      results.push({ id, name: check.name, status: 'checked', details });
    } catch (error) {
      results.push({
        id,
        name: check.name,
        status: 'unavailable',
        details: error?.message || 'Die Einstellung konnte nicht ausgelesen werden.'
      });
    }
  }
  return { inspectedAt: new Date().toISOString(), results };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    title: 'Fortnite Ultimate Tweaks',
    autoHideMenuBar: true,
    backgroundColor: '#0b0d12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== new URL(SITE_URL).origin) event.preventDefault();
  });
  win.loadURL(SITE_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
){ $s=[regex]::Replace($s,'(?m)(^\\[/Script/FortniteGame.FortGameUserSettings\\]\\s*$)','$1'+[Environment]::NewLine+'bEnableReplayRecording=False',1) } else { $s += [Environment]::NewLine+'[/Script/FortniteGame.FortGameUserSettings]'+[Environment]::NewLine+'bEnableReplayRecording=False'+[Environment]::NewLine }; [IO.File]::WriteAllText($p,$s,[Text.UTF8Encoding]::new($false))",
    restore: "$b=$env:TWEAK_BACKUP|ConvertFrom-Json; [IO.File]::WriteAllBytes($b.path,[Convert]::FromBase64String($b.contentBase64))"
  }
};

const backupFile = () => path.join(app.getPath('userData'), 'tweak-backups.json');
function loadBackups() {
  try { return JSON.parse(fs.readFileSync(backupFile(), 'utf8')); }
  catch { return {}; }
}
function saveBackups(backups) {
  fs.mkdirSync(path.dirname(backupFile()), { recursive: true });
  const temp = backupFile() + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(backups, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temp, backupFile());
}
async function runPowerShell(script, extraEnv = {}) {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `$ErrorActionPreference = 'Stop'; ${script}`],
    { windowsHide: true, timeout: 15000, maxBuffer: 256 * 1024, env: { ...process.env, ...extraEnv } }
  );
  return stdout.trim();
}
function validateTweakIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32 ||
      ids.some((id) => typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(REVERSIBLE_TWEAKS, id))) {
    throw new Error('Diese Auswahl enthält Tweaks, die noch nicht sicher angewendet werden können. Wähle nur unterstützte Windows-Tweaks.');
  }
  return [...new Set(ids)];
}

ipcMain.handle('windows:applyTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Änderungen sind nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    try {
      if (!backups[backupKey]) {
        const raw = await runPowerShell(tweak.snapshot);
        backups[backupKey] = { snapshot: ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? raw.trim() : JSON.parse(raw), savedAt: new Date().toISOString() };
        saveBackups(backups);
      }
      await runPowerShell(tweak.apply);
      results.push({ id, name: tweak.name, status: 'applied', details: 'Änderung wurde angewendet. Die ursprüngliche Einstellung ist lokal gesichert.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Änderung fehlgeschlagen.' });
    }
  }
  return { results };
});

ipcMain.handle('windows:restoreTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Wiederherstellen ist nur unter Windows verfügbar.');
  const selected = validateTweakIds(ids);
  const backups = loadBackups();
  const results = [];
  for (const id of selected) {
    const tweak = REVERSIBLE_TWEAKS[id];
    const backupKey = ['cpu-amd-power', 'cpu-intel-power'].includes(id) ? 'win-power' : id;
    if (!backups[backupKey]) {
      results.push({ id, name: tweak.name, status: 'no-backup', details: 'Für diesen Tweak wurde in dieser App noch keine Sicherung erstellt.' });
      continue;
    }
    try {
      const snapshot = backups[backupKey].snapshot;
      const backupValue = ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? String(snapshot) : JSON.stringify(snapshot);
      await runPowerShell(tweak.restore, { TWEAK_BACKUP: backupValue });
      delete backups[backupKey];
      saveBackups(backups);
      results.push({ id, name: tweak.name, status: 'restored', details: 'Ursprüngliche Einstellung wurde wiederhergestellt.' });
    } catch (error) {
      results.push({ id, name: tweak.name, status: 'error', details: error?.message || 'Wiederherstellen fehlgeschlagen.' });
    }
  }
  return { results };
});

function assertTrustedSender(event) {
  const senderUrl = event.senderFrame?.url;
  if (!senderUrl || new URL(senderUrl).origin !== new URL(SITE_URL).origin) {
    throw new Error('Nicht erlaubter Aufrufer.');
  }
}

async function runReadOnlyPowerShell(script) {
  if (process.platform !== 'win32') {
    throw new Error('Diese Prüfung ist nur unter Windows verfügbar.');
  }

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, timeout: 12000, maxBuffer: 256 * 1024 }
  );
  return stdout.trim() || 'Keine passenden Informationen gefunden.';
}

ipcMain.handle('windows:getStatus', (event) => {
  assertTrustedSender(event);
  return {
    connected: process.platform === 'win32',
    platform: process.platform,
    version: process.getSystemVersion(),
    integrationVersion: '1.3.0'
  };
});

ipcMain.handle('windows:inspectTweaks', async (event, ids) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') {
    throw new Error('Die Windows-Anbindung ist nur unter Windows verfügbar.');
  }
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32) {
    throw new Error('Bitte wähle zwischen 1 und 32 Einstellungen aus.');
  }
  if (ids.some((id) => typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(TWEAK_CHECKS, id))) {
    throw new Error('Die Auswahl enthält eine unbekannte Einstellung.');
  }

  const uniqueIds = [...new Set(ids)];
  const results = [];
  for (const id of uniqueIds) {
    const check = TWEAK_CHECKS[id];
    if (check.manual) {
      results.push({ id, name: check.name, status: 'manual', details: check.manual });
      continue;
    }
    try {
      const details = await runReadOnlyPowerShell(check.script);
      results.push({ id, name: check.name, status: 'checked', details });
    } catch (error) {
      results.push({
        id,
        name: check.name,
        status: 'unavailable',
        details: error?.message || 'Die Einstellung konnte nicht ausgelesen werden.'
      });
    }
  }
  return { inspectedAt: new Date().toISOString(), results };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    title: 'Fortnite Ultimate Tweaks',
    autoHideMenuBar: true,
    backgroundColor: '#0b0d12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== new URL(SITE_URL).origin) event.preventDefault();
  });
  win.loadURL(SITE_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
