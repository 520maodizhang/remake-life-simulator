import { Component, useEffect } from 'react'
import type { ReactNode } from 'react'
import { useInit, useWatcher } from '@/hooks/storage'
import { useStep, Step, useSetSeed } from '@remake/hooks'
import { Seed } from '@/config'
import ToastContainer from '@/toast'
import Home from '@/containers/Home'
import Mode from '@/containers/Mode'
import Chara from '@/containers/Chara'
import Pick from '@/containers/Pick'
import Alloc from '@/containers/Alloc'
import Play from '@/containers/Play'
import Summary from '@/containers/Summary'
import Achv from '@/containers/Achv'
import Codex from '@/containers/Codex'
import Thanks from '@/containers/Thanks'
import Guide from '@/containers/Guide'
import Dev from '@/components/Dev'
import './Game.css'

/**
 * 兜底：hooks 里有几个 `throw new Error('No talents replaced')` 这类断言，
 * 一旦哪个界面被带着不完整的本局状态进入，整个应用会直接空白
 * （曾经的「主界面都没了」就是这么来的）。这里把崩溃变成一张能操作的卡片，
 * 顺带把错误原文显示出来，省得只能靠猜。
 */
interface CrashState {
    error: Error | null
}

class CrashBoundary extends Component<{ children: ReactNode }, CrashState> {
    override state: CrashState = { error: null }

    static getDerivedStateFromError(error: Error): CrashState {
        return { error }
    }

    override componentDidCatch(error: Error, info: unknown) {
        console.error('[remake] 渲染出错：', error, info)
    }

    override render() {
        if (!this.state.error) return this.props.children
        return (
            <div className="screen crash">
                <h2>这一屏撞坏了</h2>
                <p className="crash-msg">{this.state.error.message}</p>
                <p className="crash-tip">
                    多半是开发者面板里改出了互相冲突的数值（例如属性点超过
                    单项上限 × 4），或者带着不完整的本局状态跳了界面。
                </p>
                <div className="controls">
                    <button
                        className="primary"
                        onClick={() => {
                            try {
                                localStorage.removeItem('remake-dev-overrides')
                            } catch {
                                /* 无所谓 */
                            }
                            window.location.reload()
                        }}
                    >
                        恢复默认并重载
                    </button>
                    <button className="secondary" onClick={() => window.location.reload()}>
                        重载（保留设置）
                    </button>
                </div>
            </div>
        )
    }
}


export function Container() {
    /* prettier-ignore */
    switch (useStep()) {
        case Step.Idle: return <Home />
        case Step.Mode: return <Mode />
        case Step.Chara: return <Chara />
        case Step.Pick: return <Pick />
        case Step.Alloc: return <Alloc />
        case Step.Play: return <Play />
        case Step.Summary: return <Summary />
        case Step.Achv: return <Achv />
        case Step.Codex: return <Codex />
        case Step.Thanks: return <Thanks />
        case Step.Guide: return <Guide />
        default: return null
    }
}

/* prettier-ignore */
const Loading = () => <div className="screen loading"><h2>载入中...</h2></div>
const Saving = ({ active }: { active: boolean }) => (
    <div className={`saving ${active ? 'active' : ''}`}>保存中...</div>
)

/* prettier-ignore */
export function Game() {
    const [inited, init] = useInit()
    const saving = useWatcher()
    const setSeed = useSetSeed()
    useEffect(() => {
        if (!inited) init()
        if (Seed) setSeed(Seed)
    }, [inited, init, setSeed])
    if (!inited) return <Loading />
    return (
        <>
            <CrashBoundary>
                <Container />
            </CrashBoundary>
            <ToastContainer />
            <Saving active={saving} />
            <CrashBoundary>
                <Dev />
            </CrashBoundary>
        </>
    )
}
export default Game
