import {PHASE_DATA} from './phase-data.mjs';
import {MATERIAL_DATA} from './material-data.mjs';
/* ARTI Tank Heat, v0.1. Source method: Nacettin.pdf, pp.2–20.
 * SI throughout. Empirical correlations are opt-in; imported catalogue is provisional.
 */
export const VERSION='0.6.1';
export const STEEL_SOURCE='EN 1993-1-2:2005 §3.4.1.3, denklemler (3.3a,b), basılı s.26 / PDF s.28. Karbon çeliği malzeme bağıntısı; burada bir klas uygunluğu iddiası yoktur.';
export function steelProperties(T){
 temperature(T,'Çelik değerlendirme sıcaklığı');
 if(T>1200)throw Error('Karbon çeliği iletkenlik bağıntısının üst sınırı 1200 °C.');
 const evaluatedT=Math.max(20,T),value=evaluatedT<800?54-.0333*evaluatedT:27.3;
 return {value,requestedT:T,evaluatedT,lowTemperatureReference:T<20,source:STEEL_SOURCE,
  basis:'Referans uygulamadaki gibi kargo sıcaklığı değerlendirme sıcaklığı kabul edilir; yerel çelik sıcaklığı ölçümü değildir.',
  note:T<20?'20 °C altında λ(20 °C) referansı kullanıldı; bu düşük sıcaklığa ait ölçülmüş malzeme verisi değildir.':''};
}
export function steelConductivity(T){return steelProperties(T).value;}
export const PAINTED_STEEL={id:'painted-carbon-steel',name:'Boyalı karbon çeliği — metalik olmayan boya referansı',emissivity:.90,source:'ANSI/ASHRAE/IES 90.1-2013 Addendum ac (2015), Tablo A9.4.2-2, basılı s.30 / PDF s.34: metalik olmayan boyalar ε=0,90. Yalnızca yüzey özelliği kullanılır; bina hesap yöntemi kullanılmaz.'};
export const FACE_NAMES={port:'İskele',starboard:'Sancak',fore:'Baş',aft:'Kıç',bottom:'Dip',deck:'Güverte'};
export const MODEL_NAMES={single:'Tek cidar',double:'Çift cidar',bottom:'Tek dip — katmanlı',doubleBottom:'Çift dip',deck:'Tek cidarlı güverte',doubleDeck:'Çift cidarlı güverte'};
export const ADJACENCY_NAMES={single:'Tek cidar',double:'Çift cidar (koferdam / tank)',space:'Mahal (hava)'};
export const CONTENT_NAMES={air:'Hava',ballast:'Balast suyu',cargo:'Benzer sıcaklıkta kargo'};
export function normalizeSurface(s){const d=['double','doubleBottom','doubleDeck'].includes(s.model);const adjacency=s.adjacency||(d?'double':['fore','aft','manual'].includes(s.boundary)?'space':'single');const model=s.id==='bottom'?(adjacency==='double'?'doubleBottom':'bottom'):s.id==='deck'?(adjacency==='double'?'doubleDeck':'deck'):(adjacency==='double'?'double':'single');return {...s,adjacency,model,cavityContent:s.cavityContent||(d&&s.boundary==='same'?'cargo':'air'),spaceBoundary:s.spaceBoundary||(['fore','aft'].includes(s.boundary)?s.boundary:'manual'),cargoBoundaryMode:s.cargoBoundaryMode||'offset',cargoDelta:s.cargoDelta??0,};}
export function normalizeProject(p){
 if(!p.methodVersion||p.methodVersion<3){for(const s of p.surfaces){s.e1=null;s.e2=null;}p.env.wind=null;}
 p.coating=p.coating||{...PAINTED_STEEL};p.surfaces=p.surfaces.map(normalizeSurface);p.methodVersion=6;p.steelModel='carbon-steel-temperature';p.steel=null;p.coefficientSource=STEEL_SOURCE;return p;
}
export function adjacencyLabel(s){return s.adjacency==='space'?'Mahal · hava':s.adjacency==='double'?'Çift cidar · '+CONTENT_NAMES[s.cavityContent]:'Tek cidar';}
const EPS=1e-10;
export function positive(x,name){if(!Number.isFinite(x)||x<=0)throw Error(name+' sıfırdan büyük olmalı.');return x;}
export function temperature(x,name='Sıcaklık'){if(!Number.isFinite(x)||x<=-273.15)throw Error(name+' mutlak sıfırdan büyük olmalı.');return x;}
export function series(...g){return 1/g.reduce((r,x)=>r+1/positive(x,'Isı geçiş katsayısı'),0);}
export function bisect(fn,lo,hi,tol=1e-9){let a=fn(lo),b=fn(hi);if(!Number.isFinite(a)||!Number.isFinite(b)||a*b>0)throw Error('Sayısal kök sınırlandırılamadı.');for(let i=0;i<160;i++){const m=(lo+hi)/2,c=fn(m);if(Math.abs(hi-lo)<tol)return m;if(a*c<=0){hi=m;b=c;}else{lo=m;a=c;}}throw Error('Sayısal çözüm yakınsamadı.');}
export function finB(rhs){positive(rhs,'Kanat parametresi');let hi=1;const f=b=>-Math.expm1(-b)/(b*b)-rhs;while(f(hi)>0&&hi<1e12)hi*=2;return bisect(f,1e-12,hi,1e-11);}
export function fin(h,k,t,width,spacing,orientation){[h,k,t,width,spacing].forEach(x=>positive(x,'Kanat boyutu / katsayısı'));const c=orientation==='vertical'?2:1.5;const B=finB(k*t/(c*h*width*width)),x=width/B;return {c,B,x,h:k*t/(x*spacing)};}
export function cargoEmissivity(c){
 if(c.emissivity>0&&c.emissivity<=1&&String(c.emissivitySource||'').trim())return {epsilon:c.emissivity,bound:false,source:c.emissivitySource,label:'Kaynaklı kargo yüzeyi verisi'};
 return {epsilon:1,bound:true,label:'Siyah cisim üst sınırı',source:'Emisivitenin fiziksel sınırı 0≤ε≤1. εkargo=1 ile sabit yüzey sıcaklıklarında |Qışınım| üst sınırı hesaplanır; ölçülmüş malzeme değeri değildir. Diğer koşullar aynı ve çevre daha soğukken ısı kaybı bakımından muhafazakârdır.'};
}
export function effectiveEmissivity(e1,e2){if(!(e1>0&&e1<=1&&e2>0&&e2<=1))throw Error('Emisivite 0–1 aralığında olmalı.');return 1/(1/e1+1/e2-1);}
export function radiation(a,b,e1,e2){temperature(a);temperature(b);if(!(e1>0&&e1<=1&&e2>0&&e2<=1))throw Error('Notlar s.10–11 ışınım hesabı için iki yüzeyin kaynaklı emisivite değeri gerekli (0 < ε ≤ 1); örnek değer kullanılmadı.');const A=a+273.15,B=b+273.15;return 5.670374419e-8/(1/e1+1/e2-1)*(A+B)*(A*A+B*B);}
export function interpolate(rows,T,key){temperature(T);if(!Array.isArray(rows)||!rows.length)throw Error('Kargo özellik tablosu boş.');const r=[...rows].sort((a,b)=>a.T-b.T);if(T<r[0].T-1e-8||T>r.at(-1).T+1e-8)throw Error(T.toFixed(2)+' °C özellik tablosunun dışında; ek veri girin.');for(let i=1;i<r.length;i++)if(r[i].T===r[i-1].T)throw Error('Özellik tablosunda tekrar eden sıcaklık var.');if(r.length===1)return positive(r[0][key],key);let i=r.findIndex(x=>x.T>=T);if(i<=0)return positive(r[0][key],key);const a=r[i-1],b=r[i],f=(T-a.T)/(b.T-a.T);return positive(a[key]+f*(b[key]-a[key]),key);}
export function materialProperty(c,T,key){
 temperature(T);const d=MATERIAL_DATA[c.materialId||c.id];
 if(c.curves?.[key]){
  if(!String(c.source||'').trim())throw Error('Malzeme veri kaynağı eksik.');
  const rr=[...c.curves[key]].sort((a,b)=>a.T-b.T);let value;
  try{value=interpolate(rr,T,key);}catch(e){throw Error(`${c.name}: ${key}, ${T.toFixed(2)} °C; ${e.message}`);}
  if(key!=='nu'||rr.length===1)return value;
  const j=rr.findIndex(r=>r.T>=T);if(j<=0)return rr[0][key];const a=rr[j-1],b=rr[j],f=(T-a.T)/(b.T-a.T);
  return Math.exp(Math.log(a[key])+f*Math.log(b[key]/a[key]));
 }
 if(Number.isFinite(d?.phaseMin??c.phaseMin)&&T<(d?.phaseMin??c.phaseMin))throw Error(`${d?.name||c.name}: ${T.toFixed(2)} °C sıvı veri aralığının altında; katılaşma/faz değişimi hesabı gerekli.`);
 const rows=d?.rows||c.rows;
 if(!d&&(!c.completeData||!c.phaseKnown||!Number.isFinite(c.phaseMin)||!String(c.source||'').trim()))throw Error(c.missing||'Bu kargo için kaynaklı ρ, cp, λ, ν(T), β ve faz bilgileri tamamlanmadı.');
 if(!Array.isArray(rows)||!rows.length)throw Error('Malzeme verisi eksik.');
 const sorted=[...rows].sort((a,b)=>a.T-b.T);let a=sorted.findLast(r=>r.T<=T+1e-9),b=sorted.find(r=>r.T>=T-1e-9);
 if(!a||!b||!(a[key]>0)||!(b[key]>0))throw Error(`${c.name||d?.name}: ${key}, ${T.toFixed(2)} °C için kaynaklı veri yok; ekstrapolasyon yapılmadı.`);
 if(a.T===b.T)return a[key];const f=(T-a.T)/(b.T-a.T);
 return key==='nu'?Math.exp(Math.log(a[key])+f*Math.log(b[key]/a[key])):a[key]+f*(b[key]-a[key]);
}
export function properties(c,T,keys=['rho','cp','lambda','nu','beta']){return Object.fromEntries(keys.map(k=>[k,materialProperty(c,T,k)]));}
export function fuelViscosity(nu50,T){positive(nu50,'50 °C viskozitesi');temperature(T);return 1e-6*10**(116.01*Math.log10(nu50)*((T+273.2)/100)**(-4.054));}
export function convection(c,T,W,l){
 positive(l,'Karakteristik uzunluk');temperature(T);temperature(W);
 const p=properties(c,T),nuw=materialProperty(c,W,'nu')*1e-6,nu=p.nu*1e-6,delta=Math.abs(T-W);
 const Gr=9.80665*p.beta*delta*l**3/nu**2,Pr=nu*p.rho*p.cp*1000/p.lambda,Ra=Gr*Pr,correction=(nu/nuw)**.17;
 const NuLaminar=.652*Ra**.25*correction,NuTurbulent=.129*Ra**(1/3)*correction;
 const laminar=NuLaminar*p.lambda/l,turbulent=NuTurbulent*p.lambda/l,regime=Ra<1e9?'laminar':'turbulent';
 return {alpha:regime==='laminar'?laminar:turbulent,laminar,turbulent,Nu:regime==='laminar'?NuLaminar:NuTurbulent,NuLaminar,NuTurbulent,Gr,Pr,Ra,correction,regime,l,T,W,...p,nuCSt:p.nu,nu,nuWall:nuw,source:'Nacettin.pdf s.6; C₁=0,652 ve C₂=0,129: TNO 86 M (1966), s.8. 10⁸–10⁹ geçiş bölgesinde laminer dal kullanılır; 10⁹ ve üstü türbülanslı.'};
}
export function cargoAlpha(c,T,W,l){return convection(c,T,W,l).alpha;}
export function characteristic(p,s,side='cargo'){if(['bottom','deck'].includes(s.id))return Math.min(p.tank.L,p.tank.W);return Math.min(p.tank.H,...s.members.filter(m=>m.enabled&&m.side===side&&m.orientation==='horizontal').map(m=>positive(m.spacing,'Yatay eleman aralığı')));}
export function faceArea(t,id){if(['port','starboard'].includes(id))return t.L*t.H;if(['fore','aft'].includes(id))return t.W*t.H;return t.L*t.W;}
export function boundaryTemperature(p,s,T){if(s.adjacency==='double'&&s.cavityContent==='cargo')return s.cargoBoundaryMode==='manual'?temperature(s.temperature,'Ara hacim kargo sıcaklığı'):temperature(T+s.cargoDelta,'Ara hacim kargo sıcaklığı');const boundary=s.adjacency==='space'?s.spaceBoundary:s.boundary;if(boundary==='sea')return p.env.sea;if(boundary==='air')return p.env.air;if(boundary==='fore')return p.env.fore;if(boundary==='aft')return p.env.aft;if(boundary==='same')return T;return temperature(s.temperature,s.adjacency==='space'?'Mahal havası sıcaklığı':'Dış sınır sıcaklığı');}
function activeMembers(s){return s.members.filter(m=>m.enabled);}
function checkMembers(s){for(const m of activeMembers(s)){positive(m.thickness,'Eleman kalınlığı');positive(m.spacing,'Eleman aralığı');positive(m.height,'Eleman yüksekliği');if(m.thickness>=m.spacing)throw Error('Eleman kalınlığı aralıktan küçük olmalı.');}}
/* Layered stagnant medium; conductances use gross area, following notes pp.3–5,14–15.
 * Each steel family ends at its actual web height. No partial web is treated as a full bridge.
 */
export function layered(depth,lambda,steel,members,paraffin=null){positive(depth,'Katman yüksekliği');positive(lambda,'Akışkan iletkenliği');positive(steel,'Çelik iletkenliği');const ms=members.filter(m=>m.enabled);for(const m of ms)if(m.height>depth+1e-8)throw Error('Eleman yüksekliği katman/cidar mesafesini aşıyor.');const wax=paraffin?.enabled?paraffin.thickness:0;if(wax<0||wax>=depth)throw Error('Parafin kalınlığı katman yüksekliğinden küçük olmalı.');if(wax)positive(paraffin.lambda,'Parafin iletkenliği');const z=[...new Set([0,depth,...ms.map(m=>m.height),...(wax?[wax]:[])])].sort((a,b)=>a-b);let R=0;const layers=[];for(let i=1;i<z.length;i++){const mid=(z[i]+z[i-1])/2,fluid=mid<wax?paraffin.lambda:lambda,bridge=ms.filter(m=>m.height>=mid).reduce((v,m)=>v+steel*m.thickness/m.spacing,0);const k=fluid+bridge,r=(z[i]-z[i-1])/k;R+=r;layers.push({from:z[i-1],to:z[i],lambda:k,R:r});}return {h:1/R,R,layers};}
export function cavity(p,s,a,b,k){
 const ms=activeMembers(s).filter(m=>m.side==='adjacent');positive(s.gap,'Cidarlar arası mesafe');
 if(s.id==='bottom'&&s.cavityContent==='air'){
  if(ms.some(m=>Math.abs(m.height-s.gap)>1e-8))throw Error('Boş çift dip modeli tam yüksekliğe uzanan döşekler gerektirir; eleman gövde yüksekliği çift dip yüksekliğine eşit olmalı.');
  const bridge=k/s.gap*ms.reduce((v,m)=>v+m.thickness/m.spacing,0),airTemperature=(a+b)/2;
  const airLambda=materialProperty({id:'air',name:'Çift dip havası'},airTemperature,'lambda'),air=airLambda/s.gap;
  return {h:bridge+air,bridge,air,airLambda,airTemperature,rad:0,layers:[],fluidName:'Hava',ref:'Kullanıcı seçimi: boş çift dipte çelik yolları + λhava(Tortalama)/h paralel; %10 kabulü kullanılmaz. Hava λ: CoolProp 8.2.0, 101325 Pa.'};
 }
 const mid=(a+b)/2;
 if(s.cavityContent==='ballast'){
  const fluid={id:'water',name:'Balast suyu (notlardaki su modeli)'},lambda=materialProperty(fluid,mid,'lambda'),cond=layered(s.gap,lambda,k,ms),bridge=Math.max(0,cond.h-lambda/s.gap);
  const stable=s.id==='bottom'?a>=b:s.id==='deck'?a<=b:false;
  if(stable)return {h:cond.h,bridge,air:lambda/s.gap,rad:0,layers:cond.layers,fluidName:'Balast suyu',stable:true,ref:'Notlar s.2–5: kararlı tabakalaşmış sıvı/çelik iletim yolları; hava katkısı ve ışınım yok.'};
  if(['bottom','deck'].includes(s.id))throw Error('Alttan ısınan yatay balast hacmi: notlarda yatay doğal taşınım bağıntısı yok. Düşey perde bağıntısı kullanılmadı.');
  if(Math.abs(a-b)<1e-10)return {h:cond.h,bridge,air:lambda/s.gap,rad:0,layers:cond.layers,fluidName:'Balast suyu',bulk:mid};
  const l=characteristic(p,s,'adjacent'),residual=M=>{
   const h1=convection(fluid,M,a,l).alpha,h2=convection(fluid,M,b,l).alpha;
   return h1*(a-M)-h2*(M-b);
  };
  const M=bisect(residual,Math.min(a,b),Math.max(a,b),1e-8),cv1=convection(fluid,M,a,l),cv2=convection(fluid,M,b,l);
  const air=Math.max(lambda/s.gap,series(Math.max(cv1.alpha,1e-12),Math.max(cv2.alpha,1e-12)));
  return {h:bridge+air,bridge,air,rad:0,layers:cond.layers,fluidName:'Balast suyu',bulk:M,hot:cv1,cold:cv2,ref:'Notlar s.2,6,10: iki su yüzeyi seri; yapısal iletim paralel. Su alt sınırı λ/mesafe.'};
 }
 const airFluid={id:'air',name:'Hava'},lambda=materialProperty(airFluid,mid,'lambda'),cond=layered(s.gap,lambda,k,ms),bridge=Math.max(0,cond.h-lambda/s.gap);
 const l=s.id==='deck'?Math.max(p.tank.L,s.gap):characteristic(p,s,'adjacent');
 const conv=convection(airFluid,mid,a,l),air=conv.alpha*1.25/2,rad=radiation(a,b,p.coating?.emissivity??s.e1,p.coating?.emissivity??s.e2);
 return {h:bridge+air+rad,bridge,air,rad,layers:cond.layers,fluidName:'Hava',convection:conv,ref:'Nacettin.pdf s.10–11: koferdam benzetimi; çelik, 0,5·αH·1,25 ve ışınım paralel.'};
}
export function phaseDefinition(c){
 const key=c.materialId||c.id,d=MATERIAL_DATA[key];
 if(c.phase&&(c.phase.kind==='none'||Number.isFinite(c.phase.onset)))return c.phase;
 if(c.customProperties&&c.completeData)return c.phase||null;
 if(PHASE_DATA[key])return PHASE_DATA[key];
 if(d?.phase)return d.phase;
 if(d?.CAS)return {kind:'solidification',onset:d.phaseMin,source:d.url};
 if(c.phaseKnown)return {kind:'none',source:c.source};
 return null;
}
export function phaseThickness(depth,liquidLambda,solidLambda,T,W,onset){
 positive(depth,'Durgun tabaka yüksekliği');positive(liquidLambda,'Sıvı iletkenliği');positive(solidLambda,'Katı tabaka iletkenliği');
 if(!(T>onset))throw Error('Kargo sıcaklığı faz oluşum sıcaklığının üzerinde olmalı.');
 if(W>=onset)return 0;
 return depth*solidLambda*(onset-W)/(liquidLambda*(T-onset)+solidLambda*(onset-W));
}
function phaseAt(c,T,W){const phase=phaseDefinition(c);
 if(!phase)throw Error('Kargonun faz/parafin oluşum bilgisi eksik. Ürüne ait faz tanımı gerekli.');
 if(phase.kind==='none'){if(phase.validRange&&(Math.min(T,W)<phase.validRange[0]||Math.max(T,W)>phase.validRange[1]))throw Error('Bu referansın sıvı faz tanımı yalnız '+phase.validRange.join('–')+' °C aralığında doğrulandı.');return {...phase,active:false};}
 if(!Number.isFinite(phase.onset))throw Error(phase.missing||'Faz/parafin oluşum sıcaklığı eksik.');
 if(T<=phase.onset)throw Error('Koruma sıcaklığı sıvı faz oluşum sıcaklığının üzerinde olmalı.');
 if(W>=phase.onset)return {...phase,active:false};
 if(!(phase.lambda>0))throw Error('Soğuk yüzeyde '+(phase.kind==='paraffin'?'parafin':'katılaşma')+' oluşuyor; oluşan tabakanın kaynaklı iletkenliği eksik.');
 return {...phase,active:true};
}
function inside(p,s,c,T,W){
 const k=p.steel,ms=activeMembers(s),fins=[];
 if(s.model==='bottom'||s.model==='doubleBottom'){
  const ph=phaseAt(c,T,W),lambda=materialProperty(c,T,'lambda'),depth=positive(s.boundaryDepth,'Serpantin altı tabaka yüksekliği');
  const thickness=ph.active?phaseThickness(depth,lambda,ph.lambda,T,W,ph.onset):0;
  const x=layered(depth,lambda,k,ms.filter(m=>m.side==='cargo'),thickness?{enabled:true,thickness,lambda:ph.lambda}:null);
  return {...x,base:x.h,fins,phase:{...ph,thickness},ref:'Nacettin.pdf s.3–5,12,14–15; faz kalınlığı sıcaklıklardan otomatik'};
 }
 if(['deck','doubleDeck'].includes(s.model)){
  const gap=positive(s.ullage,'Kargo üstü gaz boşluğu'),lambda=materialProperty({id:'air'},(T+W)/2,'lambda');
  const layer=layered(gap,lambda,k,ms.filter(m=>m.side==='cargo')),bridge=Math.max(0,layer.h-lambda/gap);
  const cv=convection({id:'air',name:'Gaz boşluğu havası'},(T+W)/2,T,Math.max(p.tank.L,gap));
  const radiationBasis=cargoEmissivity(c);
  const air=.5*cv.alpha*1.25,rad=radiation(T,W,radiationBasis.epsilon,p.coating?.emissivity??s.e2);
  return {h:bridge+air+rad,base:air+rad,bridge,air,rad,radiationBasis,emissivityEffective:effectiveEmissivity(radiationBasis.epsilon,p.coating?.emissivity??s.e2),fins,layers:layer.layers,convection:cv,ref:'Nacettin.pdf s.10–11: gaz boşluğu + üst yapı seri; ışınım daima dahil'};
 }
 const ph=phaseAt(c,T,W),front=ph.active?ph.onset:W,cv=convection(c,T,front,characteristic(p,s)),h=Math.max(1e-12,cv.alpha);let total=h;
 for(const m of ms.filter(m=>m.side==='cargo')){const f=fin(h,k,m.thickness,m.height,m.spacing,m.orientation);total+=f.h;fins.push({...f,name:m.name});}
 const correction=ph.active?(T-ph.onset)/(T-W):1,eq=h*correction+(total-h);
 const thickness=ph.active?ph.lambda*(ph.onset-W)/(h*(T-ph.onset)):0;
 return {h:eq,base:h,fins,convection:cv,phase:{...ph,thickness,correction,bare:h*correction},ref:'Nacettin.pdf s.6–8,13,20: katı/parafin tabakası akışkan yolunda; metal kanatlar paralel; TNO 86 M s.8 (C₁,C₂)'};
}
function outer(p,s,W,E,c){
 const cargo=s.adjacency==='double'&&s.cavityContent==='cargo';let cv,h,fins=[];
 if(cargo){
  const other=!s.adjacentCargoId||s.adjacentCargoId==='same'?c:p.cargos.find(x=>x.id===s.adjacentCargoId);
  if(!other)throw Error('Komşu kargo kaydı bulunamadı.');
  if(['bottom','deck'].includes(s.id))throw Error('Farklı sıcaklıklı yatay komşu kargoda durgun tabaka mesafesi/taşınım yolu tanımlanmalı; düşey bağıntı uygulanmadı.');
  cv=convection(other,E,W,characteristic(p,s,'adjacent'));return {h:Math.max(cv.alpha,1e-12),fins,rad:0,convection:cv,cargo:other.name};
 }
 if(s.boundary==='sea'&&s.adjacency!=='space')return {h:Infinity,fins,rad:0,prescribed:true};
 if(s.adjacency!=='space'&&s.boundary==='air'){
  if(!(p.env.wind>0))throw Error('Notlar s.11 dış hava bağıntısı için bağıl rüzgâr hızı gerekli (m/s).');
  h=6*p.env.wind**.75;
 }else if(s.adjacency==='space'){
  if(['bottom','deck'].includes(s.id))throw Error('Yatay mahal dış yüzeyi için notlarda doğal taşınım bağıntısı yok; mahal sıcaklığı tek başına yeterli değil.');
  cv=convection({id:'air',name:'Mahal havası'},E,W,characteristic(p,s,'adjacent'));h=Math.max(1e-12,cv.alpha);
 }else throw Error('Bu dış sınır için notlardaki hesap yolu netleştirilmeli.');
 for(const m of activeMembers(s).filter(m=>m.side==='adjacent'&&s.adjacency!=='double')){const f=fin(h,p.steel,m.thickness,m.height,m.spacing,m.orientation);h+=f.h;fins.push({...f,name:m.name});}
 return {h,fins,rad:0,convection:cv};
}
export function solveFace(p,s,c,T=c.hold){const steel=steelProperties(T);p={...p,steel:steel.value};s=normalizeSurface(s);if(!(s.adjacency in ADJACENCY_NAMES))throw Error('Komşuluk türü geçersiz.');if(s.adjacency==='double'&&!(s.cavityContent in CONTENT_NAMES))throw Error('Çift cidar içeriği geçersiz.');const E=temperature(boundaryTemperature(p,s,T)),A=faceArea(p.tank,s.id),k=positive(p.steel,'Çelik iletkenliği');positive(A,'Yüzey alanı');checkMembers(s);const dbl=s.adjacency==='double'&&s.cavityContent!=='cargo';const fixedR=0;
if(dbl)positive(s.gap,'Çift cidar mesafesi');
// Unknown interface temperatures (cargo plate and outer plate), damped fixed-point.
if(Math.abs(T-E)<1e-10)return {id:s.id,name:FACE_NAMES[s.id],model:s.model,adjacency:s.adjacency,adjacencyLabel:adjacencyLabel(s),A,E,T,delta:0,U:0,kW:0,wall:T,outerWall:E,details:{steel,inside:{h:0,fins:[]},outside:{h:0,fins:[]},R:0,iterations:0,fixedR:0},ref:'Eş sıcaklıklı sınır: Q=0; U bu durumdan belirlenmez.'};
let W=T+(E-T)*.02,O=E+(T-E)*.02,q=0,det,converged=false;
for(let i=0;i<500;i++){const inn=inside(p,s,c,T,W),out=outer(p,s,O,E,c),gap=dbl?cavity(p,s,W,O,k):null;const R=1/inn.h+fixedR+(gap?1/gap.h:0)+1/out.h;const nq=(T-E)/R,nw=T-nq/inn.h,no=E+nq/out.h;det={steel,inside:inn,outside:out,cavity:gap,fixedR,R,iterations:i+1};if(Math.max(Math.abs(nw-W),Math.abs(no-O),Math.abs(nq-q)/Math.max(1,Math.abs(nq)))<1e-7){W=nw;O=no;q=nq;converged=true;break;}W=.65*W+.35*nw;O=.65*O+.35*no;q=nq;}
if(!converged)throw Error('Yüzey sıcaklığı çözümü yakınsamadı.');const U=1/det.R;return {id:s.id,name:FACE_NAMES[s.id],model:s.model,adjacency:s.adjacency,cavityContent:s.adjacency==='double'?s.cavityContent:null,adjacencyLabel:adjacencyLabel(s),A,E,T,delta:T-E,U,kW:q*A/1000,wall:W,outerWall:O,details:det,ref:det.inside.ref+(dbl?'; s.5,9–11':'')};}
export function solveTank(p,c,T=c.hold){
 temperature(T);const steel=steelProperties(T);['L','W','H'].forEach(k=>positive(p.tank[k],'Tank '+k));
 if(!(p.tank.fill>0&&p.tank.fill<=100))throw Error('Doluluk %0–100 aralığında olmalı.');
 const rows=[],issues=[];for(const s of p.surfaces){try{rows.push(solveFace(p,s,c,T));}catch(e){issues.push({surface:FACE_NAMES[s.id],message:e.message});}}
 const radiationBound=rows.some(r=>r.details.inside.radiationBasis?.bound),materialAssumptions=[...new Set(rows.filter(r=>r.details.inside.phase?.active).map(r=>r.details.inside.phase.lambdaAssumption).filter(Boolean))];
 return {id:c.id,name:c.name,T,steel,rows,issues,materialAssumptions,radiationBound,boundHasGains:radiationBound&&rows.some(r=>r.kW<0),incomplete:issues.length>0,total:issues.length?null:rows.reduce((v,r)=>v+r.kW,0),subtotal:rows.reduce((v,r)=>v+r.kW,0),area:rows.reduce((v,r)=>v+r.A,0),provisional:true,source:c.source};
}
export function heating(p,c){if(!p.heating.enabled)return null;const a=temperature(p.heating.start),b=temperature(p.heating.targetMode==='cargo'?c.hold:p.heating.target),hours=positive(p.heating.hours,'Isıtma süresi');if(b<=a)throw Error('Hedef sıcaklık başlangıç sıcaklığından yüksek olmalı.');const volume=p.tank.L*p.tank.W*p.tank.H*p.tank.fill/100,mass=volume*materialProperty(c,a,'rho');const n=24,dt=(b-a)/n;let energy=0,loss=0,peak=-Infinity;const curve=[];for(let i=0;i<=n;i++){const T=a+i*dt,pr=properties(c,T,['cp']),r=solveTank(p,c,T);if(r.incomplete)throw Error('Isıtma yükü için bütün yüzeyler hesaplanabilmeli.');const w=i===0||i===n?1:(i%2?4:2),sensible=mass*pr.cp*(b-a)/(hours*3600),power=sensible+r.total;energy+=w*pr.cp;loss+=w*r.total;peak=Math.max(peak,power);curve.push({T,time:hours*i/n,loss:r.total,sensible,power});}const energyKJ=mass*energy*dt/3,lossAvg=loss/(3*n),sensibleAvg=energyKJ/(hours*3600);return {start:a,target:b,hours,mass,volume,energyKWh:energyKJ/3600,sensibleAvg,lossAvg,totalAvg:sensibleAvg+lossAvg,peak:Math.max(0,peak),curve,method:'Doğrusal sıcaklık artışı; 24 aralık Simpson integrasyonu. Tank çeliği ısıl kütlesi dahil değil. Yüzey alanları dolulukla değişmez; geometri için tam yüzey kabulü.'};}
export function calculate(p){
 const cargos=p.cargos.filter(c=>c.enabled);if(!cargos.length)throw Error('En az bir kargo seçin.');
 const results=cargos.map(c=>{try{const r=solveTank(p,c);if(p.heating.enabled){try{r.heating=heating(p,c);}catch(e){r.heatingError=e.message;}}return r;}catch(e){return {id:c.id,name:c.name,error:e.message,rows:[],issues:[]};}});
 const valid=results.filter(r=>!r.error&&!r.incomplete);return {version:VERSION,created:new Date().toISOString(),results,worst:valid.length?valid.reduce((a,b)=>a.total>b.total?a:b):null,partial:valid.length!==results.length};
}

export function molassesThermal(T,drySolids){
 temperature(T);const K=T+273.15;
 if(!(drySolids>=16.2&&drySolids<=77.7)||K<293||K>353)throw Error('Melas bağıntısı: kuru madde %16,2–77,7 ve 293–353 K aralığı gerekli.');
 const rho=1100-.43*K+5.257*drySolids,lambda=(3062+15.83*K-63.40*drySolids)/10000;
 return {rho,lambda,beta:.43/rho,source:'Novoselov vd. (2022), Bioengineering 9(1),18, denklemler (4),(5). cp ve doğal taşınıma uygun ν ayrıca gerekli.'};
}
export function notesOilCheck(nu50,T,W,l){
 const nu=fuelViscosity(nu50,T),nuw=fuelViscosity(nu50,W);
 return 1.53*(Math.abs(T-W)/positive(l,'Karakteristik uzunluk'))**.25*nu**(-.08)*nuw**(-.17);
}
