import { useEffect, useCallback, useTransition } from 'react'
import { atom, useAtom } from 'jotai'
import { useConfigInject, useProfileInject, useRawProfile } from '@remake/hooks'
import { useUniqueInject, useUnique, useCharaTalentOverridesInject } from '@remake/hooks'
import { init, get, set } from '@/storage'
import { safeParse } from '@/storage/local'
import { config } from '@/config'
import { loadCharaTalentOverrides } from '@/devConfig'

const initedAtom = atom(false)

export const useInit = () => {
    const configInject = useConfigInject()
    const profileInject = useProfileInject()
    const uniqueInject = useUniqueInject()
    const charaTalentInject = useCharaTalentOverridesInject()
    const [inited, setInited] = useAtom(initedAtom)
    const loader = useCallback(async () => {
        if (inited) return
        configInject(config)
        // 名人天赋覆盖是开发者面板的调试存档，没进过面板时是空对象，
        // 行为与原来完全一致；改过之后刷新仍然保留。
        charaTalentInject(loadCharaTalentOverrides())
        await init()
        const profile = await get('profile')
        // 存档可能被手动改坏或来自旧版本：安全解析并回退到空档案，
        // 避免 JSON.parse 抛错让整个应用卡在载入中。
        const parsed = safeParse<Record<string, any>>(profile, {})
        profileInject({
            ...parsed,
            times: Number(parsed.times) || 0,
            achievements: new Set(
                Array.isArray(parsed.achievements) ? parsed.achievements : [],
            ),
            events: new Set(
                Array.isArray(parsed.events) ? parsed.events : [],
            ),
            talents: new Set(
                Array.isArray(parsed.talents) ? parsed.talents : [],
            ),
        })
        const unique = await get('unique')
        if (unique) {
            const parsedUnique = safeParse<Parameters<typeof uniqueInject>[0]>(
                unique,
                null as any,
            )
            if (parsedUnique) uniqueInject(parsedUnique)
        }
        setInited(true)
    }, [inited, configInject, profileInject, uniqueInject, charaTalentInject, setInited])
    return [inited, loader] as const
}

export const useWatcher = () => {
    const [profile] = useRawProfile()
    const unique = useUnique()
    const [inited] = useAtom(initedAtom)
    const [p, saveProfile] = useTransition()
    const [u, saveUnique] = useTransition()
    useEffect(() => {
        if (!inited || !profile) return
        const str = JSON.stringify({
            ...profile,
            times: profile.times,
            achievements: Array.from(profile.achievements),
            events: Array.from(profile.events),
            talents: Array.from(profile.talents),
        })
        saveProfile(async () => {
            await set('profile', str)
        })
    }, [inited, profile, saveProfile])
    useEffect(() => {
        if (!inited || !unique) return
        const str = JSON.stringify(unique)
        saveUnique(async () => {
            await set('unique', str)
        })
    }, [inited, unique, saveUnique])

    return p || u
}
