// memory.ts
import { JSONFilePreset } from 'lowdb/node'
import type { AIMessage } from '../types'
import { v4 as uuidv4 } from 'uuid'

export type MessageWithMetadata = AIMessage & {
  id: string
  createdAt: string
}

type Data = {
  messages: MessageWithMetadata[]
}

export const addMetadata = (message: AIMessage) => ({
  ...message,
  id: uuidv4(),
  createdAt: new Date().toISOString(),
})

// NEW: ensure content is always a string for all roles we store
function normalizeMessageForAPI(m: AIMessage): AIMessage {
  // Coerce null/undefined content to empty string
  const content = typeof m.content === 'string' ? m.content : ''

  // Tool messages must have string content and tool_call_id
  if (m.role === 'tool') {
    return {
      role: 'tool',
      tool_call_id: (m as any).tool_call_id, // preserve id
      content: content, // guaranteed string now
    } as AIMessage
  }

  // Assistant w/ tool_calls often comes with content=null → make it ''
  if (m.role === 'assistant') {
    return {
      ...m,
      content,
    }
  }

  // User/system/developer/etc → ensure string content
  return {
    ...m,
    content,
  }
}

export const removeMetadata = (message: MessageWithMetadata) => {
  const { id, createdAt, ...rest } = message
  return rest
}

const defaultData: Data = { messages: [] }

export const getDb = async () => {
  const db = await JSONFilePreset<Data>('db.json', defaultData)
  return db
}

export const addMessages = async (messages: AIMessage[]) => {
  const db = await getDb()
  const normalized = messages.map(normalizeMessageForAPI).map(addMetadata)
  db.data.messages.push(...normalized)
  await db.write()
}

export const getMessages = async () => {
  const db = await getDb()
  return db.data.messages.map(removeMetadata)
}

export const saveToolResponse = async (
  toolCallId: string,
  toolResponse: string
) => {
  // Double-safety: ensure a string content
  const content =
    typeof toolResponse === 'string'
      ? toolResponse
      : JSON.stringify(toolResponse)

  return addMessages([
    {
      role: 'tool',
      content,
      tool_call_id: toolCallId,
    } as AIMessage,
  ])
}
