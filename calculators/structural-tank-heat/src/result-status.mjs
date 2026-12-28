/* Explain completeness and assumptions without manufacturing an accuracy rating. */
export function assessResult(r){
 const rows=r?.rows||[],coverage=rows.length,groups=new Map();
 for(const issue of r?.issues||[]){
  if(!groups.has(issue.message))groups.set(issue.message,[]);
  groups.get(issue.message).push(issue.surface);
 }
 if(r?.error)groups.set(r.error,[]);
 const blockers=[...groups].map(([message,surfaces])=>({message,surfaces}));
 const complete=!!r&&!r.error&&!r.incomplete&&coverage===6&&Number.isFinite(r.total);
 if(!complete)return {complete:false,tone:'pending',label:coverage?`${coverage}/6 yüzey hesaplandı`:'Hesap için veri gerekli',coverage,blockers,
  use:'Tank toplamı henüz belirlenemiyor. Hesaplanan ara toplam yalnız çözülen yüzeyleri kapsar; tank ısıtma gücü olarak kullanılamaz.',
  basis:blockers.length?'Beklenen veri veya model koşulu aşağıda açıklanmıştır.':'Seçili kargo hesaba dahil edilmeli.'};
 const bound=!!r.radiationBound,mixed=!!r.boundHasGains;
 return {complete:true,tone:bound?'conditional':'complete',coverage,blockers:[],
  label:bound&&!mixed?'Ön boyutlandırma · Muhafazakâr ışınım':'Ön boyutlandırma hesabı',
  use:'6/6 yüzey çözüldü. Sonuç, tanımlı geometri ve model kabulleri altında ön boyutlandırmada kullanılabilir. Bağımsız deneysel doğrulama ve sayısal hata aralığı mevcut değildir.',
  basis:bound?(mixed?'Kargo emisivitesi bilinmediği için ε=1 kullanıldı. Isı kazanan yüzeyler de var; net tank kaybı için üst sınır olduğu söylenemez.':'Kargo emisivitesi bilinmediği için ε=1 kullanıldı. Çevre kargodan soğukken bu kabul, diğer model koşulları aynı kalmak üzere ışınım kaynaklı kaybı yüksek tarafta tutar. Bu, toplam hesabın hata yüzdesini belirlemez.'):'Seçilen hesap yolları ve gerekli malzeme girdileriyle bütün yüzeyler tamamlandı. Bu durum tek başına deneysel doğrulama anlamına gelmez.'};
}
