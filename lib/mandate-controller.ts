import {createTaskGuardian, type AgentCapability, type TaskMandate} from './task-guardian.ts';
import type {ToolRequest} from './tool-authorization.ts';

// Uma instância por controlador confiável. Não expor resolve ao agente.
export function createMandateController<T>(registry: readonly AgentCapability[], invoke: (request: ToolRequest) => T) {
  const catalog = registry.map(({id,toolId}) => ({id,toolId}));
  const tasks = new Map<string,{signature:string; guardian:ReturnType<typeof createTaskGuardian<T>>}>();
  return function resolve(mandateId: string, mandate: TaskMandate) {
    if (!mandateId.trim() || !mandate.taskId.trim() || !mandate.agentId.trim() ||
        !Number.isSafeInteger(mandate.expiresAt) || !Number.isSafeInteger(mandate.maxCalls)) {
      throw new Error('INVALID_MANDATE');
    }
    const capabilities = [...new Set(mandate.capabilities)].sort();
    const signature = JSON.stringify([mandateId,mandate.agentId,mandate.maxCalls,mandate.expiresAt,capabilities]);
    const existing = tasks.get(mandate.taskId);
    if (existing) {
      if (existing.signature !== signature) throw new Error('MANDATE_CONFLICT');
      return existing.guardian;
    }
    const guardian = createTaskGuardian(catalog,{...mandate,capabilities},invoke);
    tasks.set(mandate.taskId,{signature,guardian});
    return guardian;
  };
}
