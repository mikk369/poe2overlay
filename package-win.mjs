import { flipFuses, FuseVersion, FuseV1Options as fuse, FuseState, getCurrentFuseWire } from '@electron/fuses'
import { extractFile, listPackage, statFile } from '@electron/asar'
import { packager } from '@electron/packager'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { inventory, manifest, release, source } from './windows-release.mjs'

const {name,version,main} = JSON.parse(readFileSync('package.json','utf8'))
const electronVersion = JSON.parse(readFileSync('node_modules/electron/package.json','utf8')).version
mkdirSync('.cache',{recursive:true})
const dir = mkdtempSync('.cache/stage-')
try {
  // Build into an empty staging directory. A previous dist may include retired modules.
  execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--outDir',join(dir,'dist')],{stdio:'inherit'})
  await build({root:'apps/desktop/src/renderer', base:'./', publicDir:false,
    build:{outDir:resolve(dir,'dist/ui'),emptyOutDir:false}})
  writeFileSync(join(dir,'package.json'), JSON.stringify({name,version,main},null,2)+'\n')
  const [output] = await packager({dir, name, platform:'win32', arch:'x64', electronVersion,
    out:release, overwrite:true, asar:true, prune:false})
  assert.equal(resolve(output),source)
  const exe = join(output,'killroy.exe')
  const options = {
    [fuse.RunAsNode]: false,
    [fuse.EnableNodeOptionsEnvironmentVariable]: false,
    [fuse.EnableNodeCliInspectArguments]: false,
    [fuse.OnlyLoadAppFromAsar]: true,
    [fuse.EnableEmbeddedAsarIntegrityValidation]: true
  }
  await flipFuses(exe, {version:FuseVersion.V1,...options})
  const wire = await getCurrentFuseWire(exe)
  assert.equal(wire.version,FuseVersion.V1)
  for (const [option,enabled] of Object.entries(options))
    assert.equal(wire[option],enabled ? FuseState.ENABLE : FuseState.DISABLE,fuse[option])

  const archive = join(output,'resources','app.asar')
  const files = listPackage(archive).map(path => path.slice(1))
  assert.deepEqual(files.sort(),readdirSync(dir,{recursive:true}).sort())
  for (const path of files) {
    const info = statFile(archive,path,false)
    if ('files' in info) continue
    assert.ok(!info.unpacked && info.integrity && !info.link,path)
    assert.ok(extractFile(archive,path).equals(readFileSync(join(dir,path))),path)
  }
  const contents = inventory(output)
  writeFileSync(manifest, JSON.stringify(contents,null,2))
  console.log('Verified Electron fuses and app archive. Recorded',Object.keys(contents).length,'files.')
  console.log(exe)
} finally {
  rmSync(dir,{recursive:true,force:true})
}
