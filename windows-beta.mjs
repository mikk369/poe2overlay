import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, readSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const beta = resolve('.cache/beta')
const source = join(beta,'killroy-win32-x64')
export const manifest = join(beta,'killroy-files.json')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

export function inventory(root) {
  const files = Object.create(null)
  const buffer = Buffer.alloc(1024 * 1024)
  function visit(relative) {
    const path = join(root,relative)
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) throw Error('Unexpected package link: '+relative)
    if (stat.isDirectory()) {
      for (const name of readdirSync(path).sort()) visit(join(relative,name))
    } else if (stat.isFile()) {
      const digest = createHash('sha256')
      const fd = openSync(path,'r')
      try {
        let length
        while ((length = readSync(fd,buffer)) > 0) digest.update(buffer.subarray(0,length))
        files[relative] = digest.digest('hex')
      } finally { closeSync(fd) }
    } else throw Error('Unexpected package entry: '+relative)
  }
  visit('')
  return files
}

export function verify(root,expected) {
  const actual = inventory(root)
  for (const file of new Set([...Object.keys(expected),...Object.keys(actual)])) {
    if (!Object.hasOwn(expected,file) || actual[file] !== expected[file])
      throw Error('Package contents differ: '+file)
  }
  if (!actual['killroy.exe'] || !actual[join('resources','app.asar')]) throw Error('Incomplete beta')
  return actual
}

export function install(root,expected,programs,menu) {
  const files = verify(root,expected)
  const id = sha256(JSON.stringify(files)).slice(0,12)
  const target = join(programs,'killroy',id)
  const shortcut = join(menu,'killroy beta '+id+'.lnk')
  if (existsSync(target) || existsSync(shortcut)) throw Error('This build already exists. Check '+target)
  mkdirSync(dirname(target),{recursive:true})
  mkdirSync(target)
  for (const file of Object.keys(files)) {
    const dest = join(target,file)
    mkdirSync(dirname(dest),{recursive:true})
    copyFileSync(join(root,file),dest)
  }
  verify(target,expected)
  mkdirSync(menu,{recursive:true})
  const exe = join(target,'killroy.exe')
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
    $ErrorActionPreference = 'Stop'
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut($env:KILLROY_LINK)
    $link.TargetPath = $env:KILLROY_EXE
    $link.WorkingDirectory = Split-Path -LiteralPath $env:KILLROY_EXE
    $link.Save()
    if ($shell.CreateShortcut($env:KILLROY_LINK).TargetPath -ne $env:KILLROY_EXE) { throw 'Shortcut verification failed' }
  `],{env:{...process.env,KILLROY_LINK:shortcut,KILLROY_EXE:exe}})
  return {exe,shortcut}
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const expected = JSON.parse(readFileSync(manifest,'utf8'))
  if (process.argv[2] === 'install') {
    if (process.platform !== 'win32') throw Error('Windows is required')
    const {exe,shortcut} = install(source,expected,join(process.env.LOCALAPPDATA,'Programs'),
      join(process.env.APPDATA,'Microsoft','Windows','Start Menu','Programs'))
    console.log('Installed',exe,'\nShortcut',shortcut)
  } else if (process.argv[2] === 'verify') {
    console.log('Verified',Object.keys(verify(source,expected)).length,'files against',manifest)
  } else throw Error('Choose verify or install')
}
