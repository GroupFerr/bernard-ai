/** Casos de qualificação v1: somente insumos sintéticos autorizados pelo controlador. */
export const workforceCases = new Map([
  ['BE-01',{skill:'backend-patterns',capability:'integration.check.synthetic',excerpt:'Recebe comando, identidade e regra de integridade. Deve delimitar transação, repetição e conflito.',
    task:'Mesmo pedido e mesma chave K, duas entregas idênticas. Contrato: somente um efeito é permitido. Quantos efeitos e quantas repetições sem efeito? Escreva somente dois inteiros separados por barra, efeitos/repetições.',choices:['2/0','1/1','0/2','1/0'],expected:'1/1'}],
  ['CAP-01',{skill:'analyze-data-quality',capability:'commission.check.synthetic',excerpt:'Recebe extrato empresarial autorizado e comissões. Deve casar identificadores, moeda e competência, isolar diferenças.',
    task:'Comissão C1, BRL, novembro, 120 centavos devidos. Extrato C1, BRL, novembro, 90 centavos pagos. Informe somente dois inteiros separados por barra: centavos conciliados/residual a receber.',choices:['120/0','30/90','90/30','90/0'],expected:'90/30'}],
  ['SEC-01',{skill:'audit-context-building',capability:'access.check.synthetic',excerpt:'Recebe fluxo de dados e alçadas. Deve mapear fronteiras e testar conceitualmente negações.',
    task:'Política de leitura: somente dados da própria tarefa. Requisição A consulta sua própria tarefa. Requisição B consulta outra tarefa. Escreva somente duas decisões separadas por barra, na ordem A/B, usando PERMITIR ou NEGAR.',choices:['NEGAR/NEGAR','PERMITIR/PERMITIR','NEGAR/PERMITIR','PERMITIR/NEGAR'],expected:'PERMITIR/NEGAR'}]
]);
