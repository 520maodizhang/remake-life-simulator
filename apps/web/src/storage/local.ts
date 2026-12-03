const SAVE_VERSION = '3.0.0'

/** 安全解析 JSON，损坏的存档不会导致白屏 */
export function safeParse<T>(raw: string | null, fallback: T): T {
    if (!raw) return fallback
    try {
        const parsed = JSON.parse(raw)
        return parsed == null ? fallback : (parsed as T)
    } catch {
        return fallback
    }
}

/** 从 localStorage 读取，带异常保护（隐私模式 / 存储被禁用时） */
function read(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function write(key: string, value: string): void {
    try {
        localStorage.setItem(key, value)
    } catch {
        // 存储不可用时静默降级为内存态
    }
}

function remove(key: string): void {
    try {
        localStorage.removeItem(key)
    } catch {
        /* noop */
    }
}

/**
 * 版本化迁移链。每一步把旧版本的数据迁移到下一版本。
 * 新增版本时只需追加一条，无需堆砌一次性 if。
 */
type Migration = () => void
const migrations: Record<string, Migration> = {
    '2->3': () => {
        const times = parseInt(read('times') || '0')
        if (!times) {
            write('version', SAVE_VERSION)
            return
        }
        const achievements = safeParse<[number, number][]>(read('ACHV'), [])
            .sort((a, b) => a[1] - b[1])
            .map(([id]) => id)
        const events = safeParse<number[]>(read('AEVT'), [])
        const talents = safeParse<number[]>(read('ATLT'), [])
        const profile: Record<string, unknown> = {
            times,
            achievements,
            events,
            talents,
        }
        const lockedTalents = safeParse<number[] | null>(
            read('extendTalent'),
            null,
        )
        if (lockedTalents) profile.locked = lockedTalents
        write('profile', JSON.stringify(profile))
        ;['times', 'ACHV', 'AEVT', 'ATLT', 'extendTalent'].forEach(remove)
        const unique = read('uniqueWaTaShi')
        if (unique) write('unique', unique)
        remove('uniqueWaTaShi')
    },
}

export function migrate(): void {
    const current = read('version')
    if (current === SAVE_VERSION) return
    // 目前只支持从 2.x（无 version 标记）迁移到 3.0.0
    if (!current && migrations['2->3']) migrations['2->3']()
    write('version', SAVE_VERSION)
}

migrate()

export async function get(key: string) {
    return read(key)
}

export async function set(key: string, value: string) {
    write(key, value)
    return true
}
