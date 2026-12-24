import { useToaster, toast } from 'react-hot-toast/headless'
import { achievements } from '@remake/data'
import Achievement from '@/components/Achievement'
import './Achv.css'

export function ToastAchvContainer() {
    const { toasts, handlers } = useToaster({ duration: 4000 }, 'achv-toast')
    const { startPause, endPause, calculateOffset, updateHeight } = handlers
    return (
        <div
            className="achv-toast-container"
            onMouseEnter={startPause}
            onMouseLeave={endPause}
        >
            {toasts.map(toast => {
                const offset = calculateOffset(toast, {
                    reverseOrder: true,
                    gutter: 8,
                })
                return (
                    <div
                        className={`toast-item ${toast.visible ? 'visible' : 'hidden'}`}
                        key={toast.id}
                        ref={el => {
                            if (el && typeof toast.height !== 'number') {
                                const height = el.getBoundingClientRect().height
                                updateHeight(toast.id, height)
                            }
                        }}
                        style={{
                            top: `${offset}px`,
                        }}
                    >
                        {typeof toast.message == 'function'
                            ? toast.message(toast)
                            : toast.message}
                    </div>
                )
            })}
        </div>
    )
}
export default ToastAchvContainer

/**
 * 成就提示节流：原版成就先占名额、稀有度高者优先，每批最多两条；
 * 一批里没有原版成就时，只让自创成就露一次脸。
 * 被折叠的成就照常在日志成就行与图鉴里解锁，不丢证据、不改任何结算。
 */
export function pickToastAchvs(ids: number[]): number[] {
    if (ids.length === 0) return []
    const ordered = [...new Set(ids)].sort((a, b) => {
        const x = achievements.get(a), y = achievements.get(b)
        const ox = a < 1000 ? 0 : 1, oy = b < 1000 ? 0 : 1
        if (ox !== oy) return ox - oy
        return (y?.grade ?? 0) - (x?.grade ?? 0)
    })
    const original = ordered.filter(id => id < 1000).slice(0, 2)
    return original.length ? original : ordered.slice(0, 1)
}

export function toastAchvs(ids: number[]) {
    for (const id of pickToastAchvs(ids)) {
        toast(<Achievement id={id} />, { id: '' + id, toasterId: 'achv-toast' })
    }
}
