export const reportHeader='referencia;data;venda_brl;comissao_brl';
export const programs=['Mercado Livre','Hotmart','TikTok Shop','Shopee','Amazon'] as const;
export function parseAffiliateReport(text:string){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines.shift()!==reportHeader||!lines.length||lines.length>1000)throw Error('Confira o cabeçalho e use de 1 a 1.000 linhas por arquivo.');
 function cents(raw:string){
   if(!/^\d{1,9}([,.]\d{1,2})?$/.test(raw))throw Error('Valor em reais inválido.');
   const [whole,fraction='']=raw.split(/[,.]/);return Number(whole)*100+Number(fraction.padEnd(2,'0'));
 }
 return lines.map((line,i)=>{
   const parts=line.split(';').map(x=>x.trim());
   const [reference,date,gross,commission]=parts;
   if(parts.length!==4||!/^[-\w.]{1,100}$/.test(reference)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Confira a referência e a data da linha '+(i+2)+'.');
   return {reference,date,gross:cents(gross),commission:cents(commission)};
 });
}
