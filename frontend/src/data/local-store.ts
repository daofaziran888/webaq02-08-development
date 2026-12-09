import type { EntryRow } from './types'

// 本地持久化：数据放在 localStorage 里，刷新、关掉再打开都还在。
const STORAGE_KEY = 'survey-field-desk:entries'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): Record<string, EntryRow[]> {
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        return JSON.parse(raw) as Record<string, EntryRow[]>
      } catch {
        // 落盘数据损坏：先回到空缓存，由 ensureSeeded 重新播种。
      }
    }
  }
  return {}
}

let cache: Record<string, EntryRow[]> | null = null

function current(): Record<string, EntryRow[]> {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

// 示例数据体量较大，且只在首次播种或重置模块时才用到，动态加载避免压进首屏包体。
let seedPromise: Promise<Record<string, EntryRow[]>> | null = null
function loadSeed(): Promise<Record<string, EntryRow[]>> {
  if (!seedPromise) {
    seedPromise = import('./seed').then((mod) => clone(mod.SEED_ROWS))
  }
  return seedPromise
}

/** 首次打开时播种示例数据；本机已有数据则原样保留，不会拉取种子包。 */
export function ensureSeeded(): Promise<boolean> {
  if (Object.keys(current()).length > 0) {
    return Promise.resolve(false)
  }
  return loadSeed().then((seed) => {
    cache = clone(seed)
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
    }
    return true
  })
}

// 应用启动即开始播种，但不阻塞首屏渲染；视图等待该 Promise 结束后再读数据。
const seeding: Promise<boolean> = ensureSeeded()

/** 视图在读取列表前等待播种结束（已有本机数据时立即 resolve）。 */
export function seedReady(): Promise<boolean> {
  return seeding
}

export function allRows(): Record<string, EntryRow[]> {
  return current()
}

export function listRows(key: string): EntryRow[] {
  return current()[key] ?? []
}

export function saveRows(key: string, rows: EntryRow[]): void {
  const next = { ...current(), [key]: rows }
  cache = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}

export async function resetRows(key: string): Promise<EntryRow[]> {
  const seed = await loadSeed()
  const rows = clone(seed[key] ?? [])
  saveRows(key, rows)
  return rows
}

export function storageKey(): string {
  return STORAGE_KEY
}
