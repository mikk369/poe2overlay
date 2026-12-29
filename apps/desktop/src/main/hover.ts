import { execFile } from 'node:child_process'
import { join } from 'node:path'
import type { Result } from '../../../../packages/market-providers/catalog.ts'

// Fixed Windows PowerShell code only. No path, script or switch comes from IPC.
// Read one rectangle of the visible desktop, clipped to the foreground game.
const capture = String.raw`
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Foreground {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out Rect bounds);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h,StringBuilder text,int count);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out Point point);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  public struct Rect { public int Left,Top,Right,Bottom; }
  public struct Point { public int X,Y; }
}
'@
[void][Foreground]::SetThreadDpiAwarenessContext([IntPtr](-4))
$h = [Foreground]::GetForegroundWindow()
$title = New-Object Text.StringBuilder 256
$r = New-Object Foreground+Rect
$p = New-Object Foreground+Point
if (![Foreground]::GetWindowText($h,$title,256) -or $title.ToString() -ne 'Path of Exile 2' -or
    ![Foreground]::GetWindowRect($h,[ref]$r) -or ![Foreground]::GetCursorPos([ref]$p) -or
    $p.X -lt $r.Left -or $p.X -ge $r.Right -or $p.Y -lt $r.Top -or $p.Y -ge $r.Bottom) { exit 3 }
$w = [Math]::Min(1440,$r.Right-$r.Left)
$height = [Math]::Min(1440,$r.Bottom-$r.Top)
$x = [Math]::Max($r.Left,[Math]::Min($p.X-[int]($w/2),$r.Right-$w))
$y = [Math]::Max($r.Top,[Math]::Min($p.Y-[int]($height/2),$r.Bottom-$height))
$bitmap = [Drawing.Bitmap]::new($w,$height)
$g = [Drawing.Graphics]::FromImage($bitmap)
if ([Foreground]::GetForegroundWindow() -ne $h) { exit 3 }
$g.CopyFromScreen($x,$y,0,0,$bitmap.Size)
$g.Dispose()
if ([Foreground]::GetForegroundWindow() -ne $h) { exit 3 }
`

// Windows OCR runs locally. The bitmap never leaves the short-lived helper.
export const recognize = String.raw`
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$lang = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Where-Object LanguageTag -Like 'en*' | Select-Object -First 1
if (!$lang) { exit 4 }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1
} | Select-Object -First 1
function Read-WindowsOperation($op,[type]$t) {
  $task = $asTask.MakeGenericMethod($t).Invoke($null,@($op))
  $task.GetAwaiter().GetResult()
}
$stream = [IO.MemoryStream]::new()
$bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$bitmap.Dispose()
$stream.Position = 0
$random = [IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($stream)
$decoder = Read-WindowsOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($random)) ([Windows.Graphics.Imaging.BitmapDecoder])
$software = Read-WindowsOperation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$result = Read-WindowsOperation ($engine.RecognizeAsync($software)) ([Windows.Media.Ocr.OcrResult])
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::WriteLine(($result.Lines.Text -join [Environment]::NewLine))
`

export function hoverOnce():Promise<Result<string>> {
  const script = "$ErrorActionPreference='Stop'\nAdd-Type -AssemblyName System.Drawing\n" + capture + recognize
  const path = join(process.env.SystemRoot ?? 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
  return new Promise(resolve => {
    execFile(path,['-NoProfile','-NonInteractive','-Command',script],
      {windowsHide:true,timeout:8500,maxBuffer:65536,encoding:'utf8'},(error,stdout) => {
        if (error?.code === 3) return resolve({error:'Hover an item in the active Path of Exile 2 window.'})
        if (error?.code === 4) return resolve({error:'Install Windows English OCR or use Inspect clipboard.'})
        if (error || !stdout.trim() || stdout.length > 32768)
          return resolve({error:'Could not read the tooltip. Use Ctrl+C and Inspect clipboard.'})
        resolve({data:stdout.trim()})
      })
  })
}
