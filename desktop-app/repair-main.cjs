const fs = require('fs');
const path = require('path');
const mainPath = path.join(__dirname, 'main.cjs');
const lines = fs.readFileSync(mainPath, 'utf8').split(/\r?\n/);
const brokenApply = lines.findIndex((line) => line.startsWith('    apply: "if(Get-Process FortniteClient-Win64-Shipping'));
const backupStarts = [];
for (let i = 0; i < lines.length; i++) if (lines[i].startsWith('const backupFile = () =>')) backupStarts.push(i);
if (brokenApply < 0 || backupStarts.length < 1) throw new Error('Beschädigte main.cjs-Struktur nicht erkannt; Build sicher abgebrochen.');
const head = lines.slice(0, brokenApply).join('\n');
const tail = lines.slice(backupStarts[backupStarts.length - 1]).join('\n');
const replay = Buffer.from('ICAgIGFwcGx5OiAiaWYoR2V0LVByb2Nlc3MgRm9ydG5pdGVDbGllbnQtV2luNjQtU2hpcHBpbmcgLUVycm9yQWN0aW9uIFNpbGVudGx5Q29udGludWUpe3Rocm93ICdCaXR0ZSBGb3J0bml0ZSB2b3IgZGVyIMOEbmRlcnVuZyB2b2xsc3TDpG5kaWcgc2NobGllw59lbi4nfTsgJHA9Sm9pbi1QYXRoICRlbnY6TE9DQUxBUFBEQVRBICdGb3J0bml0ZUdhbWVcXFNhdmVkXFxDb25maWdcXFdpbmRvd3NDbGllbnRcXEdhbWVVc2VyU2V0dGluZ3MuaW5pJzsgaWYoLW5vdCAoVGVzdC1QYXRoICRwKSl7dGhyb3cgJ0ZvcnRuaXRlLUtvbmZpZ3VyYXRpb25zZGF0ZWkgbmljaHQgZ2VmdW5kZW4uJ307ICRzPVtJTy5GaWxlXTo6UmVhZEFsbFRleHQoJHApOyBpZigkcyAtbWF0Y2ggJyg/bSleYkVuYWJsZVJlcGxheVJlY29yZGluZz0nKXsgJHM9W3JlZ2V4XTo6UmVwbGFjZSgkcywnKD9tKV5iRW5hYmxlUmVwbGF5UmVjb3JkaW5nPS4qJCcsJ2JFbmFibGVSZXBsYXlSZWNvcmRpbmc9RmFsc2UnKSB9IGVsc2VpZigkcyAtbWF0Y2ggJyg/bSleXFxbL1NjcmlwdC9Gb3J0bml0ZUdhbWUuRm9ydEdhbWVVc2VyU2V0dGluZ3NcXF1cXHMqJCcpeyAkcz1bcmVnZXhdOjpSZXBsYWNlKCRzLCcoP20pKF5cXFsvU2NyaXB0L0ZvcnRuaXRlR2FtZS5Gb3J0R2FtZVVzZXJTZXR0aW5nc1xcXVxccyokKScsJyQxJytbRW52aXJvbm1lbnRdOjpOZXdMaW5lKydiRW5hYmxlUmVwbGF5UmVjb3JkaW5nPUZhbHNlJywxKSB9IGVsc2UgeyAkcyArPSBbRW52aXJvbm1lbnRdOjpOZXdMaW5lKydbL1NjcmlwdC9Gb3J0bml0ZUdhbWUuRm9ydEdhbWVVc2VyU2V0dGluZ3NdJytbRW52aXJvbm1lbnRdOjpOZXdMaW5lKydiRW5hYmxlUmVwbGF5UmVjb3JkaW5nPUZhbHNlJytbRW52aXJvbm1lbnRdOjpOZXdMaW5lIH07IFtJTy5GaWxlXTo6V3JpdGVBbGxUZXh0KCRwLCRzLFtUZXh0LlVURjhFbmNvZGluZ106Om5ldygkZmFsc2UpKSIsCiAgICByZXN0b3JlOiAiJGI9JGVudjpUV0VBS19CQUNLVVB8Q29udmVydEZyb20tSnNvbjsgW0lPLkZpbGVdOjpXcml0ZUFsbEJ5dGVzKCRiLnBhdGgsW0NvbnZlcnRdOjpGcm9tQmFzZTY0U3RyaW5nKCRiLmNvbnRlbnRCYXNlNjQpKSIKICB9Cn07', 'base64').toString('utf8');
let fixed = head + '\n' + replay + '\n\n' + tail + '\n';

fixed = fixed.replace("  'win-game-mode': {", String.raw`  'input-mouse-accel': {
    name: 'Mausbeschleunigung',
    script: "$p=Get-ItemProperty 'HKCU:\\Control Panel\\Mouse'; \"MouseSpeed: $($p.MouseSpeed); Threshold1: $($p.MouseThreshold1); Threshold2: $($p.MouseThreshold2)\""
  },
  'ram-info': {
    name: 'Arbeitsspeicher',
    script: "$m=Get-CimInstance Win32_OperatingSystem; \"Installiert: $([math]::Round($m.TotalVisibleMemorySize/1MB,1)) GB; verfügbar: $([math]::Round($m.FreePhysicalMemory/1MB,1)) GB\""
  },
  'storage-info': {
    name: 'Laufwerke',
    script: "Get-Volume | Where-Object DriveLetter | ForEach-Object { \"$($_.DriveLetter): $([math]::Round($_.SizeRemaining/1GB,1)) GB frei von $([math]::Round($_.Size/1GB,1)) GB\" }"
  },
  'services-info': {
    name: 'Windows-Dienste',
    script: "Get-Service BITS,DoSvc,SysMain,WSearch -ErrorAction SilentlyContinue | ForEach-Object { \"$($_.DisplayName): $($_.Status)\" }"
  },
  'win-game-mode': {`);
const reversibleIndex = fixed.indexOf('const REVERSIBLE_TWEAKS = {');
const beforeReversible = fixed.slice(0, reversibleIndex);
let reversible = fixed.slice(reversibleIndex);
reversible = reversible.replace("  'cpu-amd-power': {", String.raw`  'net-energy': {
    name: 'Netzwerkadapter-Energiesparen deaktivieren',
    snapshot: "$items=Get-NetAdapterPowerManagement -Name '*' -ErrorAction Stop | Select-Object Name,AllowComputerToTurnOff; ConvertTo-Json -InputObject @($items) -Compress -Depth 4",
    apply: "$items=Get-NetAdapterPowerManagement -Name '*' -ErrorAction Stop; foreach($i in $items){if($i.AllowComputerToTurnOff -in @('Enabled','Disabled')){Set-NetAdapterPowerManagement -Name $i.Name -AllowComputerToTurnOff Disabled -ErrorAction Stop}}",
    restore: "$items=$env:TWEAK_BACKUP|ConvertFrom-Json; foreach($i in @($items)){if($i.AllowComputerToTurnOff -in @('Enabled','Disabled')){Set-NetAdapterPowerManagement -Name $i.Name -AllowComputerToTurnOff $i.AllowComputerToTurnOff -ErrorAction Stop}}"
  },
  'input-mouse-accel': {
    name: 'Mausbeschleunigung deaktivieren',
    snapshot: "$p=Get-ItemProperty 'HKCU:\\Control Panel\\Mouse'; @{MouseSpeed=[string]$p.MouseSpeed;MouseThreshold1=[string]$p.MouseThreshold1;MouseThreshold2=[string]$p.MouseThreshold2}|ConvertTo-Json -Compress",
    apply: "$k='HKCU:\\Control Panel\\Mouse'; Set-ItemProperty -Path $k -Name MouseSpeed -Value '0'; Set-ItemProperty -Path $k -Name MouseThreshold1 -Value '0'; Set-ItemProperty -Path $k -Name MouseThreshold2 -Value '0'",
    restore: "$b=$env:TWEAK_BACKUP|ConvertFrom-Json; $k='HKCU:\\Control Panel\\Mouse'; Set-ItemProperty -Path $k -Name MouseSpeed -Value ([string]$b.MouseSpeed); Set-ItemProperty -Path $k -Name MouseThreshold1 -Value ([string]$b.MouseThreshold1); Set-ItemProperty -Path $k -Name MouseThreshold2 -Value ([string]$b.MouseThreshold2)"
  },
  'cpu-amd-power': {`);
fixed = beforeReversible + reversible;
fixed = fixed.replace("backups[backupKey] = { snapshot: ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? raw.trim() : JSON.parse(raw), savedAt: new Date().toISOString() };", "backups[backupKey] = { snapshot: ['win-power', 'cpu-amd-power', 'cpu-intel-power'].includes(id) ? raw.trim() : JSON.parse(raw), savedAt: new Date().toISOString(), applied: false };");
fixed = fixed.replace("      await runPowerShell(tweak.apply);\n      results.push({ id, name: tweak.name, status: 'applied', details:", "      await runPowerShell(tweak.apply);\n      backups[backupKey].applied = true;\n      saveBackups(backups);\n      results.push({ id, name: tweak.name, status: 'applied', details:");
fixed = fixed.replace("ipcMain.handle('windows:getStatus', (event) => {", `ipcMain.handle('windows:getTweakStates', (event) => {
  assertTrustedSender(event);
  if (process.platform !== 'win32') throw new Error('Diese Statusprüfung ist nur unter Windows verfügbar.');
  const backups = loadBackups();
  const activeIds = Object.entries(backups)
    .filter(([, entry]) => entry && entry.applied !== false)
    .flatMap(([key]) => key === 'win-power' ? ['win-power', 'cpu-amd-power', 'cpu-intel-power'] : [key]);
  return { activeIds };
});

ipcMain.handle('windows:getStatus', (event) => {`);
fixed = fixed.replace(/integrationVersion: '1\.3\.[01]'/g, "integrationVersion: '1.4.0'");
if (!fixed.includes("'input-mouse-accel'") || !fixed.includes("'ram-info'") || !fixed.includes("windows:getTweakStates")) throw new Error('Reparatur-Patch fehlgeschlagen.');
fs.writeFileSync(mainPath, fixed, 'utf8');

const preloadPath = path.join(__dirname, 'preload.cjs');
let preload = fs.readFileSync(preloadPath, 'utf8');
if (!preload.includes('getTweakStates')) preload = preload.replace("  getStatus: () => ipcRenderer.invoke('windows:getStatus'),", "  getStatus: () => ipcRenderer.invoke('windows:getStatus'),\n  getTweakStates: () => ipcRenderer.invoke('windows:getTweakStates'),");
fs.writeFileSync(preloadPath, preload, 'utf8');

const packagePath = path.join(__dirname, 'package.json');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
pkg.version = '1.4.0';
pkg.scripts.predist = 'node repair-main.cjs';
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log('Desktop bridge repaired and expanded; version 1.4.0.');
