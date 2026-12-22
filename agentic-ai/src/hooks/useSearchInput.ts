import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createDebouncedWriter } from '../utils/debouncedWriter'

/** Pause in typing before the search text goes to the URL. */
export const SEARCH_URL_DELAY_MS = 250

export type SearchInputState = {
  readonly text: string
  readonly onTextChange: (value: string) => void
}

/**
 * The text of a list's search field. The router applies URL changes as
 * transitions, so a field bound straight to the URL shows the old value until
 * the change commits and loses what was typed meanwhile. The field keeps its
 * own text and writes it to the URL after a short pause. A URL change from
 * elsewhere (Clear search, Back) replaces the text unless a write is waiting.
 */
export const useSearchInput = (
  search: string,
  onSearchChange: (value: string) => void,
  delayMs: number = SEARCH_URL_DELAY_MS
): SearchInputState => {
  const [text, setText] = useState(search)
  const onSearchChangeRef = useRef(onSearchChange)

  useEffect(() => {
    onSearchChangeRef.current = onSearchChange
  }, [onSearchChange])

  const writer = useMemo(
    () =>
      createDebouncedWriter<string>(
        (value) => onSearchChangeRef.current(value),
        delayMs
      ),
    [delayMs]
  )

  useEffect(() => () => writer.cancel(), [writer])

  useEffect(() => {
    if (!writer.isPending()) {
      setText(search)
    }
  }, [search, writer])

  const onTextChange = useCallback(
    (value: string) => {
      setText(value)
      writer.schedule(value)
    },
    [writer]
  )

  return { text, onTextChange }
}
