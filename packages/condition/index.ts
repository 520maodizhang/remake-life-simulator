export type ConditionNode = string | ConditionTree
export interface ConditionTree extends Array<ConditionNode> {}

export type PropertyContainer = Record<string, any>

export interface ValidationIssue {
    condition: string
    reason: string
}

const OPERATORS = ['>=', '<=', '!=', '>', '<', '=', '?', '!'] as const
const ATOM_RE = /^([A-Za-z_]\w*)(>=|<=|!=|>|<|=|\?|!)(.+)$/

/** 状态账本键：F_ 前缀 + ASCII 标识符（字母/数字/下划线），至少一位 */
const FLAG_KEY_RE = /^F_[A-Za-z0-9_]+$/
export const isFlagKey = (key: string): boolean => FLAG_KEY_RE.test(key)

/**
 * 世界法则：个人属性不得影响运气概率层。
 * 「个人属性」= 六大属性及其历史值；AGE/HAGE/LAGE 是时间维度不算，
 * TLT/EVT/F_ 是天赋/事件/状态账本也不算。
 * 用于校验 chanceBy 这类「按条件改百分比」的字段：条件串里出现个人属性键即违规。
 * 而 branch.condition / include / exclude 属于「看数值条件判定」，不受此限。
 */
const PERSONAL_ATTRIBUTE_KEYS = new Set([
    'CHR', 'INT', 'STR', 'MNY', 'SPR', 'LIF',
    'HCHR', 'HINT', 'HSTR', 'HMNY', 'HSPR', 'HLIF',
    'LCHR', 'LINT', 'LSTR', 'LMNY', 'LSPR', 'LLIF',
])

export function hasPersonalAttribute(condition: string): boolean {
    const tree = parse(condition)
    const visit = (node: ConditionNode): boolean => {
        if (Array.isArray(node)) return node.some(visit)
        if (node === '&' || node === '|') return false
        const m = ATOM_RE.exec(node)
        return !!m && PERSONAL_ATTRIBUTE_KEYS.has(m[1]!)
    }
    return visit(tree)
}

/**
 * 静态校验一条条件串：语法结构 + 原子属性名 / 操作符 / 右值。
 * 供 build:data 阶段扫描数据表使用，把错误拦在运行之前。
 */
export function validate(
    condition: string,
    allowedKeys?: ReadonlySet<string>,
): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    if (typeof condition !== 'string' || condition.trim() === '') {
        issues.push({ condition, reason: '条件串为空' })
        return issues
    }
    // 括号必须成对且正确嵌套
    let depth = 0
    for (const ch of condition) {
        if (ch === '(') depth++
        else if (ch === ')') {
            depth--
            if (depth < 0) {
                issues.push({ condition, reason: '括号不匹配' })
                return issues
            }
        }
    }
    if (depth !== 0) {
        issues.push({ condition, reason: '括号未闭合' })
        return issues
    }
    const tree = parse(condition)
    const visit = (node: ConditionNode): void => {
        if (Array.isArray(node)) {
            node.forEach(visit)
            return
        }
        // 逻辑操作符本身也是树节点，跳过
        if (node === '&' || node === '|') return
        const m = ATOM_RE.exec(node)
        if (!m) {
            issues.push({ condition, reason: `无法解析原子表达式: ${node}` })
            return
        }
        const [, prop, op, rawValue] = m
        // F_ 前缀是通用状态账本命名空间，不占固定属性白名单；
        // 但键名本身必须合法（ASCII 标识符），拼错的名字要在构建期拦下。
        const flagKey = prop!.startsWith('F_')
        if (allowedKeys && !allowedKeys.has(prop!) && !flagKey) {
            issues.push({ condition, reason: `未知属性: ${prop}` })
        }
        if (flagKey && !isFlagKey(prop!)) {
            issues.push({ condition, reason: `非法状态账本键名: ${prop}` })
        }
        if (!OPERATORS.includes(op as (typeof OPERATORS)[number])) {
            issues.push({ condition, reason: `未知操作符: ${op}` })
        }
        if (rawValue!.startsWith('[')) {
            try {
                const parsed = JSON.parse(rawValue!)
                if (!Array.isArray(parsed))
                    issues.push({
                        condition,
                        reason: `数组右值非法: ${rawValue}`,
                    })
            } catch {
                issues.push({
                    condition,
                    reason: `数组右值 JSON 解析失败: ${rawValue}`,
                })
            }
        } else if (Number.isNaN(Number(rawValue))) {
            issues.push({
                condition,
                reason: `数值右值非法: ${rawValue}`,
            })
        }
    }
    visit(tree)
    return issues
}

/** 条件串是不可变配置，解析一次即可复用；避免每回合重复构建语法树 */
const parseCache = new Map<string, ConditionTree>()

export function parse(condition: string): ConditionTree {
    const cached = parseCache.get(condition)
    if (cached) return cached
    const conditions: ConditionTree = []
    const length = condition.length
    const stack: ConditionTree[] = []
    stack.unshift(conditions)
    let cursor = 0

    const catchString = (i: number): void => {
        const str = condition.substring(cursor, i).trim()
        cursor = i
        if (str) stack[0]?.push(str)
    }

    for (let i = 0; i < length; i++) {
        switch (condition[i]) {
            case ' ':
                continue

            case '(': {
                catchString(i)
                cursor++
                const sub: ConditionTree = []
                stack[0]?.push(sub)
                stack.unshift(sub)
                break
            }
            case ')':
                catchString(i)
                cursor++
                stack.shift()
                break

            case '|':
            case '&':
                catchString(i)
                catchString(i + 1)
                break

            default:
                continue
        }
    }

    catchString(length)
    parseCache.set(condition, conditions)
    return conditions
}

export function check(property: PropertyContainer, condition: string): boolean {
    const conditions = parse(condition)
    return checkParsedConditions(property, conditions)
}

/**
 * 递归计算已解析出来的多维语法树结果
 */
function checkParsedConditions(
    property: PropertyContainer,
    conditions: ConditionNode,
): boolean {
    // 如果已经剥离到了最底层的纯字符串表达式（如 'AGE>10'），直接移交核心原子判定器
    if (!Array.isArray(conditions)) {
        return checkProp(property, conditions)
    }

    if (conditions.length === 0) return true
    if (conditions.length === 1) {
        return checkParsedConditions(property, conditions[0]!)
    }

    let ret = checkParsedConditions(property, conditions[0]!)
    for (let i = 1; i < conditions.length; i += 2) {
        const operator = conditions[i]
        const nextNode = conditions[i + 1]

        // 防御性拦截，防止表达式残缺或配置错误引发崩溃
        if (nextNode === undefined) return false

        switch (operator) {
            case '&':
                if (ret) {
                    ret = checkParsedConditions(property, nextNode)
                }
                break
            case '|':
                if (ret) return true
                ret = checkParsedConditions(property, nextNode)
                break
            default:
                return false
        }
    }
    return ret
}

function checkProp(property: PropertyContainer, condition: string): boolean {
    const length = condition.length
    let i = condition.search(/[><!?=]/)

    // 防御处理：如果没有找到任何操作符，视为非法表达式直接拒签
    if (i === -1) return false

    const prop = condition.substring(0, i)
    // 判断是否是双字符操作符（如 >=, <=, !=），若是则向前多吞一个字符位
    const isDoubleSymbol = condition[i + 1] === '='
    const symbol = condition.substring(i, (i += isDoubleSymbol ? 2 : 1))
    const d = condition.substring(i, length)

    const propData = property[prop]
    // 数据表的条件串是人工编写的，可能写坏括号或数组。
    // 解析失败时判为 false 而不是抛错，避免一局游戏整体崩溃。
    let conditionData: number | any[]
    try {
        conditionData = d[0] === '[' ? JSON.parse(d) : Number(d)
    } catch {
        return false
    }
    if (typeof conditionData === 'number' && Number.isNaN(conditionData))
        return false

    switch (symbol) {
        case '>':
            return (propData ?? 0) > conditionData
        case '<':
            return (propData ?? 0) < conditionData
        case '>=':
            return (propData ?? 0) >= conditionData
        case '<=':
            return (propData ?? 0) <= conditionData
        case '=':
            if (propData instanceof Set) {
                return propData.has(conditionData)
            }
            if (Array.isArray(propData)) {
                return propData.includes(conditionData)
            }
            return (propData ?? 0) == conditionData
        case '!=':
            if (propData instanceof Set) {
                return !propData.has(conditionData)
            }
            if (Array.isArray(propData)) {
                return !propData.includes(conditionData)
            }
            return (propData ?? 0) != conditionData

        case '?': // 🌟 包含判定符（如 属性值 是否在 [1,2,3] 数组范围内）
            if (propData instanceof Set) {
                if (Array.isArray(conditionData)) {
                    for (const c of conditionData) {
                        if (propData.has(c)) return true
                    }
                }
                return false
            }
            if (Array.isArray(propData)) {
                if (Array.isArray(conditionData)) {
                    for (const p of propData) {
                        if (conditionData.includes(p)) return true
                    }
                }
                return false
            }
            if (Array.isArray(conditionData)) {
                return conditionData.includes(propData)
            }
            return false

        case '!': // 🌟 排除判定符（如 属性值 是否不存在于 [1,2,3] 数组中）
            if (propData instanceof Set) {
                if (Array.isArray(conditionData)) {
                    for (const c of conditionData) {
                        if (propData.has(c)) return false
                    }
                }
                return true
            }
            if (Array.isArray(propData)) {
                if (Array.isArray(conditionData)) {
                    for (const p of propData) {
                        if (conditionData.includes(p)) return false
                    }
                }
                return true
            }
            if (Array.isArray(conditionData)) {
                return !conditionData.includes(propData)
            }
            return true

        default:
            return false
    }
}
