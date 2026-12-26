/* Text recognition (OCR) with the OCR engine built into Windows 10 and 11.
   The engine is reached through Windows.Media.Ocr with a short PowerShell script,
   so OpenCap needs no extra download or native dependency. */

const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PS_SCRIPT = [
  'param([string]$ImagePath, [string]$OutPath, [string]$Lang)',
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Runtime.WindowsRuntime',
  '$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]',
  '$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType=WindowsRuntime]',
  '$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType=WindowsRuntime]',
  '$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]',
  '$null = [Windows.Globalization.Language, Windows.Foundation, ContentType=WindowsRuntime]',
  "$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]",
  'function Await($op, $type) {',
  '  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))',
  '  $task.Wait(-1) | Out-Null',
  '  $task.Result',
  '}',
  '$engine = $null',
  'if ($Lang) {',
  '  try {',
  '    $language = [Windows.Globalization.Language]::new($Lang)',
  '    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($language)',
  '  } catch { $engine = $null }',
  '}',
  'if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }',
  'if (-not $engine) {',
  '  foreach ($l in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) {',
  '    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($l)',
  '    if ($engine) { break }',
  '  }',
  '}',
  "if (-not $engine) { [Console]::Error.WriteLine('NO_OCR_ENGINE'); exit 2 }",
  '$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])',
  '$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])',
  '$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])',
  '$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])',
  '$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])',
  '$lines = @()',
  'foreach ($line in $result.Lines) { $lines += $line.Text }',
  "$text = ($lines -join \"`n\")",
  '$blank = New-Object System.Text.UTF8Encoding($false)',
  '[System.IO.File]::WriteAllText($OutPath, $text, $blank)'
].join('\r\n');

// Map an OpenCap interface language to a Windows OCR language tag.
const OCR_LANG = {
  en: 'en-US', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT',
  pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL', ru: 'ru-RU', zh: 'zh-Hans', ja: 'ja-JP'
};

function recognizeDataURL(dataURL, lang) {
  return new Promise((resolve) => {
    const m = /^data:image\/png;base64,(.+)$/.exec(String(dataURL || ''));
    if (!m) {
      resolve({ ok: false, error: 'INVALID_IMAGE' });
      return;
    }
    if (process.platform !== 'win32') {
      resolve({ ok: false, error: 'UNSUPPORTED' });
      return;
    }
    let dir;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opencap-ocr-'));
      const imgPath = path.join(dir, 'in.png');
      const psPath = path.join(dir, 'ocr.ps1');
      const outPath = path.join(dir, 'out.txt');
      fs.writeFileSync(imgPath, Buffer.from(m[1], 'base64'));
      fs.writeFileSync(psPath, PS_SCRIPT);
      const cleanup = () => {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
      };
      const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psPath, imgPath, outPath];
      args.push(OCR_LANG[lang] || '');
      execFile('powershell.exe', args, { windowsHide: true, timeout: 45000 }, (err, _stdout, stderr) => {
        try {
          if (err) {
            const msg = String((stderr || err.message || '')).trim();
            resolve({ ok: false, error: msg.includes('NO_OCR_ENGINE') ? 'NO_OCR_ENGINE' : 'OCR_FAILED', detail: msg.slice(0, 300) });
            return;
          }
          const text = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : '';
          resolve({ ok: true, text });
        } finally {
          cleanup();
        }
      });
    } catch (err) {
      if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* ignore */ } }
      resolve({ ok: false, error: 'OCR_FAILED', detail: String(err && err.message ? err.message : err) });
    }
  });
}

module.exports = { recognizeDataURL };
