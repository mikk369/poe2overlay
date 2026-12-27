export type Sale = { name:string, league:string, amount:number, unit:string, time:number }
export type Shortcut = { key: string, active: boolean, error?: string }
export interface Bridge {
  trade(): Promise<void>
  copyAsk(amount:number, unit:string): Promise<void>
  sales(): Promise<Sale[]>
  record(sale:Sale): Promise<Sale[]>
  eraseSales(): Promise<Sale[]>
  hide(): void
  inspect(): void
  settings(): Promise<Shortcut>
  change(key: string): Promise<Shortcut>
  subscribe(callback: (text: string | null) => void): () => void
}
