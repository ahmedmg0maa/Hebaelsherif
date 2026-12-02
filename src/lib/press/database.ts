import { AsyncLocalStorage } from 'node:async_hooks'

type BindValue = string | number | null | ArrayBuffer
export type D1Statement = {
  bind(...values: BindValue[]): D1Statement
  all<T>(): Promise<{ results: T[] }>
  first<T>(): Promise<T | null>
  run(): Promise<unknown>
}

export type PressDatabase = { prepare(sql: string): D1Statement }

// Vinext may load the Worker entry and the App Router in separate modules.
const key = Symbol.for('heba.press.database')
const shared = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<PressDatabase | undefined> }
const context = shared[key] ??= new AsyncLocalStorage<PressDatabase | undefined>()

export function withPressDatabase<T>(db: PressDatabase | undefined, callback: () => T): T {
  return context.run(db, callback)
}

export function getPressDatabase() {
  return context.getStore()
}
