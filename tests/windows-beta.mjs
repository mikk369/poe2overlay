import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { install, manifest } from '../windows-beta.mjs'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'

const source = resolve('.cache/beta/killroy-win32-x64')
const expected = JSON.parse(readFileSync(manifest,'utf8'))
const temp = mkdtempSync(join(tmpdir(),'killroy beta-'))
const args = [source,expected,join(temp,'Programs'),join(temp,'Menu')]
try {
  const {exe,shortcut} = install(...args)
  assert.ok(existsSync(shortcut))
  assert.throws(() => install(...args),/already exists/)
  console.log('Temporary installation, shortcut and overwrite protection passed')
  const profile = join(temp,'profile')
  const env = {...process.env}
  delete env.KILLROY_ECONOMY_URL
  delete env.KILLROY_CONTACT
  const child = spawn(exe,['--user-data-dir='+profile],{env,stdio:'inherit'})
  await once(child,'spawn')
  const exit = once(child,'exit')
  try {
    execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
      $ErrorActionPreference = 'Stop'
      $child = Get-Process -Id $env:KILLROY_TEST_PID
      for ($i = 0; $i -lt 100; $i++) {
        $child.Refresh()
        if ($child.HasExited) { throw 'Packaged inspector exited before showing its window' }
        if ($child.MainWindowTitle -like 'killroy*Item inspector') { return }
        Start-Sleep -Milliseconds 100
      }
      throw 'Packaged inspector window did not appear'
    `],{env:{...env,KILLROY_TEST_PID:String(child.pid)},stdio:'inherit'})
    assert.ok(existsSync(profile),'Missing isolated profile')
    console.log('Packaged inspector window opened')
  } finally {
    child.kill()
    await exit
  }
} finally {
  rmSync(temp,{recursive:true,force:true,maxRetries:10})
}
