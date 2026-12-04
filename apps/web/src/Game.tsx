import { useEffect } from 'react'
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
import Dev from '@/components/Dev'
import './Game.css'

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
            <Container />
            <ToastContainer />
            <Saving active={saving} />
            <Dev />
        </>
    )
}
export default Game
