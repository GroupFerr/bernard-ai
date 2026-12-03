export function pilotStatus(state:string,reason:string|null,task:string){
  if(state==='review'){
    switch(task){
      case 'aprovada':return 'Oferta aceita pelo fundador';
      case 'recusada':return 'Oferta recusada pelo fundador';
      case 'aguarda_aceite':return 'Revisada · aguardando aceite do fundador';
      case 'em_revisao':return 'Em revisão humana';
      default:return 'Proposta para revisão humana';
    }
  }
  if(state==='queued')return 'Na fila';
  if(state==='cancelled'||reason==='human_stop')return 'Cancelado';
  if(reason==='factual_rejection')return 'Proposta bloqueada por divergência factual';
  if(reason==='provider_failure')return 'Falha no provedor local';
  if(reason==='reserved_inference')return 'Orçamento reservado · sem proposta validada';
  return 'Mandato bloqueado';
}
