import example from '../../fixtures/items/example.txt?raw'
import modCheck from '../../fixtures/items/mod-check.txt?raw'

export const demoProvider = {
  example,
  modCheck,
  quote(raw: string) {
    return raw === example ? { source: 'Fictional example', range: '1.4 – 2.1 Divine', samples: 8 } : null
  }
}
