import type { Catalog, Category, League, Result } from '../../../packages/market-providers/catalog'

export type Sale = { name:string, league:string, amount:number, unit:string, time:number }
export type Shortcut = { key: string, active: boolean, error?: string }
export interface Bridge {
  economyEnabled(): Promise<boolean>
  leagues(): Promise<Result<League[]>>
  overview(league: string, category: Category): Promise<Result<Catalog>>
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
