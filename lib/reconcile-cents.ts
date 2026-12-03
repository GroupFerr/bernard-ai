/** Valores inteiros na mesma moeda e competência, previamente vinculados ao pedido. */
export function reconcileCents(due:number, paid:number) {
  if (![due,paid].every(value=>Number.isSafeInteger(value) && value>=0)) throw Error('INVALID_CENTS');
  const matched=Math.min(due,paid);
  return {matched,residual:due-matched,surplus:paid-matched};
}
