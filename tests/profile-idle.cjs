const {app} = require('electron')
const {setTimeout: delay} = require('node:timers/promises')
const assert = require('node:assert/strict')

// Only called from the temporary Electron test profile. Allow layout to settle.
module.exports = async function profileIdle(label) {
  await delay(1000)
  const start = performance.now()
  const baseline = new Map(app.getAppMetrics().map(p => [p.pid,p.cpu.cumulativeCPUUsage]))
  const samples = []
  for (let i=0; i<5; i++) {
    await delay(1000)
    const metrics = app.getAppMetrics()
    assert.ok(metrics.some(p => p.type === 'Tab'))
    assert.equal(baseline.size,metrics.length,'Process count changed during sampling')
    const cpu = metrics.reduce((total,p) => {
      const seconds = p.cpu.cumulativeCPUUsage - baseline.get(p.pid)
      assert.ok(Number.isFinite(seconds) && seconds >= 0,'CPU counter unavailable or reset for '+p.type+' ('+seconds+')')
      return total + seconds
    },0)
    const memory = metrics.reduce((total,p) => total + p.memory.workingSetSize,0) / 1024
    assert.ok(Number.isFinite(cpu) && cpu >= 0 && Number.isFinite(memory) && memory > 0)
    samples.push({cpu,memory})
  }
  const mean = 100 * samples.at(-1).cpu / ((performance.now() - start) / 1000)
  const memory = samples.map(s => s.memory)
  console.log(label, '• 5 samples • mean CPU (one core)',mean.toFixed(2)+'%',
    '• summed working sets',Math.round(Math.min(...memory))+'–'+Math.round(Math.max(...memory)),'MiB')
}
