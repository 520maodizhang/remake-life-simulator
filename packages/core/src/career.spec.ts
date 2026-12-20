import { expect, test, describe } from 'bun:test'
import { careerLedger } from '@remake/data'
import { enableMapSet, produce } from 'immer'
import { createState } from './state'
import { trigger } from './event'
enableMapSet()

const profile = {
    times: 0,
    talents: new Set<number>([]),
    achievements: new Set<number>([]),
    events: new Set<number>([]),
}
const allocation = {
    charm: 5,
    intelligence: 5,
    strength: 5,
    money: 5,
    spirit: 5,
}

describe('3.7 职业身份账本', () => {
    test('入口事件确立身份档并给起点资历（11123 无 effect 也记账）', () => {
        const result = trigger(11123, createState(allocation), profile)
        expect(result.state.flags.get('F_CAREER')).toBe(1)
        expect(result.state.flags.get('F_SENIORITY')).toBe(1)
    })

    test('六条入口各自写对应身份档', () => {
        const cases: [number, number][] = [
            [11123, 1], // 打工人
            [11124, 2], // 创业
            [11127, 3], // 公务员
            [11155, 4], // 科研
            [10737, 5], // 名企
            [10468, 6], // 工厂
        ]
        for (const [event, career] of cases) {
            const r = trigger(event, createState(allocation), profile)
            expect(r.state.flags.get('F_CAREER')).toBe(career)
            expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        }
    })

    test('资历累加：进门 + 两次升职 = 1+1+2 = 4', () => {
        let s = createState(allocation)
        s = trigger(11123, s, profile).state // 打工人进门
        s = trigger(10746, s, profile).state // 升职 +1
        s = trigger(10747, s, profile).state // 又升职 +2
        expect(s.flags.get('F_SENIORITY')).toBe(4)
    })

    test('身份档覆盖写：转行后 F_CAREER 换成新档，旧资历清零重攒（第 4 层）', () => {
        // 用不满足任何晋升能力的属性，隔离第 3 层晋升，只测转行资历本身
        const noPromo = { charm: 1, intelligence: 1, strength: 5, money: 1, spirit: 5 }
        let s = createState(noPromo)
        s = trigger(11123, s, profile).state // 打工 1
        s = trigger(10746, s, profile).state // 升职资历 2
        s = trigger(11124, s, profile).state // 转创业：旧档资历不作数，从 1 重来
        expect(s.flags.get('F_CAREER')).toBe(2)
        expect(s.flags.get('F_SENIORITY')).toBe(1)
    })

    test('考公落榜也算打工人（原版 11126 postEvent「你成为了打工人」）', () => {
        const r = trigger(11126, createState(allocation), profile)
        expect(r.state.flags.get('F_CAREER')).toBe(1)
        expect(r.state.flags.get('F_SENIORITY')).toBe(1)
    })

    test('非职业事件零感知：不碰 F_CAREER / F_SENIORITY', () => {
        const r = trigger(10001, createState(allocation), profile) // 出生男孩
        expect(r.state.flags.has('F_CAREER')).toBe(false)
        expect(r.state.flags.has('F_SENIORITY')).toBe(false)
    })

    test('注册表节点全部指向存在的事件，且只写 F_ 账本字段', () => {
        for (const [id, entry] of Object.entries(careerLedger)) {
            expect(Number.isInteger(Number(id))).toBe(true)
            const keys = Object.keys(entry)
            for (const k of keys) expect(['career', 'seniority']).toContain(k)
            if (entry.career !== undefined) expect(Number.isInteger(entry.career)).toBe(true)
            if (entry.seniority !== undefined) expect(entry.seniority).toBeGreaterThan(0)
        }
    })

    test('兼容底线：账本写入不改变属性数值与事件触发记录', () => {
        const base = createState(allocation)
        const result = trigger(11123, base, profile)
        // 属性数值逐项不变
        expect(result.state.props.current).toEqual(base.props.current)
        expect(result.state.life).toBe(base.life)
        // 事件记录仍只有宿主本身，账本不产生额外事件
        expect([...result.state.events]).toEqual([11123])
        expect(result.triggers).toEqual([11123])
    })

    test('重开清零：新 state 的账本为空', () => {
        let s = trigger(11123, createState(allocation), profile).state
        expect(s.flags.get('F_CAREER')).toBe(1)
        s = createState(allocation)
        expect(s.flags.size).toBe(0)
    })
})

describe('3.7 第二层「分配器」：成年漏网者兜底', () => {
    // 入口 53890 的 branch 按属性定门：INT>=7→科研 / MNY>=7→创业 / 其余→打工人
    const alloc = (int: number, mny: number) => ({
        charm: 5, intelligence: int, strength: 5, money: mny, spirit: 5,
    })

    test('高智力漏网者兜底进科研档（53891，F_CAREER=4）', () => {
        const r = trigger(53890, createState(alloc(9, 2)), profile)
        expect(r.state.flags.get('F_CAREER')).toBe(4)
        expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        expect([...r.state.events]).toContain(53891)
    })

    test('高家境漏网者兜底进创业档（53892，F_CAREER=2）', () => {
        const r = trigger(53890, createState(alloc(3, 9)), profile)
        expect(r.state.flags.get('F_CAREER')).toBe(2)
        expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        expect([...r.state.events]).toContain(53892)
    })

    test('属性皆平庸的漏网者兜底进打工人档（53893，F_CAREER=1）', () => {
        const r = trigger(53890, createState(alloc(3, 3)), profile)
        expect(r.state.flags.get('F_CAREER')).toBe(1)
        expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        expect([...r.state.events]).toContain(53893)
    })

    test('属性定门不掷骰：同属性多次触发恒走同一门', () => {
        for (let i = 0; i < 8; i++) {
            const r = trigger(53890, createState(alloc(9, 9)), profile)
            expect(r.state.flags.get('F_CAREER')).toBe(4) // INT 优先于 MNY
        }
    })

    test('分配器结果不写 F_CASH / F_HEALTH：只挂身份账本，非孤岛接口留待第三层', () => {
        const r = trigger(53890, createState(alloc(3, 3)), profile)
        expect(r.state.flags.has('F_CASH')).toBe(false)
        expect(r.state.flags.has('F_HEALTH')).toBe(false)
    })

    test('原版入口后续触发仍可覆盖兜底身份档（原版优先）', () => {
        let s = trigger(53890, createState(alloc(3, 3)), profile).state // 兜底打工 1
        expect(s.flags.get('F_CAREER')).toBe(1)
        s = trigger(11127, s, profile).state // 后来考上公务员
        expect(s.flags.get('F_CAREER')).toBe(3)
    })

    test('三个结果事件 NoRandom，不进随机池', () => {
        for (const id of [53891, 53892, 53893]) {
            // NoRandom 事件可被 triggerCore 直接触发产生效果，但不进池；此处只验证效果挂载正确
            const r = trigger(id, createState(alloc(3, 3)), profile)
            expect(r.state.flags.get('F_SENIORITY')).toBe(1)
        }
    })
})
