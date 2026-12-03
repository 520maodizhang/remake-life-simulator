/**
 * 社区扩展词条包
 *
 * 本文件定义原创的天赋与事件，作为原版 xlsx 数据的增量补充。
 * ID 使用独立段（天赋 9001+，事件 50000+），避免与原版
 * （天赋 1001-2036 / 事件 10000-40084）冲突。
 *
 * 合并发生在 data/index.ts：core 与 UI import 到的 talents/events
 * 已经是合并后的 Map，因此扩展天赋可被正常抽取、触发、进图鉴。
 * 重新运行 build:data 只会重写 dist/*.ts，不会覆盖本文件。
 */
import type { Talent } from './talent.types'
import type { Event } from './event.types'

/** 扩展天赋：ID 从 9001 开始 */
export const extendedTalents: Talent[] = [
    // ——— 普通 ———
    { id: 9001, name: '早起鸟儿', description: '每天精神饱满，快乐+1', grade: 0, max: 3, condition: '(AGE?[1,100])', effect: { SPR: 1 } },
    { id: 9002, name: '夜猫子', description: '夜里灵感迸发，智力+1', grade: 0, max: 3, condition: '(INT?[0,999])', effect: { INT: 1 } },
    { id: 9003, name: '运动细胞', description: '身体倍儿棒，体质+2', grade: 0, max: 3, effect: { STR: 2 } },
    { id: 9004, name: '精打细算', description: '钱袋子捂得紧，家境+2', grade: 0, max: 3, effect: { MNY: 2 } },
    { id: 9005, name: '天生乐观', description: '笑对人生，快乐+2', grade: 0, max: 3, effect: { SPR: 2 } },
    { id: 9006, name: '好奇心重', description: '爱问为什么，智力+1 快乐+1', grade: 0, max: 3, effect: { INT: 1, SPR: 1 } },
    { id: 9007, name: '社交牛人', description: '朋友遍天下，颜值+1 快乐+1', grade: 0, max: 3, effect: { CHR: 1, SPR: 1 } },
    { id: 9008, name: '书虫', description: '手不释卷，智力+2', grade: 0, max: 3, condition: '(INT?[5,999])', effect: { INT: 2 } },

    // ——— 稀有 ———
    { id: 9101, name: '过目不忘', description: '智力属性翻倍时额外+3', grade: 1, max: 2, condition: '(INT?[10,999])', effect: { INT: 3 } },
    { id: 9102, name: '天生丽质', description: '颜值+4，走到哪都是焦点', grade: 1, max: 2, effect: { CHR: 4 } },
    { id: 9103, name: '钢铁意志', description: '体质+4，风雨不动安如山', grade: 1, max: 2, effect: { STR: 4 } },
    { id: 9104, name: '财运亨通', description: '家境+5，财神爷眷顾', grade: 1, max: 2, effect: { MNY: 5 } },
    { id: 9105, name: '乐天派', description: '快乐+5，烦恼自动远离', grade: 1, max: 2, effect: { SPR: 5 } },
    { id: 9106, name: '全能选手', description: '全属性+1，样样通样样松', grade: 1, max: 2, effect: { MNY: 1, STR: 1, INT: 1, CHR: 1, SPR: 1 } },
    { id: 9107, name: '招财猫', description: '随机属性+4', grade: 1, max: 2, effect: { RND: 4 } },
    { id: 9108, name: '学霸基因', description: '智力高时额外+5，低时+1', grade: 1, max: 2, condition: '(INT?[8,999])', effect: { INT: 5 } },
    { id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR?[8,999])', effect: { SPR: 1 } },

    // ——— 史诗 ———
    { id: 9201, name: '天才少年', description: '智力+8，智商碾压众生', grade: 2, max: 1, effect: { INT: 8 }, exclude: [9202] },
    { id: 9202, name: '运动健将', description: '体质+8，身体素质拉满', grade: 2, max: 1, effect: { STR: 8 }, exclude: [9201] },
    { id: 9203, name: '绝世容颜', description: '颜值+8，回头率百分百', grade: 2, max: 1, effect: { CHR: 8 } },
    { id: 9204, name: '豪门嫡子', description: '家境+10，含着金汤匙出生', grade: 2, max: 1, effect: { MNY: 10 } },
    { id: 9205, name: '永远快乐', description: '快乐+10，这是个没有悲伤的世界', grade: 2, max: 1, effect: { SPR: 10 } },
    { id: 9206, name: '六边形战士', description: '全属性+4，没有短板', grade: 2, max: 1, effect: { MNY: 4, STR: 4, INT: 4, CHR: 4, SPR: 4 } },
    { id: 9207, name: '幸运女神', description: '随机属性+8，命运偏爱', grade: 2, max: 1, effect: { RND: 8 } },
    { id: 9208, name: '盲盒大师', description: '开局额外获得一个随机天赋', grade: 2, max: 1, replacement: { grade: 1 } },

    // ——— 传说 ———
    { id: 9301, name: '天选之人', description: '全属性+8，主角光环加身', grade: 3, max: 1, effect: { MNY: 8, STR: 8, INT: 8, CHR: 8, SPR: 8 }, exclude: [9302] },
    { id: 9302, name: '人间清醒', description: '智力+15 快乐+5，看透一切', grade: 3, max: 1, effect: { INT: 15, SPR: 5 }, exclude: [9301] },
    { id: 9303, name: '富可敌国', description: '家境+20，钱已经不是问题', grade: 3, max: 1, effect: { MNY: 20 } },
    { id: 9304, name: '不老传说', description: '体质+15 快乐+5，岁月不败', grade: 3, max: 1, effect: { STR: 15, SPR: 5 } },
    { id: 9305, name: '传奇盲盒', description: '开局额外获得两个随机天赋', grade: 3, max: 1, replacement: { grade: 2 } },
]

/** 扩展事件：ID 从 50000 开始，grade 0 为普通、1+ 为稀有 */
export const extendedEvents: Event[] = [
    { id: 50001, event: '你参加了社区的天赋设计大赛，居然拿了奖。', grade: 1, include: 'AGE>=6&AGE<19', exclude: 'EVT?[50001]', effect: { SPR: 2, MNY: 1 } },
    { id: 50002, event: '你在深夜刷到人生重开模拟器，陷入沉思。', grade: 0, include: 'AGE>=12&AGE<45', exclude: 'EVT?[50002]', effect: { SPR: -1, INT: 1 } },
    { id: 50003, event: '你决定不再内卷，选择躺平。', grade: 0, include: 'AGE>=18&AGE<45', exclude: 'EVT?[50003]', effect: { SPR: 3, MNY: -1 } },
    { id: 50004, event: '你坚持每天写日记，记录了这一生。', grade: 0, include: 'AGE>=10&AGE<75', exclude: 'EVT?[50004]', effect: { INT: 1, SPR: 1 } },
    { id: 50005, event: '你把攒下的钱投进了股市，血本无归。', grade: 0, include: 'AGE>=22&AGE<70', exclude: 'EVT?[50005]', effect: { MNY: -3, SPR: -2 } },
    { id: 50006, event: '你收养了一只流浪猫，生活多了几分温暖。', grade: 1, include: 'AGE>=18&AGE<75', exclude: 'EVT?[50006]', effect: { SPR: 3 } },
    { id: 50007, event: '你学会了做饭，从此告别外卖。', grade: 0, include: 'AGE>=14&AGE<65', exclude: 'EVT?[50007]', effect: { STR: 1, SPR: 1, MNY: 1 } },
    { id: 50008, event: '你参加马拉松并跑完了全程。', grade: 1, include: 'AGE>=16&AGE<60', exclude: 'EVT?[50008]', effect: { STR: 3, SPR: 2 } },
    { id: 50009, event: '你的代码被开源社区 star 了。', grade: 1, include: 'AGE>=16&AGE<50', exclude: 'EVT?[50009]', effect: { INT: 2, SPR: 2 } },
    { id: 50010, event: '你在雨天忘了带伞，淋成了落汤鸡。', grade: 0, include: 'AGE>=6&AGE<70', exclude: 'EVT?[50010]', effect: { STR: -1, SPR: -1 } },
    { id: 50011, event: '你遇到了一位改变你人生轨迹的导师。', grade: 2, include: 'AGE>=12&AGE<40', exclude: 'EVT?[50011]', effect: { INT: 4, SPR: 3 } },
    { id: 50012, event: '你终于买下了梦寐以求的房子。', grade: 2, include: 'AGE>=25&AGE<65', exclude: 'EVT?[50012]', effect: { MNY: -5, SPR: 5 } },
    { id: 50013, event: '你参加了一场说走就走的旅行。', grade: 1, include: 'AGE>=16&AGE<70', exclude: 'EVT?[50013]', effect: { SPR: 4, MNY: -2 } },
    { id: 50014, event: '你把毕生积蓄捐给了希望工程。', grade: 2, include: 'AGE>=45&AGE<95', exclude: 'EVT?[50014]', effect: { MNY: -8, SPR: 6 } },

    /* -------------------------------------------------------------- *
     * 属性判定分叉事件（最小验证组，对应 DEVELOPMENT_PLAN.md 2.2）
     *
     * 设计约束（不可动摇的原则）：
     *  - 分支完全由属性条件自动判定，玩家不做任何选择、不中断推进
     *  - 子事件设 NoRandom: true，避免被随机池单独抽到
     *    （core/event.ts 的 check() 会过滤 NoRandom 事件）
     *  - 父事件用 include 限定年龄段，避免在婴幼儿期出现
     *  - 子事件不再带 branch，保持单层，防止递归链复杂化
     *  - branch 按顺序命中即返回，等价于优先级
     * -------------------------------------------------------------- */
    {
        id: 50020,
        event: '高考结束，志愿表摊在桌上。',
        grade: 0,
        include: 'AGE>15&AGE<25',
        branch: [
            { condition: 'INT>=8', event: 50021 },
            { condition: 'MNY>=8', event: 50022 },
            { condition: 'STR>=8', event: 50023 },
            { condition: 'INT<8&MNY<8&STR<8', event: 50024 },
        ],
    },
    { id: 50021, event: '你考进了心仪的大学，书桌前第一次觉得未来是自己的。', grade: 1, NoRandom: true, effect: { INT: 2, SPR: 2 } },
    { id: 50022, event: '家里凑钱送你出国读书，异国的课堂让你大开眼界。', grade: 1, NoRandom: true, effect: { MNY: -2, INT: 1, CHR: 1 } },
    { id: 50023, event: '你被体育特招录取，从此跑道成了你的青春。', grade: 1, NoRandom: true, effect: { STR: 2, SPR: 2 } },
    { id: 50024, event: '你进了一所普通学校，日子平淡，倒也安稳。', grade: 0, NoRandom: true, effect: { SPR: 1 } },
]

/**
 * 扩展事件的抽取权重，未列出的默认 1。
 * 原版事件池单条约 100，但一年只有一条事件被抽中，
 * 实测权重 1 时整组词条几乎看不见，调到 4 才能保证
 * 每两三条命就碰到一条扩展词条。
 * 人生节点（如高考）给到 25，让六成左右的人生经历一次。
 */
export const extendedEventWeights: Map<number, number> = new Map([
    [50001, 4],
    [50002, 4],
    [50003, 4],
    [50004, 4],
    [50005, 4],
    [50006, 4],
    [50007, 4],
    [50008, 4],
    [50009, 4],
    [50010, 4],
    [50011, 4],
    [50012, 4],
    [50013, 4],
    [50014, 4],
    [50020, 25],
])
