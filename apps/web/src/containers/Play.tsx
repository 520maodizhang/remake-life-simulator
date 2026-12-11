import { useState, useRef, useCallback } from 'react'
import { useLayoutEffect, useEffect } from 'react'
import { useNext, useGotoSummary, type Log } from '@remake/hooks'
import { useJudge } from '@/hooks/judge'
import { achievements, events, talents } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import { AutoInterval } from '@/config'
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
}

function buildLines(log: Log, index: number): LogLine[] {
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
    for (const note of log.notes ?? []) {
        lines.push({ grade: 0, tag: '概率', text: note })
    }
    const last = log.events.length - 1
    log.events.forEach((id, i) => {
        let { event, postEvent, grade, format: f } = events.get(id)!
        if (f) {
            const g = (key: string) => ({ CurrentYear: year + index })[key]
            event = format(event, g)
            if (i === last && postEvent) postEvent = format(postEvent, g)
        }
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
        })
    }
    return lines
}

function Log({ log, index }: { log: Log; index: number }) {
    const lines = buildLines(log, index)
    return (
        <>
            {lines.map((line, i) => (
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
    const logRef = useRef<HTMLUListElement>(null)
    const autoRef = useRef(0)
    const processRef = useRef(false)
    const gotoSummary = useGotoSummary()
    const handleNext = useCallback(() => {
        if (ended) return
        if (processRef.current) return
        processRef.current = true
        const achievements = next()
        toastAchvs(achievements)
        processRef.current = false
    }, [ended, next])
    const handleGotoSummary = useCallback(() => {
        if (!ended) return
        const achievements = gotoSummary()
        toastAchvs(achievements)
    }, [ended, gotoSummary])
    useLayoutEffect(() => {
        requestAnimationFrame(() => {
            if (!logRef.current) return
            logRef.current.scrollTop = logRef.current.scrollHeight
        })
    }, [logs])
    useEffect(() => {
        if (!auto) window.clearInterval(autoRef.current)
        else autoRef.current = window.setInterval(handleNext, AutoInterval)
        return () => window.clearInterval(autoRef.current)
    }, [auto, handleNext])
    return (
        <div className="screen play">
            <Properties />
            <ul
                className="logs hide-scrollbar"
                onClick={handleNext}
                ref={logRef}
            >
                {logs.map((log, index) => (
                    <Log key={index} log={log} index={index} />
                ))}
            </ul>
            <div className="controls">
                {!ended && (
                    <button className="primary" onClick={() => setAuto(!auto)}>
                        {auto ? '关闭自动' : '开启自动'}
                    </button>
                )}
                {ended && (
                    <button className="primary" onClick={handleGotoSummary}>
                        人生总结
                    </button>
                )}
            </div>
        </div>
    )
}

export default Play
