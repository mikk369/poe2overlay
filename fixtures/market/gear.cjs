// Synthetic POE2FUN protocol fixture. No live listings or account data.
const base = 'Withered Wand'
const bands = ['1','2','3','5','10','30','50-100','100-300']
function samples(time) {
  const snapshot = {season:'Practice',asOf:new Date(time).toISOString(),sample:false,batchId:17}
  const catalog = {...snapshot,categories:{'[Wand]':[base,'Test Wand']},bandsByCategory:{'[Wand]':bands}}
  const row = {id:'a',rarity:'rare',corrupted:false,ilvl:75,mods:[['S4','10% increased Cast Speed']],
    price:{amount:2,currency:'divine'},crafting:{hasFractured:false,hasDesecrated:false}}
  const listings = {...snapshot,detail:'compact',category:'[Wand]',offset:0,groups:[{
    base,band:'2',records:[row,{...row,id:'b',corrupted:true,mods:[['S5','12% increased Cast Speed']]}]
  }]}
  return {catalog,listings,row}
}
function fixture(time,log) {
  const {catalog,listings} = samples(time)
  return async (url,options) => {
    const {method,params,id} = JSON.parse(options.body)
    log.push({url,method,params})
    if (method === 'notifications/initialized') return new Response(null,{status:202})
    const result = method === 'initialize' ? {protocolVersion:'2025-06-18',capabilities:{tools:{}}} :
      {content:[{type:'text',text:JSON.stringify(params.name === 'gear_catalog' ? catalog : listings)}]}
    return Response.json({jsonrpc:'2.0',id,result})
  }
}
module.exports = {base,bands,samples,fixture}
