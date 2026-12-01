import { tool } from "ai"
import { z } from "zod"
import { turn } from "./chat.turn"

export const remindLater = tool({
  description: "Set a reminder. At the given time, the assistant writes to the person about the subject. Use it when the person asks to be reminded.",
  inputSchema: z.object({
    at: z.iso.datetime({ offset: true }).describe("The time of the reminder, ISO 8601 with a time zone, for example 2030-01-31T09:00:00+01:00"),
    about: z.string().min(1).describe("The subject of the reminder in the words of the person, for example \"Call the bank\"")
  }),
  contextSchema: turn<never>(),
  execute: async ({ at, about }, { context }) => {
    await context.remind(new Date(at), about)
    return { reminderAt: at, about }
  }
})

export const chatTools = { remindLater }
