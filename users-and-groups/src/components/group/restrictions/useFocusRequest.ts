import { useCallback, useEffect, useState } from 'react'

/** Moves the keyboard focus to an element once it is rendered. */
export const useFocusRequest = () => {
  const [request, setRequest] = useState<{ id: string }>()

  useEffect(() => {
    if (request) document.getElementById(request.id)?.focus()
  }, [request])

  return useCallback((id: string) => setRequest({ id }), [])
}
