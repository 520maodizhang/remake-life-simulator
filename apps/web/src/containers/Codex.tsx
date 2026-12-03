import { useMemo, useState } from 'react'
import { useGoHome, useProfile } from '@remake/hooks'
import { talents, type Talent } from '@remake/data'
import './Codex.css'

const GRADE_LABELS = ['普通', '稀有', '史诗', '传说']
type GradeFilter = -1 | Talent['grade']

interface Entry {
    talent: Talent
    unlocked: boolean
}

export default function Codex() {
    const goHome = useGoHome()
    const [profile] = useProfile()
    const [grade, setGrade] = useState<GradeFilter>(-1)
    const [query, setQuery] = useState('')
    const [onlyLocked, setOnlyLocked] = useState(false)

    const all = useMemo<Entry[]>(() => {
        const unlocked = profile.talents
        return Array.from(talents.values())
            .sort((a, b) => b.grade - a.grade || a.id - b.id)
            .map(talent => ({ talent, unlocked: unlocked.has(talent.id) }))
    }, [profile.talents])

    const counts = useMemo(() => {
        const c = [0, 0, 0, 0]
        const got = [0, 0, 0, 0]
        for (const { talent, unlocked } of all) {
            c[talent.grade] = (c[talent.grade] ?? 0) + 1
            if (unlocked) got[talent.grade] = (got[talent.grade] ?? 0) + 1
        }
        return { total: c, got }
    }, [all])

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        return all.filter(({ talent, unlocked }) => {
            if (grade !== -1 && talent.grade !== grade) return false
            if (onlyLocked && unlocked) return false
            if (!q) return true
            return (
                talent.name.toLowerCase().includes(q) ||
                talent.description.toLowerCase().includes(q)
            )
        })
    }, [all, grade, onlyLocked, query])

    const totalGot = all.filter(e => e.unlocked).length
    const percent = all.length ? ((totalGot / all.length) * 100).toFixed(1) : '0'

    return (
        <div className="screen codex">
            <div className="controls">
                <button className="primary" onClick={goHome}>返回</button>
            </div>

            <div className="section codex-stats">
                <div className="title">天赋图鉴</div>
                <div className="codex-progress">
                    <span>已解锁 <b className="font-mono">{totalGot}</b> / {all.length}</span>
                    <span className="rate font-mono">{percent}%</span>
                </div>
                <div className="grade-bars">
                    {[3, 2, 1, 0].map(g => (
                        <div className={`grade-bar grade-${g}`} key={g}>
                            <span className="bar-label">{GRADE_LABELS[g]}</span>
                            <span className="bar-track">
                                <span
                                    className="bar-fill"
                                    style={{
                                        width: counts.total[g]!
                                            ? `${(counts.got[g]! / counts.total[g]!) * 100}%`
                                            : '0%',
                                    }}
                                />
                            </span>
                            <span className="bar-num font-mono">{counts.got[g]}/{counts.total[g]}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="codex-filters">
                <input
                    className="codex-search"
                    type="search"
                    placeholder="搜索天赋名或描述…"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                />
                <div className="grade-tabs">
                    <button
                        className={grade === -1 ? 'chip active' : 'chip'}
                        onClick={() => setGrade(-1)}
                    >全部</button>
                    {([3, 2, 1, 0] as const).map(g => (
                        <button
                            key={g}
                            className={`chip grade-${g} ${grade === g ? 'active' : ''}`}
                            onClick={() => setGrade(g)}
                        >{GRADE_LABELS[g]}</button>
                    ))}
                </div>
                <button
                    className={`chip only-locked ${onlyLocked ? 'active' : ''}`}
                    onClick={() => setOnlyLocked(!onlyLocked)}
                >仅看未解锁</button>
            </div>

            <div className="section codex-list-wrap">
                <ul className="codex-list hide-scrollbar">
                    {filtered.map(({ talent, unlocked }) => (
                        <li
                            key={talent.id}
                            className={`codex-entry grade-${talent.grade} ${unlocked ? 'unlocked' : 'locked'}`}
                        >
                            <span className="codex-badge">{GRADE_LABELS[talent.grade]}</span>
                            <span className="codex-name">{talent.name}</span>
                            <span className="codex-desc">{talent.description}</span>
                            <span className="codex-state">{unlocked ? '✓' : '○'}</span>
                        </li>
                    ))}
                    {filtered.length === 0 && (
                        <li className="codex-empty">没有匹配的天赋</li>
                    )}
                </ul>
            </div>
        </div>
    )
}
