import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { capture, hoverError, recognize } from '../apps/desktop/src/main/hover.ts'

test('focus, pointer and OCR failures have distinct safe guidance',()=>{
  assert.match(hoverError(3),/Another window/)
  assert.match(hoverError(4),/English OCR/)
  assert.match(hoverError(9),/Pointer outside/)
  assert.match(hoverError(10),/Focus changed/)
  assert.doesNotMatch(hoverError('private title'),/private title/)
})

test('Windows hover guard checks the active game and pointer and discards focus changes', {skip:process.platform !== 'win32'},()=>{
  // Substitute a synthetic window and a counter. Never touch the real screen.
  const guard = capture.replace('$g.CopyFromScreen($x,$y,0,0,$bitmap.Size)', '$copies++')
    .replace(/exit (\d+)/g,'throw "$1"')
  assert.doesNotMatch(guard,/CopyFromScreen/)
  const script = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Text;
public static class Foreground {
  public static int scenario, checks;
  public static IntPtr GetForegroundWindow() {
    checks++;
    if (scenario == 5) return IntPtr.Zero;
    return new IntPtr((scenario == 10 && checks == 2) || (scenario == 11 && checks == 3) ? 2 : 1);
  }
  public static int GetWindowText(IntPtr h, StringBuilder title, int count) {
    if (scenario == 6) return 0;
    title.Append(scenario == 3 ? "Path of Exile 2 - Browser" : "Path of Exile 2");
    return title.Length;
  }
  public static bool GetWindowRect(IntPtr h, out Rect bounds) {
    bounds = new Rect {Left=-2560, Top=0, Right=0, Bottom=1440};
    return scenario != 7;
  }
  public static bool GetCursorPos(out Point point) {
    point = new Point {X=scenario == 9 ? 0 : -20, Y=700};
    return scenario != 8;
  }
  public struct Rect { public int Left,Top,Right,Bottom; }
  public struct Point { public int X,Y; }
}
'@
foreach ($scenario in 0,3,5,6,7,8,9,10,11) {
  [Foreground]::scenario=$scenario
  [Foreground]::checks=0
  $copies=0
  $status=0
  try {
    ${guard}
  } catch { $status=[int]$_.Exception.Message }
  Write-Output "$scenario $status $copies"
  if ($scenario -eq 0) { Write-Output "$x $y $w $height" }
  if ($bitmap) { $bitmap.Dispose() }
}
`
  const result = execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,timeout:8500,encoding:'utf8'})
  assert.deepEqual(result.trim().split(/\r?\n/),[
    '0 0 1','-1440 0 1440 1440','3 3 0','5 5 0','6 6 0','7 7 0','8 8 0','9 9 0','10 10 0','11 10 1'
  ])
})

test('Windows OCR reads an in-memory synthetic tooltip without accessing the screen', {skip:process.platform !== 'win32'}, t => {
  const script = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$bitmap = [Drawing.Bitmap]::new(520,160)
$g = [Drawing.Graphics]::FromImage($bitmap)
$g.Clear([Drawing.Color]::Black)
$font = [Drawing.Font]::new('Arial',22)
$g.DrawString('Withered Wand',$font,[Drawing.Brushes]::Gold,60,10)
$g.DrawString('Item Level: 78',$font,[Drawing.Brushes]::White,60,80)
$g.Dispose()
`
  try {
    const text = execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script + recognize],
      {windowsHide:true,timeout:8500,encoding:'utf8'})
    assert.match(text,/Withered Wand/i)
    assert.match(text,/Item Level: 78/i)
  } catch (error) {
    if (error.status === 4) return t.skip('English OCR unavailable')
    throw error
  }
})
