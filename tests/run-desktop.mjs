import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchDesktop } from '../apps/desktop/launch.mts'
import { withLocalEconomy } from '../apps/economy-service/server.ts'

const profile = mkdtempSync(join(tmpdir(), 'killroy-test-'))
const entry = fileURLToPath(new URL('./desktop.cjs', import.meta.url))
const requests = []
async function syntheticProvider(url) {
  requests.push(url)
  if (url.endsWith('/leagues')) return Response.json([{id:'A',name:'First'},{id:'B',name:'Second'}])
  if (url.includes('league=B')) throw Error('Simulated outage')
  const fixture = url.includes('/exchange/') ? 'exchange' : 'accessories'
  return new Response(readFileSync(new URL('../fixtures/market/' + fixture + '.json', import.meta.url)))
}

async function run(phase, origin) {
  const code = await launchDesktop(origin, [entry, profile, phase], 40000)
  assert.equal(code, 0, 'Electron phase failed: ' + phase)
}

async function desktopSuite() {
  await run('initial')
  await run('restart')
  let endpoint
  await withLocalEconomy('https://example.test/contact', async origin => {
    endpoint = origin
    await run('economy', origin)
  }, syntheticProvider)
  assert.deepEqual(requests, ['leagues','exchange/current/overview?league=A&type=Currency',
    'stash/current/item/overview?league=A&type=UniqueAccessories',
    'stash/current/item/overview?league=B&type=UniqueAccessories'].map(route => 'https://poe.ninja/poe2/api/economy/' + route))
  await assert.rejects(fetch(endpoint + '/v1/leagues'), /fetch failed/)
  console.log('Economy backend stopped with the desktop')
}

try {
  if (process.argv.includes('--profile')) await run('profile')
  else await desktopSuite()
} finally {
  rmSync(profile, { recursive:true, force:true, maxRetries:5 })
}
