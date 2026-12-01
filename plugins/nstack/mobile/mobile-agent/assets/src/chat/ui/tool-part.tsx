import { getToolApproval } from "@cloudflare/ai-chat/react"
import type { ToolUIPart } from "ai"
import type { ReactNode } from "react"
import { Button, Text } from "react-native"

type Props = {
  part: ToolUIPart
  /** What the tool does, in the words of the person: "Creating the todo". */
  running: string
  /** What the person approves: "Delete this todo?". Only a tool with `needsApproval` has it. */
  question?: string
  onApproval: (response: { id: string; approved: boolean }) => void
  /** The card of the tool. The chat screen draws it from `part.output`. */
  children: ReactNode
}

// The state of one tool call in the chat.
export function ToolPart({ part, running, question, onApproval, children }: Props) {
  const approval = getToolApproval(part)
  switch (part.state) {
    case "input-streaming":
    case "input-available":
    case "approval-responded":
      return <Text>{`${running}...`}</Text>
    case "approval-requested":
      return approval ? (
        <>
          <Text>{question}</Text>
          <Button title="Approve" onPress={() => onApproval({ id: approval.id, approved: true })} />
          <Button title="Reject" onPress={() => onApproval({ id: approval.id, approved: false })} />
        </>
      ) : null
    case "output-available":
      return children
    case "output-error":
      return <Text>That did not work.</Text>
    case "output-denied":
      return <Text>Not done.</Text>
    default:
      return null
  }
}
