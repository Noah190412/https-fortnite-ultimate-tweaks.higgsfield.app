const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const SITE_URL = 'https://fortnite-ultimate-tweaks.higgsfield.app';

const TWEAK_CHECKS = {
  'net-energy': {
    name: 'Energiesparen des Netzwerkadapters',
    script: "$items = Get-NetAdapterPowerManagement -Name '*' -ErrorAction Stop; $items | ForEach-Object { \"$($_.Name): Energiesparmodus $($_.AllowComputerToTurnOff)\" }"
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
    integrationVersion: '1.1.0'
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
