const themes:[string,RegExp][] = [
  ['Spellcaster',/spell damage|cast speed|level of (?:all )?.*spell skills/i],
  ['Minions',/minions?|level of (?:all )?minion skills/i],
  ['Attack',/attack speed|accuracy rating|level of (?:all )?.*attack skills/i],
  ['Critical hits',/critical (?:hit chance|damage bonus)/i],
  ['Damage over time',/damage over time|ailment magnitude|bleeding|ignite|poison/i],
  ['Defences',/maximum life|energy shield|resistance|evasion rating|armour/i]
]

// Textual leads for comparing builds. Never score or infer demand from keywords.
export function buildLeads(lines:string[]) {
  return themes.flatMap(([label,pattern]) => {
    const evidence = lines.filter(line => pattern.test(line))
    return evidence.length ? [{label,evidence}] : []
  })
}
