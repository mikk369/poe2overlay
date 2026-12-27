import { readFileSync, renameSync, writeFileSync, rmSync, statSync } from 'node:fs'
import type { Sale } from '../bridge'

export function validAmount(amount: unknown, unit: unknown) {
  return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0.0001 &&
    amount < 1e8 && typeof unit === 'string' && ['Divine','Exalted','Chaos'].includes(unit)
}
export function validSale(value: unknown): value is Sale {
  if (!value || typeof value !== 'object') return false
  const sale = value as Sale
  return Object.keys(sale).length === 5 && [sale.name,sale.league].every(s =>
    typeof s === 'string' && !!s.trim() && s.length <= 120 && !/[\r\n]/.test(s)) &&
    validAmount(sale.amount,sale.unit) && Number.isSafeInteger(sale.time) && sale.time > 0 && sale.time <= 8640000000000000
}

export function journal(file:string) {
  function list():Sale[] {
    try {
      if (statSync(file).size > 512000) throw Error('Oversized journal')
      const rows: unknown = JSON.parse(readFileSync(file,'utf8'))
      if (!Array.isArray(rows) || rows.length > 200 || !rows.every(validSale)) throw Error('Invalid journal')
      return rows
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw Error('Could not read sales')
    }
  }
  function add(row:unknown) {
    if (!validSale(row)) throw Error('Invalid sale')
    const rows = list()
    if (rows.length >= 200) throw Error('Journal full')
    rows.unshift(row)
    const temp = file + '.tmp'
    try {
      rmSync(temp,{force:true})
      writeFileSync(temp, JSON.stringify(rows), {flag:'wx'})
      renameSync(temp,file)
    } catch {
      rmSync(temp,{force:true})
      throw Error('Could not save sale')
    }
    return rows
  }
  function clear() {
    rmSync(file,{force:true})
    rmSync(file+'.tmp',{force:true})
    return []
  }
  return {list, add, clear}
}
