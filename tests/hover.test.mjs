import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { recognize } from '../apps/desktop/src/main/hover.ts'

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
