export interface ModifierHeader {
  kind: string
  text: string
}

export interface ModifierLine {
  kind: string
  text: string
  values: number[]
  /** Shared only by lines under the same occurrence of an advanced header. */
  header?: ModifierHeader
}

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
  modifiers: ModifierLine[]
  unknown: string[]
}
