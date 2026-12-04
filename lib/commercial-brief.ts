/** Roteiro interno de preparação. As contribuições são determinísticas e dependem dos dados do fundador. */
export function prepareCommercialBrief(input:{title:string;mode:string;supplier:string;source:string;category:string;description:string;image:string;cost:number|null;price:number|null}){
  const {title,mode,supplier,source,category,description,image,cost,price}=input;
  const margin=mode==='vendedor'&&price!==null&&cost!==null?price-cost:null;
  return [
    {owner:'Rex',work:'Coordenação',draft:'Preparar '+title+' na modalidade '+mode+' e encaminhar para revisão humana.'},
    {owner:'COM-01',work:'Fonte e fornecedor',draft:[source||'Solicitar fonte do produto.',supplier||'Solicitar identificação do fornecedor.'].join(' · ')},
    {owner:'Welington',work:'Enquadramento comercial',draft:(category||'Categoria pendente')+'. '+(mode==='afiliado'?'Conferir elegibilidade do anúncio, canal e regras de comissão.':'Confirmar categoria da plataforma, disponibilidade e condições de fornecimento.')},
    {owner:'Richard Louid',work:'Título e descrição propostos',draft:title+' — '+(description||'Preparar descrição após receber características comprovadas.')},
    {owner:'MKT-01',work:'Material criativo',draft:image?'Referência recebida: '+image+'. Conferir direitos antes de publicar.':'Solicitar imagem autorizada ou material próprio.'},
    {owner:'CAP-01',work:'Viabilidade',draft:margin===null?(mode==='afiliado'?'Aguardar taxa e atribuição para apurar comissão.':'Solicitar custo e preço para calcular margem.'):'Margem bruta unitária estimada em '+margin+' centavos, antes de frete, taxas e tributos.'}
  ];
}
