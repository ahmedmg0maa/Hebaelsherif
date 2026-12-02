import { AsyncLocalStorage } from 'node:async_hooks'
import type { PressDatabase } from '../press/database'

export type HomeDatabase = PressDatabase

// The request scope is shared by the Worker entry and Vinext's RSC modules.
const symbol = Symbol.for('heba.home.database')
const scope = globalThis as typeof globalThis & { [symbol]?: AsyncLocalStorage<HomeDatabase | undefined> }
const context = scope[symbol] ??= new AsyncLocalStorage<HomeDatabase | undefined>()

export function withHomeDatabase<T>(db: HomeDatabase | undefined, fn: () => T) {
  return context.run(db, fn)
}

export function getHomeDatabase() {
  return context.getStore()
}
