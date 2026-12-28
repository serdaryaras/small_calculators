"""Append bounded source tables. Run after generate_properties.py; no extra packages required."""
from pathlib import Path
import json, math
p=Path(__file__).resolve().parent.parent/'src/material-data.mjs'
text=p.read_text(encoding='utf-8');db=json.loads(text.split('export const MATERIAL_DATA=',1)[1].rstrip(';\n'))
F=lambda t:(t-32)*5/9
rho=[{'T':F(60+2*i),'value':v*16.01846337396}for i,v in enumerate([56,55.950,55.900,55.850,55.810,55.760,55.710,55.660,55.610,55.560,55.510,55.470,55.420,55.370,55.320,55.270,55.220,55.170,55.130,55.080,55.030,54.980,54.930])]
cp=[{'T':F(60+i),'value':v*4.1868}for i,v in enumerate([.486,.488,.491,.493,.495,.498,.500,.503,.505,.507,.510,.512,.514,.517,.519,.522,.524,.526,.529,.531,.534,.536,.538,.541,.543,.546])]
lam=[{'T':F(80+10*i),'value':(1.553-.01*i)*.1442278889}for i in range(22)]
mu=[{'T':F(70+5*i),'value':v*.001}for i,v in enumerate([37.070,33.530,30.380,27.580,25.080,22.850,20.850,19.050,17.440,15.990,14.680,13.500,12.430,11.460,10.580,9.785,9.058,8.396,7.792,7.240,6.735,6.272,5.848,5.458,5.100,4.770])]
def interp(rows,T,log=False):
 if T<rows[0]['T'] or T>rows[-1]['T']:return None
 for a,b in zip(rows,rows[1:]):
  if a['T']<=T<=b['T']:
   f=(T-a['T'])/(b['T']-a['T'])
   return math.exp(math.log(a['value'])+f*math.log(b['value']/a['value']))if log else a['value']+f*(b['value']-a['value'])
 return rows[-1]['value']
rows=[]
temperatures=sorted(set(range(16,144))|{r['T']for curve in [rho,cp,lam,mu]for r in curve})
for T in temperatures:
 r=interp(rho,T);m=interp(mu,T,True);slope=None
 if r:
  for a,b in zip(rho,rho[1:]):
   if a['T']<=T<=b['T']:slope=(b['value']-a['value'])/(b['T']-a['T']);break
 rows.append(dict(T=T,rho=r,cp=interp(cp,T),nu=m/r*1e6 if m and r else None,beta=-slope/r if slope else None,**{'lambda':interp(lam,T)}))
db['oleic']=dict(name='Oleik asit — NOAA OLA ticari %79–83 referansı',CAS='112-80-1',phaseMin=14,rows=rows,quality='Kaynak tabloları; ortak aralık 26,67–29,44 °C',source='NOAA CAMEO/CHRIS, OLEIC ACID (OLA), Haziran 1999, s.2 §§9.20–9.23. Birimler SI’ya çevrildi. ν=μ/ρ, β=−(dρ/dT)/ρ; her eğrinin kendi sıcaklık aralığı korunur. OLA §7.1 ticari %79–83 kaliteyi tanımlar; genel fatty acids karışımına genellenmez.',url='https://cameochemicals.noaa.gov/chris/OLA.pdf',sourceCurves={'rho':rho,'cp':cp,'lambda':lam,'mu':mu},phaseSource='NOAA CHRIS OLA s.1 §9.4: donma 14 °C; katı iletkenliği bilinmiyor.')
rows=[]
for T in range(20,80):
 K=T+273.15;r=1100-.43*K+5.257*77.7
 rows.append(dict(T=T,rho=r,cp=None,nu=None,beta=.43/r,**{'lambda':(3062+15.83*K-63.40*77.7)/10000}))
db['molasses777']=dict(name='Pancar melası — %77,7 kuru madde referansı',phaseMin=None,phase={'kind':'unknown','source':'Novoselov vd. 2022: faz başlangıcı ölçümü verilmemiştir.'},rows=rows,quality='Kısmi veri — cp ve uygun reoloji eksik',source='Novoselov vd. 2022, Bioengineering 9(1),18; %77,7 kuru madde, ρ/λ/β: denklemler (4),(5). cp veya Newtonyen ν uydurulmadı.',url='https://www.mdpi.com/2306-5354/9/1/18')
p.write_text(text.split('export const MATERIAL_DATA=',1)[0]+'export const MATERIAL_DATA='+json.dumps(db,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print('Source-bounded oleic acid and beet molasses reference tables generated.')
