export interface Item {
  raw: string
  rarity: string
  category?: string
  name: string
  base?: string
  level?: number
  quality?: number
  sockets?: string
  stack?: { amount: number, capacity: number }
  properties: string[]
  states: string[]
  modifiers: { kind: string, text: string, values: number[] }[]
  unknown: string[]
}
