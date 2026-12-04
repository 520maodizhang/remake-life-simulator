import { useCallback, useMemo, useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { configAtom, useGameState, useSetGameState, useSetStep, Step } from '@remake/hooks'
import type { Config } from '@remake/hooks'
import { talents } from '@remake/data'
import type { Talent } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import { overridesFromConfig, saveOverrides, clearOverrides } from '@/devConfig'
import './Dev.css'

/**
 * 开发者模式。
 *
 * 原版只在 `pnpm dev` 下读 URL 参数（?points=30&pull=20…），构建产物里
 * `dev` 是空对象，所以打包后的游戏没有任何调试入口。这里补一个运行时的：
 * 左上角齿轮 → 密码 → 面板，直接改 configAtom（抽取概率、属性点、门槛）
 * 和 gameStateAtom（当前数值、天赋池）。
 *
 * 因为改的是运行时 atom 而不是 import.meta.env，单文件产物里同样可用。
 */
const PASSWORD = '11408love'
const STORAGE_KEY = 'remake-dev-unlocked'

const GEAR_PATH =
    'M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm7.43-2.53a7.6 7.6 0 0 0 0-1.94l2.03-1.58a.5.5 0 0 0 .12-.62l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.68-.97l-.36-2.54a.5.5 0 0 0-.5-.43h-3.84a.5.5 0 0 0-.5.43l-.36 2.54c-.6.25-1.16.57-1.68.97l-2.39-.96a.5.5 0 0 0-.6.22L2.42 8.83a.5.5 0 0 0 .12.62l2.03 1.58a7.6 7.6 0 0 0 0 1.94l-2.03 1.58a.5.5 0 0 0-.12.62l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.52.4 1.08.72 1.68.97l.36 2.54c.04.25.25.43.5.43h3.84c.25 0 .46-.18.5-.43l.36-2.54c.6-.25 1.16-.57 1.68-.97l2.39.96c.21.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.62l-2.03-1.58z'

const PROP_KEYS = ['charm', 'intelligence', 'strength', 'money', 'spirit'] as const
type PropKey = (typeof PROP_KEYS)[number]

interface NumProps {
    label: string
    value: number
    onChange: (value: number) => void
    min?: number
    step?: number
    hint?: string
}

function Num({ label, value, onChange, min = 0, step = 1, hint }: NumProps) {
    return (
        <label className="dev-num">
            <span className="dev-num-label">
                {label}
                {hint && <em>{hint}</em>}
            </span>
            <input
                type="number"
                value={Number.isFinite(value) ? value : 0}
                min={min}
                step={step}
                onChange={e => {
                    const n = Number(e.target.value)
                    onChange(Number.isFinite(n) ? Math.max(min, n) : min)
                }}
            />
        </label>
    )
}

function useDevUnlocked() {
    const [unlocked, setUnlocked] = useState(() => {
        try {
            return sessionStorage.getItem(STORAGE_KEY) === '1'
        } catch {
            return false
        }
    })
    const unlock = useCallback(() => {
        try {
            sessionStorage.setItem(STORAGE_KEY, '1')
        } catch {
            /* 隐私模式下写不进去，只影响本次会话，不阻断 */
        }
        setUnlocked(true)
    }, [])
    return [unlocked, unlock] as const
}

export function Dev() {
    const [open, setOpen] = useState(false)
    const [unlocked, unlock] = useDevUnlocked()
    const [input, setInput] = useState('')
    const [error, setError] = useState('')
    const [search, setSearch] = useState('')

    const config = useAtomValue(configAtom)
    const setConfig = useSetAtom(configAtom)
    const state = useGameState()
    const setState = useSetGameState()
    const setStep = useSetStep()

    /** 写进 atom 并落盘：不落盘的话刷新就回到默认值 */
    const commit = useCallback(
        (next: Config) => {
            setConfig(next)
            saveOverrides(overridesFromConfig(next))
        },
        [setConfig],
    )

    const patch = useCallback(
        (p: Partial<Config>) => {
            if (!config) return
            commit({ ...config, ...p })
        },
        [config, commit],
    )

    const patchRate = useCallback(
        (grade: number, value: number) => {
            if (!config) return
            const base = new Map(config.pull.rate.base)
            base.set(grade, value)
            commit({
                ...config,
                pull: { ...config.pull, rate: { ...config.pull.rate, base } },
            })
        },
        [config, commit],
    )

    const rates = useMemo(() => {
        if (!config) return []
        const base = config.pull.rate.base
        const grades = [0, 1, 2, 3]
        const total = grades.reduce((s, g) => s + (base.get(g) ?? 0), 0) || 1
        return grades.map(g => {
            const w = base.get(g) ?? 0
            return { grade: g, weight: w, pct: (w / total) * 100 }
        })
    }, [config])

    const submit = useCallback(() => {
        if (input === PASSWORD) {
            unlock()
            setError('')
            setInput('')
            return
        }
        setError('密码不对')
        setInput('')
    }, [input, unlock])

    const patchProp = useCallback(
        (key: PropKey | 'age', value: number) => {
            setState(s =>
                s
                    ? { ...s, props: { ...s.props, current: { ...s.props.current, [key]: value } } }
                    : s,
            )
        },
        [setState],
    )

    const toggleTalent = useCallback(
        (id: Talent['id']) => {
            setState(s => {
                if (!s) return s
                const next = new Set(s.talents)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return { ...s, talents: next }
            })
        },
        [setState],
    )

    const addTalent = useCallback(() => {
        const q = search.trim()
        if (!q) return
        const byId = /^\d+$/.test(q) ? talents.get(Number(q) as Talent['id']) : undefined
        const hit =
            byId ??
            Array.from(talents.values()).find(t => t.name === q) ??
            Array.from(talents.values()).find(t => t.name.includes(q))
        if (!hit) {
            setError(`没找到天赋「${q}」`)
            return
        }
        setError('')
        setSearch('')
        setState(s => {
            if (!s) return s
            const next = new Set(s.talents)
            next.add(hit.id)
            return { ...s, talents: next }
        })
    }, [search, setState])

    const gotoCelebrity = useCallback(() => {
        patch({ mode: 1, features: 1 })
        setStep(Step.Mode)
        setOpen(false)
    }, [patch, setStep])

    return (
        <div className="dev">
            <button
                className="dev-gear"
                title="开发者模式"
                aria-label="开发者模式"
                onClick={() => setOpen(v => !v)}
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={GEAR_PATH} />
                </svg>
            </button>

            {open && !unlocked && (
                <div className="dev-mask" onClick={() => setOpen(false)}>
                    <div className="dev-card dev-auth" onClick={e => e.stopPropagation()}>
                        <h3>开发者模式</h3>
                        <input
                            type="password"
                            autoFocus
                            value={input}
                            placeholder="输入密码"
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') submit()
                                if (e.key === 'Escape') setOpen(false)
                            }}
                        />
                        {error && <p className="dev-error">{error}</p>}
                        <div className="dev-row">
                            <button className="dev-btn" onClick={submit}>进入</button>
                            <button className="dev-btn ghost" onClick={() => setOpen(false)}>取消</button>
                        </div>
                    </div>
                </div>
            )}

            {open && unlocked && config && (
                <div className="dev-mask" onClick={() => setOpen(false)}>
                    <div className="dev-card dev-panel" onClick={e => e.stopPropagation()}>
                        <div className="dev-head">
                            <h3>开发者面板</h3>
                            <div className="dev-row">
                                <button
                                    className="dev-btn ghost"
                                    onClick={() => {
                                        clearOverrides()
                                        window.location.reload()
                                    }}
                                >
                                    恢复默认
                                </button>
                                <button className="dev-btn ghost" onClick={() => setOpen(false)}>关闭</button>
                            </div>
                        </div>

                        <section>
                            <h4>天赋抽取概率（权重，按比例归一）</h4>
                            <div className="dev-rates">
                                {rates.map(r => (
                                    <Num
                                        key={r.grade}
                                        label={`g${r.grade}`}
                                        value={r.weight}
                                        onChange={v => patchRate(r.grade, v)}
                                        hint={`${r.pct.toFixed(1)}%`}
                                    />
                                ))}
                            </div>
                            <p className="dev-tip">
                                体力值：0 级 889 / 1 级 100 / 2 级 10 / 3 级 1，即 88.9% 抽到灰色。
                                把 g0 调到 500、g2 调到 50，十连里就能看到明显的紫。
                            </p>
                        </section>

                        <section>
                            <h4>开局参数</h4>
                            <div className="dev-grid">
                                <Num label="属性点" value={config.points} onChange={v => patch({ points: v })} />
                                <Num label="单项上限" value={config.allocate} onChange={v => patch({ allocate: v })} />
                                <Num label="初始快乐" value={config.spirit} onChange={v => patch({ spirit: v })} />
                                <Num label="抽取个数" value={config.pull.count} onChange={v => patch({ pull: { ...config.pull, count: v } })} />
                                <Num label="可选天赋" value={config.max} onChange={v => patch({ max: v })} />
                                <Num label="最少天赋" value={config.min} onChange={v => patch({ min: v })} />
                                <Num label="可锁定" value={config.lock} onChange={v => patch({ lock: v })} />
                                <Num label="功能解锁重开" value={config.features} onChange={v => patch({ features: v })} />
                                <Num label="名人模式门槛" value={config.mode} onChange={v => patch({ mode: v })} hint="默认 10" />
                            </div>
                            <div className="dev-row">
                                <button className="dev-btn" onClick={gotoCelebrity}>
                                    跳到名人模式（历史人物）
                                </button>
                            </div>
                            <p className="dev-tip">
                                名人模式不是被删了，是 `times &lt; mode` 时不显示选择界面；
                                默认要重开满 10 次才解锁。这个按钮会把门槛设成 1 并直接跳过去。
                            </p>
                        </section>

                        {state ? (
                            <>
                                <section>
                                    <h4>当前属性（第 {state.props.current.age} 岁，生命 {state.life}）</h4>
                                    <div className="dev-grid">
                                        {PROP_KEYS.map(key => (
                                            <Num
                                                key={key}
                                                label={properties[key]}
                                                value={state.props.current[key]}
                                                onChange={v => patchProp(key, v)}
                                            />
                                        ))}
                                        <Num label="年龄" value={state.props.current.age} onChange={v => patchProp('age', v)} />
                                        <Num
                                            label="生命"
                                            value={state.life}
                                            onChange={v => setState(s => (s ? { ...s, life: v } : s))}
                                        />
                                    </div>
                                </section>

                                <section>
                                    <h4>本局天赋池（{state.talents.size} 个）</h4>
                                    <div className="dev-chips">
                                        {Array.from(state.talents).map(id => {
                                            const t = talents.get(id)
                                            return (
                                                <button
                                                    key={id}
                                                    className={`dev-chip grade-${t?.grade ?? 0}`}
                                                    onClick={() => toggleTalent(id)}
                                                    title="点击移除"
                                                >
                                                    {t?.name ?? id} <b>×</b>
                                                </button>
                                            )
                                        })}
                                    </div>
                                    <div className="dev-row">
                                        <input
                                            className="dev-search"
                                            value={search}
                                            placeholder="ID 或名称，如 1048 / 神秘的小盒子"
                                            onChange={e => setSearch(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') addTalent()
                                            }}
                                        />
                                        <button className="dev-btn" onClick={addTalent}>加天赋</button>
                                    </div>
                                </section>
                            </>
                        ) : (
                            <p className="dev-tip">本局还没开始，属性与天赋池要等进入游戏后才会出现。</p>
                        )}

                        {error && <p className="dev-error">{error}</p>}
                    </div>
                </div>
            )}
        </div>
    )
}

export default Dev
