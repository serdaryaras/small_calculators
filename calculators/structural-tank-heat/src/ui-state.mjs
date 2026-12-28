/* UI units are separate from the engine's SI project schema. */
export function displayNumber(value,scale=1){return Number.isFinite(value)?String(Number((value*scale).toPrecision(12))):'';}
export function parseNumber(text,scale=1){
 const s=String(text).trim().replace(',','.');
 if(!s||!Number.isFinite(Number(s)))return null;
 return Number(s)/scale;
}
export function synchronizeSurfaces(p){
 const port=p.surfaces.find(s=>s.id==='port'),index=p.surfaces.findIndex(s=>s.id==='starboard');
 if(port&&index>=0)p.surfaces[index]={...structuredClone(port),id:'starboard'};
 const bottom=p.surfaces.find(s=>s.id==='bottom');
 if(bottom?.adjacency==='double'&&bottom.cavityContent==='air'){
  for(const member of bottom.members)if(member.side==='adjacent')member.height=bottom.gap;
 }
 return p;
}
