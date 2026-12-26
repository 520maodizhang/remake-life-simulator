import { useState, useRef, useCallback, useMemo } from 'react'
import { useLayoutEffect, useEffect } from 'react'
import { useNext, useGotoSummary, type Log } from '@remake/hooks'
import { useJudge } from '@/hooks/judge'
import { achievements, events, talents, resolveHoneymoonText } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import { AutoInterval, RevealInterval } from '@/config'
import { advanceReveal, hasPendingLines } from '@/hooks/reveal'
import { format } from '@remake/vitex'
import { toastAchvs } from '@/toast/Achv'
import './Play.css'

const year = new Date().getFullYear()

/** 拍平后的一行日志：天赋触发、事件、成就都是平级的一行 */
interface LogLine {
    grade: number
    tag?: string
    name?: string
    description?: string
    text?: string
    achievementId?: number
}

export function buildLines(log: Log, index: number): LogLine[] {
    const lines: LogLine[] = []
    for (const id of log.talents) {
        const t = talents.get(id)!
        lines.push({
            grade: t.grade,
            tag: '天赋',
            name: t.name,
            description: t.description,
        })
    }
    // 概率/关系判定说明只留在引擎 notes 里给测试和开发者用。
    // 玩家日志照原版：只有事件文字、天赋、成就，不显示判定过程。
    const last = log.events.length - 1
    log.events.forEach((id, i) => {
        let { event, postEvent, grade, format: f } = events.get(id)!
        if (f) {
            const g = (key: string) => ({ CurrentYear: year + index })[key]
            event = format(event, g)
            if (i === last && postEvent) postEvent = format(postEvent, g)
        }
        const gender = log.gender ?? 'other'
        event = resolveHoneymoonText(event, gender, id, log.age)
        if (i === last && postEvent) postEvent = resolveHoneymoonText(postEvent, gender, id, log.age)
        lines.push({ grade, text: event })
        if (i === last && postEvent) lines.push({ grade, text: postEvent })
    })
    for (const id of log.achievements) {
        const a = achievements.get(id)!
        lines.push({
            grade: a.grade,
            tag: '成就',
            name: a.name,
            description: a.description,
            achievementId: id,
        })
    }
    return lines
}

export function LogView({ log, index, shown }: { log: Log; index: number; shown?: number }) {
    const lines = buildLines(log, index)
    const visible = shown === undefined ? lines : lines.slice(0, shown)
    return (
        <>
            {visible.map((line, i) => (
                <li className={`log grade-${line.grade}`} key={`${index}-${i}`}>
                    <span className="age font-mono">
                        {i === 0 ? `${log.age}岁` : ''}
                    </span>
                    <span className="line-content">
                        {line.tag && <span className="tag">{line.tag}</span>}
                        {line.name && <span className="name">{line.name}</span>}
                        {line.description && (
                            <span className="description">{line.description}</span>
                        )}
                        {line.text && <span className="text">{line.text}</span>}
                    </span>
                </li>
            ))}
        </>
    )
}

interface PropProps {
    prop: keyof typeof properties
    value: number
    grade: number
}

function Prop({ prop, value, grade }: PropProps) {
    const prevRef = useRef<number>(value)
    const [trend, setTrend] = useState<'up' | 'down' | 'normal'>('normal')
    const [flip, setFlip] = useState(0)
    const [displayValue, setDisplayValue] = useState<number>(value)
    useEffect(() => {
        const prev = prevRef.current
        if (value === prev) return
        const startValue = prevRef.current
        prevRef.current = value
        setTrend(value > prev ? 'up' : 'down')
        setFlip(f => (f + 1) % 2)
        let startTimestamp: number | null = null
        const duration = 400
        let end = false
        const step = (timestamp: number) => {
            if (!startTimestamp) startTimestamp = timestamp
            const progress = timestamp - startTimestamp
            const progressRatio = Math.min(progress / duration, 1)
            const easeOutQuad = progressRatio * (2 - progressRatio)
            const currentDec = startValue + (value - startValue) * easeOutQuad
            setDisplayValue(Math.round(currentDec))
            if (!end && progress < duration) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
        const timer = setTimeout(() => setTrend('normal'), 2000)
        return () => {
            clearTimeout(timer)
            setDisplayValue(value)
            end = true
        }
    }, [value])

    return (
        <li className={`${prop} grade-${grade} trend-${trend}-${flip}`}>
            <span className="name">{properties[prop]}</span>
            <span className="value font-mono">{displayValue}</span>
        </li>
    )
}

function Properties() {
    const judges = useJudge()
    return (
        <ul className="properties">
            {judges.map(([key, { value, grade }]) => (
                <Prop key={key} prop={key} value={value} grade={grade} />
            ))}
        </ul>
    )
}

export function Play() {
    const [{ logs, ended }, next] = useNext()
    const [auto, setAuto] = useState(false)
    const [shown, setShown] = useState(0)
    const logRef = useRef<HTMLUListElement>(null)
    const autoRef = useRef(0)
    const processRef = useRef(false)
    const toastSeen = useRef(new Set<string>())
    const gotoSummary = useGotoSummary()
    const lastIndex = logs.length - 1
    const lastLines = useMemo(
        () => (lastIndex < 0 ? [] : buildLines(logs[lastIndex]!, lastIndex)),
        [logs, lastIndex],
    )
    const lines = lastLines.length
    const pending = hasPendingLines({ shown, lines })
    const handleNext = useCallback(() => {
        if (processRef.current) return
        const act = advanceReveal({ shown, lines, ended })
        if (act.kind === 'idle') return
        processRef.current = true
        if (act.kind === 'reveal') setShown(act.shown)
        else {
            // 新的一年立刻放第一行，其余行按间隔逐条出现
            next()
            setShown(1)
        }
        processRef.current = false
    }, [shown, lines, ended, next])
    const handleGotoSummary = useCallback(() => {
        if (!ended || pending) return
        const achievements = gotoSummary()
        toastAchvs(achievements)
    }, [ended, pending, gotoSummary])
    // 成就提示跟着成就行出现，而不是在算完一整年时提前弹
    useEffect(() => {
        const ids: number[] = []
        logs.forEach((log, index) => {
            const ls = buildLines(log, index)
            const count = index === logs.length - 1 ? shown : ls.length
            for (let i = 0; i < count; i++) {
                const line = ls[i]
                if (line?.achievementId === undefined) continue
                const key = `${index}-${i}`
                if (toastSeen.current.has(key)) continue
                toastSeen.current.add(key)
                ids.push(line.achievementId)
            }
        })
        if (ids.length) toastAchvs(ids)
    }, [logs, shown])
    useLayoutEffect(() => {
        requestAnimationFrame(() => {
            if (!logRef.current) return
            logRef.current.scrollTop = logRef.current.scrollHeight
        })
    }, [logs, shown])
    useEffect(() => {
        if (auto) {
            autoRef.current = window.setInterval(handleNext, AutoInterval)
            return () => window.clearInterval(autoRef.current)
        }
        if (!pending) return
        const timer = window.setTimeout(handleNext, RevealInterval)
        return () => window.clearTimeout(timer)
    }, [auto, pending, handleNext])
    const canFinish = ended && !pending
    return (
        <div className="screen play">
            <Properties />
            <ul
                className="logs hide-scrollbar"
                onClick={handleNext}
                ref={logRef}
            >
                {logs.map((log, index) => (
                    <LogView
                        key={index}
                        log={log}
                        index={index}
                        shown={index === lastIndex ? shown : undefined}
                    />
                ))}
            </ul>
            <div className="controls">
                {!canFinish && (
                    <button className="primary" onClick={() => setAuto(!auto)}>
                        {auto ? '关闭自动' : '开启自动'}
                    </button>
                )}
                {canFinish && (
                    <button className="primary" onClick={handleGotoSummary}>
                        人生总结
                    </button>
                )}
            </div>
        </div>
    )
}

export default Play
