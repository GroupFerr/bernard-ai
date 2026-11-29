import {createToolBoundary, type ToolRequest} from './tool-authorization.ts';

export type AgentCapability = Readonly<{id: string; toolId: string}>;
export type TaskMandate = Readonly<{
  agentId: string;
  taskId: string;
  capabilities: readonly string[];
  maxCalls: number;
  expiresAt: number;
}>;

// O controlador cria uma instância por mandato, com registro e limites confiáveis.
// Somente execute é entregue ao executor. O saldo é comum às capacidades da tarefa.
export function createTaskGuardian<T>(registry: readonly AgentCapability[], mandate: TaskMandate,
                                      invoke: (request: ToolRequest) => T) {
  const {agentId, taskId, maxCalls, expiresAt} = mandate;
  if (!Number.isSafeInteger(maxCalls) || maxCalls < 0) throw new Error('INVALID_BUDGET');
  let remaining = maxCalls;
  const allowed = new Set(mandate.capabilities);
  const tools = new Map<string,string>();
  for (const {id, toolId} of registry) {
    if (!id || !toolId || tools.has(id)) throw new Error('INVALID_REGISTRY');
    tools.set(id,toolId);
  }
  const boundary = createToolBoundary((request: ToolRequest) => {
    if (remaining === 0) throw new Error('BUDGET_EXHAUSTED');
    remaining--;
    return invoke(request);
  });
  function authorize(capability: string, request: ToolRequest) {
    const bound = {...request};
    if (!allowed.has(capability) || !tools.has(capability) || tools.get(capability) !== bound.toolId ||
        agentId !== bound.agentId || taskId !== bound.taskId) throw new Error('CAPABILITY_DENIED');
    if (remaining === 0) throw new Error('BUDGET_EXHAUSTED');
    return boundary.issue(bound,expiresAt);
  }
  return {authorize, execute:boundary.execute, remainingCalls:()=>remaining};
}
