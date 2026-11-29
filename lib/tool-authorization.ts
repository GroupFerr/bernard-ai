export type ToolRequest = Readonly<{
  agentId: string;
  taskId: string;
  toolId: string;
  argumentsJson: string;
}>;

type Grant = ToolRequest & {expiresAt: number};

// A autoridade pertence ao processo que cria a fronteira. Ao executor,
// entregar apenas execute; a emissão fica com o controlador confiável.
export function createToolBoundary<T>(invoke: (request: ToolRequest) => T) {
  const grants = new WeakMap<object, Grant>();

  function issue(request: ToolRequest, expiresAt: number): object {
    const {agentId, taskId, toolId, argumentsJson} = request;
    if (![agentId, taskId, toolId].every(id => typeof id === 'string' && id.trim()) ||
        typeof argumentsJson !== 'string' || !Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) {
      throw new Error('INVALID_GRANT');
    }
    JSON.parse(argumentsJson);
    const token = Object.freeze({});
    grants.set(token, {agentId, taskId, toolId, argumentsJson, expiresAt});
    return token;
  }

  function execute(request: ToolRequest, token?: object): T {
    const grant = token && grants.get(token);
    if (!grant || grant.expiresAt <= Date.now() || grant.agentId !== request.agentId ||
        grant.taskId !== request.taskId || grant.toolId !== request.toolId ||
        grant.argumentsJson !== request.argumentsJson) {
      throw new Error('TOOL_ACCESS_DENIED');
    }
    // Consome antes de invocar, inclusive se a ferramenta falhar ou reentrar.
    grants.delete(token!);
    const {agentId, taskId, toolId, argumentsJson} = grant;
    return invoke(Object.freeze({agentId, taskId, toolId, argumentsJson}));
  }

  return {issue, execute};
}
