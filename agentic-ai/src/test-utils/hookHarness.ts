/**
 * A small synchronous stand-in for React's state, effect, memo, callback and
 * ref hooks. Vitest runs in a node environment without a DOM: mock 'react'
 * with `hooks`, then drive a hook with `renderHook`. The real hook runs, its
 * effects fire after each render, and a state change re-renders.
 */
type EffectSlot = {
  deps?: readonly unknown[]
  cleanup?: void | (() => void)
}
const store = {
  slots: [] as unknown[],
  index: 0,
  dirty: false,
  effects: [] as Array<() => void>,
}

const depsChanged = (
  previous: readonly unknown[] | undefined,
  next: readonly unknown[] | undefined
): boolean =>
  !previous ||
  !next ||
  previous.length !== next.length ||
  previous.some((value, i) => !Object.is(value, next[i]))

export const hooks = {
  useState<T>(initial: T | (() => T)) {
    const i = store.index++
    if (!(i in store.slots)) {
      store.slots[i] =
        typeof initial === 'function' ? (initial as () => T)() : initial
    }
    const setValue = (value: T | ((previous: T) => T)) => {
      const previous = store.slots[i] as T
      const next =
        typeof value === 'function'
          ? (value as (previous: T) => T)(previous)
          : value
      if (!Object.is(previous, next)) {
        store.slots[i] = next
        store.dirty = true
      }
    }
    return [store.slots[i] as T, setValue] as const
  },
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]) {
    const i = store.index++
    const previous = store.slots[i] as EffectSlot | undefined
    if (!previous || depsChanged(previous.deps, deps)) {
      const slot: EffectSlot = { deps }
      store.slots[i] = slot
      store.effects.push(() => {
        previous?.cleanup?.()
        slot.cleanup = effect()
      })
    }
  },
  useCallback<T>(callback: T): T {
    store.index++
    return callback
  },
  useMemo<T>(factory: () => T, deps?: readonly unknown[]): T {
    const i = store.index++
    const previous = store.slots[i] as
      | { value: T; deps?: readonly unknown[] }
      | undefined
    if (!previous || depsChanged(previous.deps, deps)) {
      store.slots[i] = { value: factory(), deps }
    }
    return (store.slots[i] as { value: T }).value
  },
  useRef<T>(initial: T) {
    const i = store.index++
    if (!(i in store.slots)) {
      store.slots[i] = { current: initial }
    }
    return store.slots[i] as { current: T }
  },
}

export const renderHook = <P, R>(hook: (props: P) => R, initialProps: P) => {
  store.slots = []
  let props = initialProps
  const result = { current: undefined as R }
  const render = () => {
    for (let pass = 0; pass < 25; pass += 1) {
      store.index = 0
      store.dirty = false
      store.effects = []
      result.current = hook(props)
      const effects = store.effects
      effects.forEach((run) => run())
      if (!store.dirty) {
        return
      }
    }
    throw new Error('The hook kept updating its state')
  }
  render()
  return {
    result,
    rerender: (nextProps: P = props) => {
      props = nextProps
      render()
    },
  }
}
