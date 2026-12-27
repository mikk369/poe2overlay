import { flipFuses, FuseVersion, FuseV1Options as fuse } from '@electron/fuses'
import { packager } from '@electron/packager'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const {name,version,main} = JSON.parse(readFileSync('package.json','utf8'))
const electronVersion = JSON.parse(readFileSync('node_modules/electron/package.json','utf8')).version
mkdirSync('.cache',{recursive:true})
const dir = mkdtempSync('.cache/stage-')
try {
  for (const part of ['apps','packages','ui'])
    cpSync(join('dist',part), join(dir,'dist',part), {recursive:true})
  writeFileSync(join(dir,'package.json'), JSON.stringify({name,version,main}))
  const [output] = await packager({dir, name, platform:'win32', arch:'x64', electronVersion,
    out:'.cache/beta', overwrite:true, asar:true, prune:false})
  await flipFuses(join(output,'killroy.exe'), {
    version: FuseVersion.V1,
    [fuse.RunAsNode]: false,
    [fuse.EnableNodeOptionsEnvironmentVariable]: false,
    [fuse.EnableNodeCliInspectArguments]: false,
    [fuse.OnlyLoadAppFromAsar]: true,
    [fuse.EnableEmbeddedAsarIntegrityValidation]: true
  })
  console.log(join(output,'killroy.exe'))
} finally {
  rmSync(dir,{recursive:true,force:true})
}
