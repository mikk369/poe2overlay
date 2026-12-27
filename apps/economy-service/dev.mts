import { launchDesktop } from '../desktop/launch.mts'
import { createInterface } from 'node:readline/promises'
import { withLocalEconomy } from './server.ts'

async function operatorContact() {
  if (process.env.KILLROY_CONTACT) return process.env.KILLROY_CONTACT
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await prompt.question('Public project HTTPS URL or operator email for poe.ninja > ')).trim()
  } finally { prompt.close() }
}

process.exitCode = await withLocalEconomy(await operatorContact(), launchDesktop)
