import { expect, test, describe } from 'bun:test'
import { check, validate, parse, isFlagKey } from '.'

describe('condition validate', () => {
    const keys = new Set(['AGE', 'CHR', 'MNY'])
    test('合法条件串无问题', () => {
        expect(validate('AGE>10&CHR<5', keys)).toEqual([])
        expect(validate('(AGE>10|CHR<5)&MNY=2', keys)).toEqual([])
    })
    test('捕获未知属性', () => {
        const issues = validate('FOO>10', keys)
        expect(issues.some(i => i.reason.includes('未知属性'))).toBe(true)
    })
    test('捕获括号不匹配', () => {
        expect(validate('AGE>10)', keys)[0]!.reason).toBe('括号不匹配')
        expect(validate('(AGE>10', keys)[0]!.reason).toBe('括号未闭合')
    })
    test('捕获非法右值', () => {
        expect(
            validate('AGE>[1,2', keys).some(i => i.reason.includes('JSON')),
        ).toBe(true)
        expect(
            validate('AGE>abc', keys).some(i => i.reason.includes('数值')),
        ).toBe(true)
    })
    test('F_ 前缀走状态账本命名空间，合法键放行、非法键拦截', () => {
        // 合法 flag 键即使不在白名单也不报未知属性
        expect(validate('F_FAVOR>=3', keys)).toEqual([])
        expect(validate('F_REL_1101>0&AGE>=18', keys)).toEqual([])
        expect(isFlagKey('F_FAVOR')).toBe(true)
        expect(isFlagKey('F_REL_1101')).toBe(true)
        // 非法键名：只有前缀、缺名字、带非 ASCII 字符都要拦下
        for (const bad of ['F_', 'F_FAVOR-X', 'F_人情', 'FAVOR>3']) {
            expect(isFlagKey(bad)).toBe(false)
        }
        // 条件串层面：非 ASCII 键名在解析阶段就被拦下，F_ 单独被账本校验拦下
        const blocked = (cond: string) => validate(cond, keys).some(
            i => i.reason.includes('状态账本') || i.reason.includes('无法解析'),
        )
        expect(blocked('F_人情>=3')).toBe(true)
        expect(blocked('F_>=3')).toBe(true)
        // 合法键不报未知属性，也不报非法
        expect(validate('F_FAVOR>=3', keys).length).toBe(0)
    })
    test('check 遇到坏 JSON 不抛错', () => {
        expect(check({ AGE: 10 }, 'AGE>[1,2')).toBe(false)
    })
    test('parse 缓存返回同一对象', () => {
        expect(parse('AGE>10')).toBe(parse('AGE>10'))
    })
})

// 定义属性 mock 字典的类型契约
interface MockProperties {
    [key: string]: number | number[]
}

/**
 * 属性注入高阶函数：模拟角色属性管理类
 */
function withProp(prop: MockProperties) {
    return (condition: string): boolean => check(prop, condition)
}

describe('condition', () => {
    // 实例化一个带满各种脏数据（数字、数组、空数组）的强类型测试代理
    const check = withProp({
        n1: 0,
        n2: -10,
        n3: 10,
        nl1: [1, 2, 3],
        nl2: [0],
        nl3: [],
    })

    test('gt(>)', () => {
        expect(check('n3>11')).toBe(false)
        expect(check('n3>10')).toBe(false)
        expect(check('n3>9')).toBe(true)
    })

    test('gte(>=)', () => {
        expect(check('n3>=11')).toBe(false)
        expect(check('n3>=10')).toBe(true)
        expect(check('n3>=9')).toBe(true)
    })

    test('lt(<)', () => {
        expect(check('n3<9')).toBe(false)
        expect(check('n3<10')).toBe(false)
        expect(check('n3<11')).toBe(true)
    })

    test('lte(<=)', () => {
        expect(check('n3<=9')).toBe(false)
        expect(check('n3<=10')).toBe(true)
        expect(check('n3<=11')).toBe(true)
    })

    test('eq(=)', () => {
        expect(check('n3=9')).toBe(false)
        expect(check('n3=10')).toBe(true)
        expect(check('n3=11')).toBe(false)
        expect(check('nl1=0')).toBe(false)
        expect(check('nl1=1')).toBe(true)
        expect(check('nl1=2')).toBe(true)
        expect(check('nl1=3')).toBe(true)
    })

    test('ne(!=)', () => {
        expect(check('n3!=9')).toBe(true)
        expect(check('n3!=10')).toBe(false)
        expect(check('n3!=11')).toBe(true)
        expect(check('nl1!=0')).toBe(true)
        expect(check('nl1!=1')).toBe(false)
        expect(check('nl1!=2')).toBe(false)
        expect(check('nl1!=3')).toBe(false)
    })

    test('in(?)', () => {
        expect(check('n3?[1,2,3]')).toBe(false)
        expect(check('n3?[10,11,12]')).toBe(true)
        expect(check('nl1?[0,1]')).toBe(true)
        expect(check('nl2?[1,2,3]')).toBe(false)
        expect(check('nl3?[1,2,3]')).toBe(false)
        expect(check('nl2?[]')).toBe(false)
        expect(check('nl3?[]')).toBe(false)
    })

    test('notin(!)', () => {
        expect(check('n3![1,2,3]')).toBe(true)
        expect(check('n3![10,11,12]')).toBe(false)
        expect(check('nl1![0,1]')).toBe(false)
        expect(check('nl2![1,2,3]')).toBe(true)
        expect(check('nl3![1,2,3]')).toBe(true)
        expect(check('nl2![]')).toBe(true)
        expect(check('nl3![]')).toBe(true)
    })

    test('and(&)', () => {
        expect(check('n1>=0&n2<0')).toBe(true)
        expect(check('n2>0&n3>0')).toBe(false)
        expect(check('n2<0&n3<0')).toBe(false)
        expect(check('n2<0&n3>0')).toBe(true)
        expect(check('n1=0&n2<0&n3>0')).toBe(true)
        expect(check('n1=0&n2>0&n3>0')).toBe(false)
    })

    test('or(|)', () => {
        expect(check('n1>=0|n2<0')).toBe(true)
        expect(check('n2>0|n3>0')).toBe(true)
        expect(check('n2<0|n3<0')).toBe(true)
        expect(check('n2<0|n3>0')).toBe(true)
        expect(check('n2>0|n3<0')).toBe(false)
        expect(check('n1=0|n2<0|n3>0')).toBe(true)
        expect(check('n1=0|n2>0|n3>0')).toBe(true)
        expect(check('n1!=0|n2>0|n3<0')).toBe(false)
    })

    test('mix', () => {
        expect(check('(n1=0|n2<0|n3>0)&(n1=0|n2>0|n3>0)')).toBe(true)
        expect(check('(n1=0|n2<0|n3>0)&(n1!=0|n2>0|n3<0)')).toBe(false)
        expect(check('n1=0|n2<0|n3>0&n1!=0|n2>0|n3<0')).toBe(true)
        expect(check('(n1>0|n1?[-10,0])&(n2>0|n3![0,1])')).toBe(true)
        expect(check('(n1>0&n1?[-10,0])|(n2<0&n3![0,1])')).toBe(true)
    })
})
