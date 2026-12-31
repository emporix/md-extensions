export type DebouncedWriter<T> = {
  /** Writes the value once no newer value came within the delay. */
  readonly schedule: (value: T) => void
  /** Drops a waiting write. */
  readonly cancel: () => void
  /** Whether a write is still waiting. */
  readonly isPending: () => boolean
}

/** Calls `write` with the last scheduled value after a pause of `delayMs`. */
export const createDebouncedWriter = <T>(
  write: (value: T) => void,
  delayMs: number
): DebouncedWriter<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }
  return {
    schedule: (value) => {
      cancel()
      timer = setTimeout(() => {
        timer = undefined
        write(value)
      }, delayMs)
    },
    cancel,
    isPending: () => timer !== undefined,
  }
}
