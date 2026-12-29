const sites = {
  trade:'https://www.pathofexile.com/trade2',
  builds:'https://poe.ninja/poe2/builds',
  ninja:'https://poe.ninja/poe2/economy',
  scout:'https://poe2scout.com/',
  fun:'https://poe2fun.com/gearHistory',
  way:'https://www.poe2way.com/market/bases',
  overlay:'https://www.poeoverlay.com/poe2',
  db:'https://poe2db.tw/us/Modifiers',
  infinity:'https://poe2.infinitybuilds.gg/en/database/bases',
  hidden:'https://hiddenstat.gg/poe2',
  forge:'https://mypoe2forge.com/db',
  overlord:'https://www.poeoverlord.com/about/crafting-bench',
  guide:'https://brandon-van-zyl.github.io/poe2-crafting-guide/',
  dictionary:'https://poe2dictionary.com/docs/community/crafting/',
  craft:'https://www.craftofexile.com/?game=poe2'
}
export type Reference = keyof typeof sites

// Only fixed, reviewed destinations. The renderer cannot construct a URL.
const wand:Partial<Record<Reference,string>> = {
  fun:'https://poe2fun.com/gearHistory/wands?base=Withered+Wand',
  infinity:'https://poe2.infinitybuilds.gg/en/database/bases/withered-wand',
  hidden:'https://hiddenstat.gg/poe2/items/withered-wand',
  forge:'https://mypoe2forge.com/db/base/Withered%20Wand',
  db:'https://poe2db.tw/Withered_Wand'
}

export function reference(site:unknown, withered:unknown) {
  if (typeof site !== 'string' || !Object.hasOwn(sites,site) || typeof withered !== 'boolean') throw Error('Invalid reference')
  const id = site as Reference
  return (withered && wand[id]) || sites[id]
}
