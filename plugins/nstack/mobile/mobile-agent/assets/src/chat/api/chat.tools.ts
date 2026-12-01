import { tool } from "ai"
import { Schema } from "effect"
import { toolInput, turn } from "./chat.turn"

const time = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

export const remindLater = tool({
  description: "Set a reminder. At the given time, the assistant writes to the person about the subject. Use it when the person asks to be reminded.",
  inputSchema: toolInput(Schema.Struct({
    at: Schema.String.check(Schema.isPattern(time, { expected: "a time as 2030-01-31T09:00:00+01:00" }))
      .annotate({ description: "The time of the reminder, ISO 8601 with a time zone, for example 2030-01-31T09:00:00+01:00" }),
    about: Schema.NonEmptyString.annotate({ description: "The subject of the reminder in the words of the person, for example \"Call the bank\"" })
  })),
  contextSchema: turn<never>(),
  execute: async ({ at, about }, { context }) => {
    await context.remind(new Date(at), about)
    return { reminderAt: at, about }
  }
})

export const chatTools = { remindLater }
