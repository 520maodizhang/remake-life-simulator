import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import {
    configAtom,
    useGameReset,
    useGameState,
    useSetGameState,
    useStep,
    useSetStep,
    Step,
} from '@remake/hooks'
import type { Config } from '@remake/hooks'
import { talents } from '@remake/data'
import type { Talent } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import {
    overridesFromConfig,
    saveOverrides,
    clearOverrides,
    LIMITS,
} from '@/devConfig'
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
 *
 * 三条纪律：
 * 1. 数字输入只在失焦/回车时提交。边输边提交会把清空瞬间的 0 写进配置，
 *    属性点、可选天赋一旦被写成 0，界面就再也走不动了。
 * 2. 属性点与单项上限联动：4 项分不完点数时自动抬上限，否则「随机分配」
 *    点几次都卡在「还有剩余点数未分配」。
 * 3. 面板永远留一个「返回」：卡片滚动时表头吸顶，Esc 与齿轮本身也能关。
 */
const PASSWORD = '11408love'
const STORAGE_KEY = 'remake-dev-unlocked'

const GEAR_PATH =
    'M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm7.43-2.53a7.6 7.6 0 0 0 0-1.94l2.03-1.58a.5.5 0 0 0 .12-.62l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.68-.97l-.36-2.54a.5.5 0 0 0-.5-.43h-3.84a.5.5 0 0 0-.5.43l-.36 2.54c-.6.25-1.16.57-1.68.97l-2.39-.96a.5.5 0 0 0-.6.22L2.42 8.83a.5.5 0 0 0 .12.62l2.03 1.58a7.6 7.6 0 0 0 0 1.94l-2.03 1.58a.5.5 0 0 0-.12.62l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.52.4 1.08.72 1.68.97l.36 2.54c.04.25.25.43.5.43h3.84c.25 0 .46-.18.5-.43l.36-2.54c.6-.25 1.16-.57 1.68-.97l2.39.96c.21.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.62l-2.03-1.58z'

const PROP_KEYS = ['charm', 'intelligence', 'strength', 'money', 'spirit'] as const
type PropKey = (typeof PROP_KEYS)[number]

const STEP_LABEL: Record<Step, string> = {
    [Step.Idle]: '主界面',
    [Step.Mode]: '模式选择',
    [Step.Chara]: '名人角色',
    [Step.Pick]: '天赋抽取',
    [Step.Alloc]: '属性分配',
    [Step.Play]: '人生进行中',
    [Step.Summary]: '结算',
    [Step.Achv]: '成就',
    [Step.Codex]: '图鉴',
    [Step.Thanks]: '感谢',
}

interface NumProps {
    label: string
    value: number
    onCommit: (value: number) => void
    min?: number
    max?: number
    hint?: string
}

/**
 * 受控但有本地草稿的数字输入。
 * 输入过程中只改草稿，失焦或回车才写回配置；清空输入框不会变成 0。
 */
/**
 * 数字输入。
 *
 * 每敲一个合法数字就提交（而不是等失焦）——面板里点「返回」会直接卸载卡片，
 * 指望 blur 提交会把刚改的数一起带走。空串、负号这种打了一半的状态只留在
 * 草稿里，不写进配置；失焦时草稿作废，重新跟随配置里的真实值。
 *
 * draft === null 表示「没在编辑」，显示外部值；这样不需要用 effect 同步。
 */
function Num({ label, value, onCommit, min = 0, max = 9999, hint }: NumProps) {
    const [draft, setDraft] = useState<string | null>(null)

    const normalize = (raw: string) => {
        const n = Number(raw)
        if (raw.trim() === '' || !Number.isFinite(n)) return value
        return Math.min(max, Math.max(min, Math.round(n)))
    }

    return (
        <label className="dev-num">
            <span className="dev-num-label">
                {label}
                {hint && <em>{hint}</em>}
            </span>
            <input
                type="number"
                inputMode="numeric"
                value={draft ?? String(value)}
                min={min}
                max={max}
                onFocus={e => {
                    setDraft(String(value))
                    e.currentTarget.select()
                }}
                onChange={e => {
                    const raw = e.target.value
                    setDraft(raw)
                    const next = normalize(raw)
                    if (next !== value) onCommit(next)
                }}
                onBlur={() => setDraft(null)}
                onKeyDown={e => {
                    if (e.key === 'Enter') e.currentTarget.blur()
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
    const [notice, setNotice] = useState('')
    const [search, setSearch] = useState('')

    const config = useAtomValue(configAtom)
    const setConfig = useSetAtom(configAtom)
    const state = useGameState()
    const setState = useSetGameState()
    const step = useStep()
    const setStep = useSetStep()
    const resetGame = useGameReset()

    /** 写进 atom 并落盘：不落盘的话刷新就回到默认值 */
    const commitConfig = useCallback(
        (next: Config) => {
            setConfig(next)
            saveOverrides(overridesFromConfig(next))
        },
        [setConfig],
    )

    const patch = useCallback(
        (p: Partial<Config>) => {
            if (!config) return
            commitConfig({ ...config, ...p })
        },
        [config, commitConfig],
    )

    /** 属性点与单项上限联动：4 项 × 上限必须能装下全部点数 */
    const patchPoints = useCallback(
        (points: number) => {
            if (!config) return
            const need = Math.min(Math.ceil(points / 4), LIMITS.allocate[1])
            const allocate = Math.max(config.allocate, need)
            patch({ points, allocate })
            if (allocate !== config.allocate) {
                setNotice(
                    `单项上限已同步到 ${allocate}，否则 4 项最多只能分 ${config.allocate * 4} 点`,
                )
            } else setNotice('')
        },
        [config, patch],
    )

    const patchAllocate = useCallback(
        (allocate: number) => {
            if (!config) return
            patch({ allocate })
            const capacity = allocate * 4
            setNotice(
                config.points > capacity
                    ? `属性点 ${config.points} 超出 4 项 × ${allocate} = ${capacity}，随机分配会卡住，点下面「自动修正」`
                    : '',
            )
        },
        [config, patch],
    )

    const patchRate = useCallback(
        (grade: number, value: number) => {
            if (!config) return
            const base = new Map(config.pull.rate.base)
            base.set(grade, value)
            commitConfig({
                ...config,
                pull: { ...config.pull, rate: { ...config.pull.rate, base } },
            })
        },
        [config, commitConfig],
    )

    const rates = useMemo(() => {
        if (!config) return []
        const base = config.pull.rate.base
        const grades = [0, 1, 2, 3]
        const total = grades.reduce((s, g) => s + (base.get(g) ?? 0), 0)
        return grades.map(g => {
            const w = base.get(g) ?? 0
            return { grade: g, weight: w, pct: total > 0 ? (w / total) * 100 : 0 }
        })
    }, [config])

    const overflow = config ? config.points > config.allocate * 4 : false

    const fixOverflow = useCallback(() => {
        if (!config) return
        const allocate = Math.min(Math.ceil(config.points / 4), LIMITS.allocate[1])
        patch({ allocate })
        setNotice(`单项上限已抬到 ${allocate}，随机分配可以刚好分完`)
    }, [config, patch])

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

    /** Esc 一律先关面板：卡片滚很长时也有退路 */
    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open])

    const close = useCallback(() => {
        setOpen(false)
        setError('')
        setNotice('')
    }, [])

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

    /** 面板救急：本局原子全部清空并回到首页，任何卡死都能退出来 */
    const gotoHome = useCallback(() => {
        resetGame()
        setStep(Step.Idle)
        close()
    }, [resetGame, setStep, close])

    const gotoCelebrity = useCallback(() => {
        resetGame()
        patch({ mode: 1, features: 1 })
        setStep(Step.Mode)
        close()
    }, [resetGame, patch, setStep, close])

    return (
        <div className="dev">
            <button
                className="dev-gear"
                title="开发者模式（点击关闭）"
                aria-label="开发者模式"
                aria-expanded={open}
                onClick={() => (open ? close() : setOpen(true))}
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={GEAR_PATH} />
                </svg>
            </button>

            {open && !unlocked && (
                <div className="dev-mask" onClick={close}>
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
                                if (e.key === 'Escape') close()
                            }}
                        />
                        {error && <p className="dev-error">{error}</p>}
                        <div className="dev-row">
                            <button className="dev-btn" onClick={submit}>进入</button>
                            <button className="dev-btn ghost" onClick={close}>返回</button>
                        </div>
                    </div>
                </div>
            )}

            {open && unlocked && config && (
                <div className="dev-mask" onClick={close}>
                    <div className="dev-card dev-panel" onClick={e => e.stopPropagation()}>
                        <div className="dev-head">
                            <button className="dev-back" onClick={close}>
                                ← 返回
                            </button>
                            <h3>开发者面板</h3>
                            <span className="dev-where">{STEP_LABEL[step] ?? step}</span>
                        </div>

                        <section>
                            <h4>天赋抽取概率（权重，按比例归一）</h4>
                            <div className="dev-rates">
                                {rates.map(r => (
                                    <Num
                                        key={r.grade}
                                        label={`g${r.grade}`}
                                        value={r.weight}
                                        max={LIMITS.grade[1]}
                                        onCommit={v => patchRate(r.grade, v)}
                                        hint={`${r.pct.toFixed(1)}%`}
                                    />
                                ))}
                            </div>
                            <p className="dev-tip">
                                默认权重：0 级 889 / 1 级 100 / 2 级 10 / 3 级 1，即 88.9% 抽到灰色。
                                输入框改完按回车或点空白处生效。
                            </p>
                        </section>

                        <section>
                            <h4>开局参数</h4>
                            <div className="dev-grid">
                                <Num
                                    label="属性点"
                                    value={config.points}
                                    max={LIMITS.points[1]}
                                    onCommit={patchPoints}
                                />
                                <Num
                                    label="单项上限"
                                    value={config.allocate}
                                    min={1}
                                    max={LIMITS.allocate[1]}
                                    onCommit={patchAllocate}
                                />
                                <Num label="初始快乐" value={config.spirit} max={LIMITS.spirit[1]} onCommit={v => patch({ spirit: v })} />
                                <Num label="抽取个数" value={config.pull.count} min={1} max={LIMITS.pullCount[1]} onCommit={v => patch({ pull: { ...config.pull, count: v } })} />
                                <Num label="可选天赋" value={config.max} max={LIMITS.max[1]} onCommit={v => patch({ max: v, min: Math.min(config.min, v) })} />
                                <Num label="最少天赋" value={config.min} max={Math.min(config.max, LIMITS.min[1])} onCommit={v => patch({ min: Math.min(v, config.max) })} />
                                <Num label="可锁定" value={config.lock} max={LIMITS.lock[1]} onCommit={v => patch({ lock: v })} />
                                <Num label="功能解锁重开" value={config.features} max={LIMITS.features[1]} onCommit={v => patch({ features: v })} />
                                <Num label="名人模式门槛" value={config.mode} max={LIMITS.mode[1]} onCommit={v => patch({ mode: v })} hint="默认 10" />
                            </div>
                            {overflow && (
                                <div className="dev-alert">
                                    属性点 {config.points} &gt; 4 项 × 单项上限 {config.allocate} ={' '}
                                    {config.allocate * 4}，随机分配会卡在「还有剩余点数未分配」。
                                    <button className="dev-btn" onClick={fixOverflow}>自动修正</button>
                                </div>
                            )}
                            <div className="dev-row">
                                <button className="dev-btn" onClick={gotoCelebrity}>
                                    跳到名人模式（历史人物）
                                </button>
                            </div>
                            <p className="dev-tip">
                                名人模式不是被删了，是 `times &lt; mode` 时不显示选择界面；
                                默认要重开满 10 次才解锁。这个按钮会把门槛设成 1 并直接跳过去。
                            </p>
                            {notice && <p className="dev-notice">{notice}</p>}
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
                                                onCommit={v => patchProp(key, v)}
                                            />
                                        ))}
                                        <Num label="年龄" value={state.props.current.age} onCommit={v => patchProp('age', v)} />
                                        <Num
                                            label="生命"
                                            value={state.life}
                                            onCommit={v => setState(s => (s ? { ...s, life: v } : s))}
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

                        <section>
                            <h4>退不出来时用这里</h4>
                            <div className="dev-row">
                                <button className="dev-btn" onClick={gotoHome}>
                                    回到主界面（清空本局）
                                </button>
                                <button
                                    className="dev-btn ghost"
                                    onClick={() => {
                                        clearOverrides()
                                        window.location.reload()
                                    }}
                                >
                                    恢复默认并重载
                                </button>
                            </div>
                            <p className="dev-tip">
                                「恢复默认」会清掉这里存下的全部改动（概率、点数、门槛），刷新后回到原版数值。
                            </p>
                        </section>

                        {error && <p className="dev-error">{error}</p>}
                    </div>
                </div>
            )}
        </div>
    )
}

export default Dev
