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
 * own text and writes it to the URL after a short pause. A URL commit of a
 * value the field wrote itself leaves the text alone, even an older one. Any
 * other change (Clear search, Back) replaces the text and drops a waiting write.
 */
export const useSearchInput = (
  search: string,
  onSearchChange: (value: string) => void,
  delayMs: number = SEARCH_URL_DELAY_MS
): SearchInputState => {
  const [text, setText] = useState(search)
  const onSearchChangeRef = useRef(onSearchChange)
  // Values this field wrote since the last commit of its latest write.
  const writtenRef = useRef<Set<string>>(new Set())
  const lastWrittenRef = useRef<string | null>(null)

  useEffect(() => {
    onSearchChangeRef.current = onSearchChange
  }, [onSearchChange])

  const writer = useMemo(
    () =>
      createDebouncedWriter<string>((value) => {
        writtenRef.current.add(value)
        lastWrittenRef.current = value
        onSearchChangeRef.current(value)
      }, delayMs),
    [delayMs]
  )

  useEffect(() => () => writer.cancel(), [writer])

  useEffect(() => {
    if (writtenRef.current.has(search)) {
      if (search === lastWrittenRef.current) {
        writtenRef.current = new Set([search])
      }
      return
    }
    writer.cancel()
    writtenRef.current = new Set()
    setText(search)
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
