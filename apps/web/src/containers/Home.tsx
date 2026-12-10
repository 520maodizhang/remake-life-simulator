import { useRemake, useFeatures, useGoAchv, useGoCodex, useGoThanks, useGoGuide, useSeed } from '@remake/hooks'
import { TextSvg } from '@/components/TextSvg'
import ThemeToggle from '@/components/ThemeToggle'
import Github from '@/components/Github'
import './Home.css'

export default function Home() {
    const remake = useRemake()
    const features = useFeatures()
    const goAchv = useGoAchv()
    const goCodex = useGoCodex()
    const goThanks = useGoThanks()
    const goGuide = useGoGuide()
    const seed = useSeed()
    return (
        <div className="screen home">
            <div className="title">
                <TextSvg text="人生重开模拟器" className="main" />
                <TextSvg text="这垃圾人生一秒也不想待了" className="sub" />
            </div>
            {seed && (
                <div className="seed-tag" title="同一种子 + 相同操作可复现同一人生">
                    种子回放模式 · {seed}
                </div>
            )}
            <div className="controls">
                <div>
                    <button className="primary focus" onClick={remake}>
                        立即重开
                    </button>
                </div>
                {features && (
                    <div>
                        <button className="secondary" onClick={goAchv}>
                            成就
                        </button>
                        <button className="secondary" onClick={goCodex}>
                            图鉴
                        </button>
                        <button className="secondary" onClick={goThanks}>
                            感谢
                        </button>
                    </div>
                )}
                <div>
                    <button className="secondary" onClick={goGuide}>
                        词条说明
                    </button>
                </div>
            </div>
            <div className="actions">
                {features && <Github />}
                <ThemeToggle />
            </div>
        </div>
    )
}
