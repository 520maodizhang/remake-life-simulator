import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export interface Props {
    text: string
    className: string
}

const FONT_SIZE = 10

/** 粗估文本尺寸：CJK 大约占一个字号宽，西文大约半个多一点 */
function estimate(text: string, fontSize: number) {
    let width = 0
    for (const ch of text) {
        width += ch.charCodeAt(0) > 0x2e80 ? fontSize : fontSize * 0.56
    }
    return { width: Math.max(width, fontSize), height: fontSize * 1.35 }
}

/**
 * 把一行文字画成随容器拉满的 SVG。
 *
 * 首帧的 viewBox 用估算值，而不是 `0 0 0 0`：
 * 宽度为 0 的 viewBox 会让浏览器直接跳过这块 SVG 的渲染，某些环境下
 * `getBBox()` 因此量回 0，`setWidth(0)` 又让 viewBox 一直是 0——文字就
 * 再也不出现了（首页标题整块空白就是这个原因）。
 * 量不到就保留估算值，量到了再按真实包围盒收紧，最差也是「差不多对」。
 */
export function TextSvg({ text, className }: Readonly<Props>) {
    const [size, setSize] = useState(() => estimate(text, FONT_SIZE))
    const textRef = useRef<SVGTextElement>(null)

    const measure = useCallback(() => {
        const el = textRef.current
        if (!el) return
        try {
            const box = el.getBBox()
            if (box.width > 0 && box.height > 0) {
                setSize(prev =>
                    Math.abs(prev.width - box.width) < 0.01 &&
                    Math.abs(prev.height - box.height) < 0.01
                        ? prev
                        : { width: box.width, height: box.height },
                )
            }
        } catch {
            /* 还没布局时 getBBox 会抛，交给下一次测量 */
        }
    }, [])

    useLayoutEffect(() => {
        measure()
        // 首帧、下一帧、字体就绪各量一次；只量一次的话，字体没到位就量偏了
        const raf = requestAnimationFrame(measure)
        const timer = setTimeout(measure, 150)
        document.fonts?.ready.then(measure).catch(() => {})
        return () => {
            cancelAnimationFrame(raf)
            clearTimeout(timer)
        }
    }, [measure, text])

    return (
        <svg
            className={className}
            fill="currentColor"
            viewBox={`0 0 ${size.width} ${size.height}`}
        >
            <text
                ref={textRef}
                fontSize={FONT_SIZE}
                style={{
                    transform: 'translate(50%,50%)',
                    textAnchor: 'middle',
                    dominantBaseline: 'central',
                }}
            >
                {text}
            </text>
        </svg>
    )
}
export default TextSvg
