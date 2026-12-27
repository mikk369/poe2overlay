import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'

const electron: string = createRequire(import.meta.url)('electron')

export async function launchDesktop(origin?: string, args = ['.'], timeout = 0): Promise<number> {
  const env = { ...process.env }
  delete env.KILLROY_CONTACT
  if (origin) env.KILLROY_ECONOMY_URL = origin
  else delete env.KILLROY_ECONOMY_URL
  const child = spawn(electron, args, { env, stdio: 'inherit', timeout })
  const [code] = await once(child, 'exit')
  return code ?? 1
}
