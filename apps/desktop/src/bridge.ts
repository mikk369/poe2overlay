export type Shortcut = { key: string, active: boolean, error?: string }
export interface Bridge {
  hide(): void
  inspect(): void
  settings(): Promise<Shortcut>
  change(key: string): Promise<Shortcut>
  subscribe(callback: (text: string | null) => void): () => void
}
