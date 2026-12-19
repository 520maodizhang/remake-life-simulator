import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import {
    configAtom,
    useGameReset,
    useGameState,
    useSetGameState,
    useStep,
    useSetStep,
    usePulledTalents,
    useSetPulledTalents,
    useSetPickedTalents,
    useTalentPuller,
    useCharaTalentOverrides,
    charaTalentOverridesAtom,
    effectiveCharaTalents,
    Step,
} from '@remake/hooks'
import type { Config } from '@remake/hooks'
import { talents, events, characters, careerName } from '@remake/data'
import type { Talent } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import {
    overridesFromConfig,
    saveOverrides,
    clearOverrides,
    saveCharaTalentOverrides,
    LIMITS,
} from '@/devConfig'
import { toastMsg } from '@/toast'
import './Dev.css'

/**
 * 开发者模式。
 *
 * 原版只在 `pnpm dev` 下读 URL 参数（?points=30&pull=20…），构建产物里
 * `dev` 是空对象，所以打包后的游戏没有任何调试入口。这里补一个运行时的：
 * 左上角齿轮 → 密码 → 面板。
 *
 * 改的东西分两类，规则不一样，面板底部写清楚了：
 * - **配置类**（概率、属性点、开局参数）：先改草稿，点「确定」才写进
 *   configAtom 并落盘。「取消」/关闭直接丢掉，改坏了不会污染存档。
 * - **本局类**（当前属性、生命、天赋池、抽取列表）：立即生效。它们改的是
 *   正在进行的这一局，看不到效果就没法调。
 *
 * 三条纪律：
 * 1. 数字输入每敲一个合法字符就提交到草稿；清空瞬间的空串不落盘。
 * 2. 属性点与单项上限联动：4 项分不完点数时自动抬上限。
 * 3. 面板永远有出口：表头「关闭」、底部「取消」、Esc、点遮罩都能退。
 */
const PASSWORD = '11408love'
const STORAGE_KEY = 'remake-dev-unlocked'

const GEAR_PATH =
    'M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm7.43-2.53a7.6 7.6 0 0 0 0-1.94l2.03-1.58a.5.5 0 0 0 .12-.62l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.68-.97l-.36-2.54a.5.5 0 0 0-.5-.43h-3.84a.5.5 0 0 0-.5.43l-.36 2.54c-.6.25-1.16.57-1.68.97l-2.39-.96a.5.5 0 0 0-.6.22L2.42 8.83a.5.5 0 0 0 .12.62l2.03 1.58a7.6 7.6 0 0 0 0 1.94l-2.03 1.58a.5.5 0 0 0-.12.62l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.52.4 1.08.72 1.68.97l.36 2.54c.04.25.25.43.5.43h3.84c.25 0 .46-.18.5-.43l.36-2.54c.6-.25 1.16-.57 1.68-.97l2.39.96c.21.08.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.62l-2.03-1.58z'

const PROP_KEYS = ['charm', 'intelligence', 'strength', 'money', 'spirit'] as const
type PropKey = (typeof PROP_KEYS)[number]

const GRADES = [0, 1, 2, 3] as const
const GRADE_NAME: Record<number, string> = { 0: '灰', 1: '绿', 2: '紫', 3: '金' }
/** 面板里按百分比编辑，落盘时放大成 0.01% 精度的整数权重 */
const PCT_SCALE = 100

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
    [Step.Guide]: '词条说明',
}

interface NumProps {
    label: string
    value: number
    onCommit: (value: number) => void
    min?: number
    max?: number
    /** 小数位，天赋概率这种要用 1 位 */
    precision?: number
    hint?: string
}

/**
 * 受控但有本地草稿的数字输入。
 *
 * 每敲一个合法数字就提交（而不是等失焦）——面板里点「确定/关闭」会直接
 * 卸载卡片，指望 blur 提交会把刚改的数一起带走。空串、负号这种打了一半的
 * 状态只留在草稿里，不写出去；失焦后草稿作废，重新跟随真实值。
 */
function Num({ label, value, onCommit, min = 0, max = 9999, precision = 0, hint }: NumProps) {
    const [draft, setDraft] = useState<string | null>(null)
    const scale = 10 ** precision

    const normalize = (raw: string) => {
        const n = Number(raw)
        if (raw.trim() === '' || !Number.isFinite(n)) return value
        return Math.min(max, Math.max(min, Math.round(n * scale) / scale))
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

/**
 * 事件条件里被 TLT?[id] / ATLT?[id] 引用过的天赋 = 某条剧情的前提。
 * 从数据自动推导而不是手写名单：新加线、改条件都会自动跟上。
 * 只在开发者面板里标注，天赋抽取/选择界面保持原样。
 */
const PREREQ_TALENTS = (() => {
    const ids = new Set<number>()
    const scan = (value: unknown): void => {
        if (typeof value === 'string') {
            for (const match of value.matchAll(/A?TLT\?\[([^\]]+)\]/g)) {
                for (const part of (match[1] ?? '').split(',')) {
                    const id = Number(part.trim())
                    if (Number.isFinite(id)) ids.add(id)
                }
            }
        } else if (Array.isArray(value)) {
            value.forEach(scan)
        } else if (value && typeof value === 'object') {
            Object.values(value).forEach(scan)
        }
    }
    for (const event of events.values()) scan(event)
    return ids
})()

interface BoardProps {
    ids: Talent['id'][]
    onToggle: (id: Talent['id']) => void
    title: string
    emptyText: string
    tip: string
    extra?: ReactNode
}

/** 天赋列表：搜索 + 点选。抽取列表和本局天赋池共用，只是数据源不同。 */
function TalentBoard({ ids, onToggle, title, emptyText, tip, extra }: BoardProps) {
    const [search, setSearch] = useState('')

    const hits = useMemo(() => {
        const q = search.trim().toLowerCase()
        const all = Array.from(talents.values())
        const hit = q
            ? all.filter(
                  t =>
                      String(t.id).includes(q) ||
                      t.name.toLowerCase().includes(q) ||
                      (t.description ?? '').toLowerCase().includes(q),
              )
            : all
        return hit.sort((a, b) => b.grade - a.grade || a.id - b.id)
    }, [search])
    /* 排序后的完整命中集：天赋池共 200 多条，列表自身可滚动，
     * 不再截断——截断会让人以为冷门词条不存在 */

    return (
        <section>
            <h4>
                {title}（{ids.length} 个）
                <em className="dev-legend">* = 剧情前提</em>
            </h4>
            <div className="dev-chips">
                {ids.map(id => {
                    const t = talents.get(id)
                    return (
                        <button
                            key={id}
                            className={`dev-chip grade-${t?.grade ?? 0}`}
                            onClick={() => onToggle(id)}
                            title="点击移除"
                        >
                            {t?.name ?? `#${id}`} <b>×</b>
                        </button>
                    )
                })}
                {ids.length === 0 && <span className="dev-empty">{emptyText}</span>}
            </div>
            {extra}
            <input
                className="dev-search"
                value={search}
                placeholder="筛选：天赋名称 / ID / 描述，例如 修仙、神秘、1048"
                onChange={e => setSearch(e.target.value)}
            />
            <ul className="dev-list">
                {hits.map(t => {
                    const on = ids.includes(t.id)
                    return (
                        <li
                            key={t.id}
                            className={`grade-${t.grade}${on ? ' on' : ''}`}
                            onClick={() => onToggle(t.id)}
                            title={
                                (on ? '点击移出' : '点击加入') +
                                (PREREQ_TALENTS.has(t.id) ? ' · 剧情前提天赋' : '')
                            }
                        >
                            <span className="name">
                                {t.name}
                                {PREREQ_TALENTS.has(t.id) && (
                                    <b className="dev-prereq" title="某些剧情的前提天赋"> *</b>
                                )}
                            </span>
                            <span className="desc">{t.description}</span>
                            <span className="mark">{on ? '已加入' : `#${t.id}`}</span>
                        </li>
                    )
                })}
                {hits.length === 0 && (
                    <li className="empty">没有匹配的天赋，换个词试试</li>
                )}
            </ul>
            <p className="dev-tip">
                {tip}
                {search.trim() ? `；共 ${hits.length} 条命中` : `；共 ${hits.length} 条`}
            </p>
        </section>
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

    const config = useAtomValue(configAtom)
    const setConfig = useSetAtom(configAtom)
    /** 配置草稿：面板里改的都是它，点「确定」才写回 atom 与 localStorage */
    const [draft, setDraft] = useState<Config | null>(null)

    const state = useGameState()
    const setState = useSetGameState()
    const step = useStep()
    const setStep = useSetStep()
    const resetGame = useGameReset()

    const pulled = usePulledTalents()
    const setPulled = useSetPulledTalents()
    const setPicked = useSetPickedTalents()
    const [, repull] = useTalentPuller()

    const atPick = step === Step.Pick
    /** 面板显示的配置：有草稿看草稿，没有就看真实配置 */
    const active = draft ?? config

    const openPanel = useCallback(() => {
        setDraft(config)
        setInput('')
        setError('')
        setNotice('')
        setOpen(true)
    }, [config])

    const cancel = useCallback(() => {
        setOpen(false)
        setDraft(null)
        setInput('')
        setError('')
        setNotice('')
    }, [])

    const dirty = useMemo(() => {
        if (!draft || !config) return false
        return (
            JSON.stringify(overridesFromConfig(draft)) !==
            JSON.stringify(overridesFromConfig(config))
        )
    }, [draft, config])

    /** 确定：草稿写进 atom 并落盘，面板关掉 */
    const confirm = useCallback(() => {
        if (draft && dirty) {
            setConfig(draft)
            saveOverrides(overridesFromConfig(draft))
            toastMsg('开发者设置已生效', 'dev-toast')
        }
        setOpen(false)
        setDraft(null)
        setError('')
        setNotice('')
    }, [draft, dirty, setConfig])

    /** 配置改动一律只进草稿 */
    const patch = useCallback((p: Partial<Config>) => {
        setDraft(d => (d ? { ...d, ...p } : d))
    }, [])

    /** 属性点与单项上限联动：4 项 × 上限必须能装下全部点数 */
    const patchPoints = useCallback(
        (points: number) => {
            if (!active) return
            const need = Math.min(Math.ceil(points / 4), LIMITS.allocate[1])
            const allocate = Math.max(active.allocate, need)
            patch({ points, allocate })
            setNotice(
                allocate !== active.allocate
                    ? `单项上限已同步到 ${allocate}，否则 4 项最多只能分 ${active.allocate * 4} 点`
                    : '',
            )
        },
        [active, patch],
    )

    const patchAllocate = useCallback(
        (allocate: number) => {
            if (!active) return
            patch({ allocate })
            const capacity = allocate * 4
            setNotice(
                active.points > capacity
                    ? `属性点 ${active.points} 超出 4 项 × ${allocate} = ${capacity}，随机分配会卡住，点下面「自动修正」`
                    : '',
            )
        },
        [active, patch],
    )

    /** 百分比写入：先归一，再放大成整数权重，避免浮点累积误差 */
    const writeRates = useCallback((pcts: number[]) => {
        const sum = pcts.reduce((s, v) => s + Math.max(0, v), 0)
        if (sum <= 0) return
        const base = new Map<number, number>()
        GRADES.forEach((g, i) => {
            base.set(g, Math.max(0, Math.round(((pcts[i] ?? 0) / sum) * 100 * PCT_SCALE)))
        })
        setDraft(d =>
            d ? { ...d, pull: { ...d.pull, rate: { ...d.pull.rate, base } } } : d,
        )
    }, [])

    const patchRate = useCallback(
        (grade: number, pct: number) => {
            if (!active) return
            const base = active.pull.rate.base as Map<number, number>
            const cur = GRADES.map(g => base.get(g) ?? 0)
            const others = GRADES.reduce<number>(
                (s, g) => (g === grade ? s : s + (base.get(g) ?? 0)),
                0,
            )
            const target = Math.min(100, Math.max(0, pct))
            const rest = Math.max(0, 100 - target)
            writeRates(
                GRADES.map((g, i) => {
                    if (g === grade) return target
                    const w = cur[i] ?? 0
                    return others > 0
                        ? (w / others) * rest
                        : rest / (GRADES.length - 1)
                }),
            )
        },
        [active, writeRates],
    )

    const rates = useMemo(() => {
        if (!active) return []
        const base = active.pull.rate.base as Map<number, number>
        const total = GRADES.reduce<number>((s, g) => s + (base.get(g) ?? 0), 0)
        return GRADES.map(g => {
            const weight = base.get(g) ?? 0
            return {
                grade: g,
                weight,
                /* 显示到 0.1%：不四舍五入的话会露出 72.07000000000001 这种尾巴 */
                pct: total > 0 ? Math.round((weight / total) * 1000) / 10 : 0,
            }
        })
    }, [active])

    const overflow = active ? active.points > active.allocate * 4 : false

    const fixOverflow = useCallback(() => {
        if (!active) return
        const allocate = Math.min(Math.ceil(active.points / 4), LIMITS.allocate[1])
        patch({ allocate })
        setNotice(`单项上限已抬到 ${allocate}，随机分配可以刚好分完`)
    }, [active, patch])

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

    /** Esc 一律先关面板（等于取消）：卡片滚很长时也有退路 */
    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') cancel()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, cancel])

    /* ---------------------------- 本局：立即生效 ---------------------------- */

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

    const togglePool = useCallback(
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

    /**
     * 抽取列表 = 抽取界面正在显示的那几个天赋。
     * 移出一个已勾选的天赋时，也要把它从「已选中」里删掉，否则会算进数量
     * 却找不到它，提交时判定错位。
     */
    const togglePulled = useCallback(
        (id: Talent['id']) => {
            setPulled(prev => {
                const cur = prev ?? []
                const has = cur.includes(id)
                const next = has ? cur.filter(x => x !== id) : [...cur, id]
                if (has) {
                    setPicked(p => {
                        if (!p.has(id)) return p
                        const n = new Set(p)
                        n.delete(id)
                        return n
                    })
                }
                return next
            })
        },
        [setPulled, setPicked],
    )

    /** 面板救急：本局原子全部清空并回到首页，任何卡死都能退出来 */
    const gotoHome = useCallback(() => {
        resetGame()
        setStep(Step.Idle)
        cancel()
    }, [resetGame, setStep, cancel])

    /** 名人天赋覆盖：选中角色后勾天赋，覆盖只存这张表，原版角色数据不动 */
    const overrides = useCharaTalentOverrides()
    const setOverridesAtom = useSetAtom(charaTalentOverridesAtom)
    const [charaId, setCharaId] = useState<number | null>(null)
    const charaTalents = useMemo(
        () => (charaId === null ? [] : effectiveCharaTalents(charaId, overrides)),
        [charaId, overrides],
    )
    const toggleCharaTalent = useCallback(
        (id: Talent['id']) => {
            if (charaId === null) return
            const cur = effectiveCharaTalents(charaId, overrides)
            const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
            // 写进覆盖表并落盘；原版 characters.get(id).talent 一个字不改
            const merged = { ...overrides, [charaId]: next }
            saveCharaTalentOverrides(merged)
            setOverridesAtom(merged)
            setNotice(`已覆盖「${characters.get(charaId)?.name ?? charaId}」的天赋`)
        },
        [charaId, overrides, setOverridesAtom],
    )
    const restoreChara = useCallback(() => {
        if (charaId === null) return
        const merged = { ...overrides }
        delete merged[charaId]
        saveCharaTalentOverrides(merged)
        setOverridesAtom(merged)
        setNotice(`「${characters.get(charaId)?.name ?? charaId}」已还原为原版天赋`)
    }, [charaId, overrides, setOverridesAtom])

    const gotoCelebrity = useCallback(() => {
        const base = draft ?? config
        if (!base) return
        const next: Config = { ...base, mode: 1, features: 1 }
        setConfig(next)
        saveOverrides(overridesFromConfig(next))
        resetGame()
        setStep(Step.Mode)
        setOpen(false)
        setDraft(null)
    }, [draft, config, setConfig, resetGame, setStep])

    const resetAll = useCallback(() => {
        clearOverrides()
        window.location.reload()
    }, [])

    return (
        <div className="dev">
            <button
                className="dev-gear"
                title="开发者模式"
                aria-label="开发者模式"
                aria-expanded={open}
                onClick={() => (open ? cancel() : openPanel())}
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={GEAR_PATH} />
                </svg>
            </button>

            {open && !unlocked && (
                <div className="dev-mask" onClick={cancel}>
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
                                if (e.key === 'Escape') cancel()
                            }}
                        />
                        {error && <p className="dev-error">{error}</p>}
                        <div className="dev-row">
                            <button className="dev-btn" onClick={submit}>进入</button>
                            <button className="dev-btn ghost" onClick={cancel}>返回</button>
                        </div>
                    </div>
                </div>
            )}

            {open && unlocked && active && (
                <div className="dev-mask" onClick={cancel}>
                    <div className="dev-card dev-panel" onClick={e => e.stopPropagation()}>
                        <div className="dev-head">
                            <button className="dev-back" onClick={cancel}>
                                ← 关闭
                            </button>
                            <h3>开发者面板</h3>
                            <span className="dev-where">{STEP_LABEL[step] ?? step}</span>
                        </div>

                        <section>
                            <h4>天赋抽取概率（直接填百分比，点确定生效）</h4>
                            <div className="dev-rates">
                                {rates.map(r => (
                                    <Num
                                        key={r.grade}
                                        label={`g${r.grade} ${GRADE_NAME[r.grade]}`}
                                        value={r.pct}
                                        precision={1}
                                        max={100}
                                        onCommit={v => patchRate(r.grade, v)}
                                        hint={`权重 ${r.weight}`}
                                    />
                                ))}
                            </div>
                            <div className="dev-row">
                                <button className="dev-btn ghost" onClick={() => writeRates([88.9, 10, 1, 0.1])}>
                                    原版分布
                                </button>
                                <button className="dev-btn ghost" onClick={() => writeRates([25, 25, 25, 25])}>
                                    四色均分
                                </button>
                                <button className="dev-btn ghost" onClick={() => writeRates([40, 35, 20, 5])}>
                                    少灰一点
                                </button>
                                <button className="dev-btn ghost" onClick={() => writeRates([0, 0, 0, 100])}>
                                    只出金
                                </button>
                            </div>
                            <p className="dev-tip">
                                四个框就是十连里各稀有度出现的百分比，合计按 100% 计。
                                改一项，其余三项按原比例补足剩下的百分比。
                            </p>
                        </section>

                        <section>
                            <h4>开局参数（点确定生效）</h4>
                            <div className="dev-grid">
                                <Num
                                    label="属性点"
                                    value={active.points}
                                    max={LIMITS.points[1]}
                                    onCommit={patchPoints}
                                />
                                <Num
                                    label="单项上限"
                                    value={active.allocate}
                                    min={1}
                                    max={LIMITS.allocate[1]}
                                    onCommit={patchAllocate}
                                />
                                <Num label="初始快乐" value={active.spirit} max={LIMITS.spirit[1]} onCommit={v => patch({ spirit: v })} />
                                <Num label="抽取个数" value={active.pull.count} min={1} max={LIMITS.pullCount[1]} onCommit={v => patch({ pull: { ...active.pull, count: v } })} />
                                <Num label="可选天赋" value={active.max} max={LIMITS.max[1]} onCommit={v => patch({ max: v, min: Math.min(active.min, v) })} />
                                <Num label="最少天赋" value={active.min} max={Math.min(active.max, LIMITS.min[1])} onCommit={v => patch({ min: Math.min(v, active.max) })} />
                                <Num label="可锁定" value={active.lock} max={LIMITS.lock[1]} onCommit={v => patch({ lock: v })} />
                                <Num label="功能解锁重开" value={active.features} max={LIMITS.features[1]} onCommit={v => patch({ features: v })} />
                                <Num label="名人模式门槛" value={active.mode} max={LIMITS.mode[1]} onCommit={v => patch({ mode: v })} hint="默认 10" />
                            </div>
                            {overflow && (
                                <div className="dev-alert">
                                    属性点 {active.points} &gt; 4 项 × 单项上限 {active.allocate} ={' '}
                                    {active.allocate * 4}，随机分配会卡在「还有剩余点数未分配」。
                                    <button className="dev-btn" onClick={fixOverflow}>自动修正</button>
                                </div>
                            )}
                            {notice && <p className="dev-notice">{notice}</p>}
                            <div className="dev-row">
                                <button className="dev-btn" onClick={gotoCelebrity}>
                                    跳到名人模式（历史人物）
                                </button>
                            </div>
                            <p className="dev-tip">
                                名人模式不是被删了，是重开次数 &lt; 名人模式门槛时不显示选择界面，
                                默认要重开满 10 次才解锁。这个按钮会把门槛设成 1 并直接跳过去。
                            </p>
                        </section>

                        <section>
                            <h4>名人天赋替换（调试职业线用）</h4>
                            <p className="dev-tip">
                                选一个历史人物，把他开局带的天赋换成你指定的组合，反复跑同一条线，
                                不用靠运气撞。原版人物数据一个字不改——覆盖只存一张独立的表，
                                点「还原原版」删掉这一条就回到他原来的天赋。
                            </p>
                            <div className="dev-row">
                                <select
                                    className="dev-select"
                                    value={charaId ?? ''}
                                    onChange={e => setCharaId(e.target.value === '' ? null : Number(e.target.value))}
                                >
                                    <option value="">— 选择历史人物 —</option>
                                    {Array.from(characters.values()).map(c => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}（原版 {c.talent.length} 个天赋）
                                        </option>
                                    ))}
                                </select>
                                <button
                                    className="dev-btn ghost"
                                    onClick={restoreChara}
                                    disabled={charaId === null || overrides[charaId] === undefined}
                                >
                                    还原原版
                                </button>
                            </div>
                            {charaId === null ? (
                                <p className="dev-empty">先选一个人物，再改他的天赋。</p>
                            ) : (
                                <>
                                    <p className="dev-notice">
                                        {overrides[charaId] === undefined
                                            ? `当前是原版天赋：${charaTalents.length} 个。改动后即为覆盖。`
                                            : `已被覆盖：${charaTalents.length} 个天赋（改什么都只影响这一人）。`}
                                    </p>
                                    <TalentBoard
                                        ids={charaTalents}
                                        onToggle={toggleCharaTalent}
                                        title={`「${characters.get(charaId)?.name}」开局天赋`}
                                        emptyText="天赋已清空——这一世不含任何天赋"
                                        tip="点一下加入、再点一下移出，改动立即存盘；进名人模式选此人开局即生效。"
                                    />
                                </>
                            )}
                        </section>

                        {atPick && (
                            <TalentBoard
                                ids={pulled ?? []}
                                onToggle={togglePulled}
                                title="本局抽取列表（立即生效）"
                                emptyText="还没抽，点下面的「抽一次」"
                                tip="抽取界面显示的就是这几个天赋；点一下加入、再点一下移出，改完界面立刻跟着变。"
                                extra={
                                    <div className="dev-row">
                                        <button className="dev-btn ghost" onClick={() => repull()}>
                                            重新抽一次
                                        </button>
                                        <button
                                            className="dev-btn ghost"
                                            onClick={() => {
                                                setPulled([])
                                                setPicked(new Set())
                                            }}
                                        >
                                            清空列表
                                        </button>
                                    </div>
                                }
                            />
                        )}

                        {state && (
                            <>
                                <section>
                                    <h4>
                                        当前属性（立即生效 · 第 {state.props.current.age} 岁，生命{' '}
                                        {state.life}）
                                    </h4>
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
                                    <h4>本局状态账本（只读 · F_ 命名变量）</h4>
                                    {state.flags.size > 0 ? (
                                        <div className="dev-grid">
                                            {Array.from(state.flags.entries())
                                                .sort(([a], [b]) => a.localeCompare(b))
                                                .map(([key, value]) => (
                                                    <div key={key} className="dev-empty" title={key}>
                                                        <code>{key}</code> = {value}
                                                        {key === 'F_CAREER' && (
                                                            <span> （{careerName(value)}）</span>
                                                        )}
                                                    </div>
                                                ))}
                                        </div>
                                    ) : (
                                        <p className="dev-empty">
                                            本局还没有状态变量。事件写入 <code>effect.flags</code>{' '}
                                            后，这里会显示累计值（如电竞夺冠的 <code>F_GLORY</code>）。
                                        </p>
                                    )}
                                    <p className="dev-tip">
                                        状态账本只在本局存在，重开清零；用于「有几次」这类累计判定，
                                        和只问「有没有触发过」的事件旗标不同。
                                    </p>
                                </section>

                                <TalentBoard
                                    ids={Array.from(state.talents)}
                                    onToggle={togglePool}
                                    title="本局天赋池（立即生效）"
                                    emptyText="还没有天赋，从下面挑"
                                    tip="这里改的是这一世的天赋；开局抽到的那批天赋在「天赋抽取」界面里改。"
                                />
                            </>
                        )}

                        {!state && !atPick && (
                            <section>
                                <h4>天赋选取</h4>
                                <p className="dev-tip">
                                    {step === Step.Alloc
                                        ? '属性分配页用的就是刚才抽到的那批天赋。想换的话先退回抽取界面，改完列表再「下一步」重算。'
                                        : '本局还没开始：抽取界面能改候选列表，进入游戏后能改属性、生命与天赋池。'}
                                </p>
                                {step === Step.Alloc && (
                                    <div className="dev-row">
                                        <button
                                            className="dev-btn"
                                            onClick={() => setStep(Step.Pick)}
                                        >
                                            回到天赋抽取界面
                                        </button>
                                    </div>
                                )}
                            </section>
                        )}

                        <section>
                            <h4>退不出来时用这里</h4>
                            <div className="dev-row">
                                <button className="dev-btn" onClick={gotoHome}>
                                    回到主界面（清空本局）
                                </button>
                                <button className="dev-btn ghost" onClick={resetAll}>
                                    恢复默认并重载
                                </button>
                            </div>
                            <p className="dev-tip">
                                「恢复默认」会清掉存下的全部设置（概率、点数、门槛），刷新后回到原版数值。
                            </p>
                        </section>

                        {error && <p className="dev-error">{error}</p>}

                        <div className="dev-foot">
                            <span className="dev-foot-tip">
                                {dirty ? '概率与开局参数有改动，点确定生效' : '概率与开局参数没有改动'}
                                <em>本局数值与天赋改了立即生效</em>
                            </span>
                            <button className="dev-btn ghost" onClick={cancel}>
                                取消
                            </button>
                            <button className="dev-btn" onClick={confirm}>
                                确定
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Dev
