import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { install, inventory, manifest, source } from '../windows-release.mjs'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'

const expected = JSON.parse(readFileSync(manifest,'utf8'))
const temp = mkdtempSync(join(tmpdir(),'killroy release-'))
const programs = join(temp,'Programs')
const menu = join(temp,'Menu')
try {
  const old = join(temp,'old')
  mkdirSync(join(old,'resources'),{recursive:true})
  writeFileSync(join(old,'killroy.exe'),'previous')
  writeFileSync(join(old,'resources','app.asar'),'sample')
  const previous = install(old,inventory(old),programs,menu)
  const {exe,shortcut} = install(source,expected,programs,menu)
  assert.equal(shortcut,join(menu,'killroy.lnk'))
  assert.equal(previous.shortcut,shortcut)
  assert.ok(existsSync(shortcut))
  assert.equal(readFileSync(previous.exe,'utf8'),'previous')
  writeFileSync(previous.exe,'changed')
  assert.throws(() => install(old,inventory(old),programs,menu),/differ/)
  assert.equal(readFileSync(previous.exe,'utf8'),'changed')
  const {version} = JSON.parse(readFileSync('package.json','utf8'))
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
    $ErrorActionPreference = 'Stop'
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut($env:KILLROY_LINK)
    if ($link.TargetPath -ne $env:KILLROY_EXE) { throw 'Incorrect shortcut target' }
    if ((Get-Item -LiteralPath $link.TargetPath).VersionInfo.ProductVersion -ne $env:KILLROY_VERSION) {
      throw 'Incorrect packaged version'
    }
  `],{env:{...process.env,KILLROY_LINK:shortcut,KILLROY_EXE:exe,KILLROY_VERSION:version}})
  console.log('Temporary installation, shortcut update and overwrite protection passed')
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
