export const modes=['Venda própria','Dropshipping','Afiliado'];
export const fields=['Demanda','Tendência','Concorrência','Vendedor','Reputação','Preço em reais','Elegibilidade','Comissão','Potencial','Riscos','Estratégia','Categoria','Descrição','Imagem original autorizada','Ficha técnica','Atributos obrigatórios','Custos em reais'] as const;
export const measures=['Investimento em reais','Impressões','Cliques','Leads','Conversões','Receita atribuída em reais'] as const;
export type Metrics=Record<string,number|null>;
export function indicators(rows:Metrics[]){
 const sums=measures.map(k=>rows.length&&rows.every(r=>typeof r[k]==='number')?rows.reduce((s,r)=>s+Number(r[k]),0):null);
 const [spend,impressions,clicks,,conversions,revenue]=sums;
 const rate=(n:number|null,d:number|null,k=1)=>n!==null&&d!==null&&d>0?n/d*k:null;
 return Object.fromEntries([...measures.map((k,i)=>[k,sums[i]]),['CTR (%)',rate(clicks,impressions,100)],['CPC (R$)',rate(spend,clicks)],['CPM (R$)',rate(spend,impressions,1000)],['CPA (R$)',rate(spend,conversions)],['ROAS',rate(revenue,spend)]]) as Metrics;
}
