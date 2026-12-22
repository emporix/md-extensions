import type { AiTextGenerationResponse } from '@emporix/api-calls/next'

export interface AiTextRequest {
  id: string
  prompt: string
}

/** The generated text; the API echoes the request's id, which every request here sends. */
export interface AiTextResponse extends AiTextGenerationResponse {
  id: string
}
