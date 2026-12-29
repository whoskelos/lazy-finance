import { inject, type InjectionKey } from 'vue'

export function injectRequired<T>(key: InjectionKey<T>): T {
  const value = inject(key)
  if (value === undefined) throw new Error(`${key.description} has not been provided`)
  return value
}
