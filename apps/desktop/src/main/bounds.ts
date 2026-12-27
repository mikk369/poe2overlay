type Bounds = { x:number, y:number, width:number, height:number }
export function minimum(area:Bounds) {
  return {width:Math.min(380,area.width),height:Math.min(420,area.height)}
}

export function fit(bounds:Bounds, area:Bounds): Bounds {
  const min = minimum(area)
  const width = Math.max(min.width, Math.min(bounds.width, area.width))
  const height = Math.max(min.height, Math.min(bounds.height, area.height))
  return {
    width, height,
    x: Math.max(area.x, Math.min(bounds.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(bounds.y, area.y + area.height - height))
  }
}
