import { createAI } from "agents/models/ai-sdk"

// The one module that names the model. `CHAT_MODEL` is an id of the AI Gateway catalog.
export const chatModel = (env: Env) =>
  createAI({ binding: env.AI, id: env.AI_GATEWAY_ID })(env.CHAT_MODEL, { reasoningEffort: env.CHAT_MODEL_EFFORT })
