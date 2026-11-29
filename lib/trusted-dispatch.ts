import {createMandateController} from './mandate-controller.ts';
import type {TaskMandate} from './task-guardian.ts';
import type {ToolRequest} from './tool-authorization.ts';

export const pilotCapability = 'offer.inspect.v1';
export const pilotTool = 'read-authorized-offer';

// bind é reservado ao controlador. A superfície do agente é a função retornada.
export function createTrustedDispatch<T>(invoke:(request:ToolRequest)=>T) {
  const resolve = createMandateController([{id:pilotCapability,toolId:pilotTool}],invoke);
  return function bind(mandateId:string, mandate:TaskMandate) {
    const {agentId,taskId}=mandate;
    const guardian=resolve(mandateId,mandate);
    return function request(input:unknown) {
      if (typeof input!=='string' || input.length>256) throw new Error('INVALID_ACTION');
      const action=JSON.parse(input);
      if (!action || Object.keys(action).length!==2 || action.capability!==pilotCapability ||
          typeof action.arguments!=='object' || action.arguments===null || Array.isArray(action.arguments) ||
          Object.keys(action.arguments).length!==0) throw new Error('INVALID_ACTION');
      const bound={agentId,taskId,toolId:pilotTool,argumentsJson:'{}'};
      return guardian.execute(bound,guardian.authorize(pilotCapability,bound));
    };
  };
}
