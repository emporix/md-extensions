import { describe, expect, it } from 'vitest'
import { ApiClientError } from '../services/apiClient'
import {
  formatApiError,
  formatErrorPayloadMessage,
  isAbortError,
  isChatBadRequest,
  shouldFallbackToSyncChat,
  toServiceError,
} from './errorHelpers'

describe('formatErrorPayloadMessage', () => {
  it('returns trimmed plain string as-is', () => {
    expect(formatErrorPayloadMessage('Agent execution failed')).toBe(
      'Agent execution failed'
    )
  })

  it('parses JSON string payloads', () => {
    expect(
      formatErrorPayloadMessage('{"message":"Invalid request","details":[]}')
    ).toBe('Invalid request')
  })

  it('strips SSE data: prefix before parsing JSON', () => {
    expect(
      formatErrorPayloadMessage('data: {"message":"Stream error","details":[]}')
    ).toBe('Stream error')
  })

  it('parses pretty-printed JSON string payloads', () => {
    expect(
      formatErrorPayloadMessage(
        '{\n  "message": "Invalid request",\n  "details": []\n}'
      )
    ).toBe('Invalid request')
  })

  it('strips SSE data: prefix from multi-line JSON payloads', () => {
    expect(
      formatErrorPayloadMessage(
        'data: {\n  "message": "Stream error",\n  "details": []\n}'
      )
    ).toBe('Stream error')
  })

  it('extracts JSON blocks that start after non-JSON lines', () => {
    expect(
      formatErrorPayloadMessage(
        'event: error\n{\n  "message": "Nested failure",\n  "details": []\n}'
      )
    ).toBe('Nested failure')
  })

  it('joins primary message with detail messages', () => {
    expect(
      formatErrorPayloadMessage({
        message: 'Validation failed',
        details: [
          { message: 'Field is required', type: 'validation' },
          { message: 'Validation failed', type: 'validation' },
        ],
      })
    ).toBe('Validation failed: Field is required')
  })

  it('reads a provider message out of a stream error payload', () => {
    expect(
      formatErrorPayloadMessage(
        "Stream error: Error code: 404 - {'error': {'message': 'The model 'babbage-002' does not exist or you do not have access to it.', 'type': 'invalid_request_error', 'param': None, 'code': 'model_not_found'}}"
      )
    ).toBe(
      "The model 'babbage-002' does not exist or you do not have access to it."
    )
  })

  it('prefers a nested error message over the wrapper text', () => {
    expect(
      formatErrorPayloadMessage({
        message: 'Stream error',
        error: { message: 'Model missing', type: 'invalid_request_error' },
      })
    ).toBe('Model missing')
  })

  it('ignores disableable and force detail types', () => {
    expect(
      formatErrorPayloadMessage({
        message: 'Conflict',
        details: [
          { message: 'Agent already exists', type: 'disableable' },
          { message: 'Use force delete', type: 'force' },
        ],
      })
    ).toBe('Conflict')
  })
})

describe('formatApiError', () => {
  it('formats ApiClientError message with JSON payload extraction', () => {
    const err = new ApiClientError(
      '{"message":"Bad gateway","details":[]}',
      502
    )

    expect(formatApiError(err, 'Fallback')).toBe('Bad gateway')
  })

  it('falls back to ApiClientError message when not JSON', () => {
    const err = new ApiClientError('Request failed with status 500', 500)

    expect(formatApiError(err, 'Fallback')).toBe(
      'Request failed with status 500'
    )
  })

  it('formats plain Error message with JSON payload extraction', () => {
    const err = new Error('{"message":"Agent disabled","details":[]}')

    expect(formatApiError(err, 'Fallback')).toBe('Agent disabled')
  })

  it('returns fallback for unknown errors', () => {
    expect(formatApiError(null, 'Something went wrong')).toBe(
      'Something went wrong'
    )
  })
})

describe('isAbortError', () => {
  it('matches an abort error and ignores other failures', () => {
    const abortError = new Error('aborted')
    abortError.name = 'AbortError'

    expect(isAbortError(abortError)).toBe(true)
    expect(isAbortError({ name: 'AbortError' })).toBe(true)
    expect(isAbortError(new Error('failed'))).toBe(false)
    expect(isAbortError(null)).toBe(false)
  })
})

describe('isChatBadRequest', () => {
  it('matches an HTTP 400 from the API client and a stream error that reports 400', () => {
    expect(isChatBadRequest(new ApiClientError('bad', 400))).toBe(true)
    expect(isChatBadRequest(new ApiClientError('missing', 404))).toBe(false)
    expect(isChatBadRequest(new Error('bad'))).toBe(false)
    expect(
      isChatBadRequest(
        new Error(
          "Stream error: Error code: 400 - {'detail': 'Using tools with streaming is not supported by AWS models currently.'}"
        )
      )
    ).toBe(true)
    expect(
      isChatBadRequest(new Error('Stream error: Agent execution failed'))
    ).toBe(false)
  })
})

describe('shouldFallbackToSyncChat', () => {
  it('falls back only before any token or artifact arrives', () => {
    const badRequest = new Error('Stream error: Error code: 400')

    expect(shouldFallbackToSyncChat(badRequest, false)).toBe(true)
    expect(shouldFallbackToSyncChat(badRequest, true)).toBe(false)
    expect(shouldFallbackToSyncChat(new Error('failed'), false)).toBe(false)
    const aborted = new Error('stopped')
    aborted.name = 'AbortError'
    expect(shouldFallbackToSyncChat(aborted, false)).toBe(false)
  })
})

describe('toServiceError', () => {
  it('keeps an ApiClientError with its force and disableable flags', () => {
    const apiError = new ApiClientError('In use', 409, undefined, true, true)

    const result = toServiceError(apiError, 'Failed to patch tool')

    expect(result).toBe(apiError)
    expect(result).toMatchObject({ force: true, disableable: true })
  })

  it('keeps any other Error as it is', () => {
    const error = new Error('Network down')

    expect(toServiceError(error, 'Failed to patch tool')).toBe(error)
  })

  it('turns a value that is not an Error into an Error with the fallback message', () => {
    const result = toServiceError('boom', 'Failed to patch tool')

    expect(result).toBeInstanceOf(Error)
    expect(result.message).toBe('Failed to patch tool')
  })
})
