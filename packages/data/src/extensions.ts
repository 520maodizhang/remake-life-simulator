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
import type { Event, EventFlavorTrack, CareerLedgerEntry } from './event.types'
import { AchievementOpportunity, type Achievement } from './achievement.types'

/**
 * 原版事件搬入风味轨：2026-12-12 新红线后此表**永久留空**。
 *
 * 用户明确：原版不能随意跨轨。原版吸毒链（10217/10220/10221/10222）、
 * 癌症链（10290/10803/11305/11306）全部留在主线原来的年龄池，一个字不改。
 * 健康轨需要吸毒 / 癌症内容时，照抄原版笔法另写自创新词条（见 53846+），
 * 数值自行定标、概率不读个人属性——参考可以，搬运不行。
 *
 * 合并层仍保留这张表的读取（老存档/配置兼容），但不再登记任何原版 ID。
 */
export interface FlavorRelocation {
    readonly track: EventFlavorTrack
    readonly delay?: readonly [number, number]
    readonly chance?: number
}

export const flavorRelocations: Record<number, FlavorRelocation> = {}

/** 扩展天赋：ID 从 9001 开始 */
export const extendedTalents: Talent[] = [
    // ——— 普通 ———
    { id: 9001, name: '早起鸟儿', description: '每天精神饱满，快乐+1', grade: 0, max: 3, condition: '(AGE>=1)', effect: { SPR: 1 } },
    { id: 9002, name: '夜猫子', description: '夜里灵感迸发，智力+1', grade: 0, max: 3, condition: '(INT>=0)', effect: { INT: 1 } },
    { id: 9003, name: '运动细胞', description: '身体倍儿棒，体质+2', grade: 0, max: 3, effect: { STR: 2 } },
    { id: 9004, name: '精打细算', description: '钱袋子捂得紧，家境+2', grade: 0, max: 3, effect: { MNY: 2 } },
    { id: 9005, name: '天生乐观', description: '笑对人生，快乐+2', grade: 0, max: 3, effect: { SPR: 2 } },
    { id: 9006, name: '好奇心重', description: '爱问为什么，智力+1 快乐+1', grade: 0, max: 3, effect: { INT: 1, SPR: 1 } },
    { id: 9007, name: '社交牛人', description: '朋友遍天下，颜值+1 快乐+1', grade: 0, max: 3, effect: { CHR: 1, SPR: 1 } },
    { id: 9008, name: '书虫', description: '手不释卷，智力+2', grade: 0, max: 3, condition: '(INT>=5)', effect: { INT: 2 } },

    // ——— 稀有 ———
    { id: 9101, name: '过目不忘', description: '智力够高时额外+3', grade: 1, max: 2, condition: '(INT>=10)', effect: { INT: 3 } },
    { id: 9102, name: '天生丽质', description: '颜值+4，走到哪都是焦点', grade: 1, max: 2, effect: { CHR: 4 } },
    { id: 9103, name: '钢铁意志', description: '体质+4，风雨不动安如山', grade: 1, max: 2, effect: { STR: 4 } },
    { id: 9104, name: '财运亨通', description: '家境+5，财神爷眷顾', grade: 1, max: 2, effect: { MNY: 5 } },
    { id: 9105, name: '乐天派', description: '快乐+5，烦恼自动远离', grade: 1, max: 2, effect: { SPR: 5 } },
    { id: 9106, name: '全能选手', description: '全属性+1，样样通样样松', grade: 1, max: 2, effect: { MNY: 1, STR: 1, INT: 1, CHR: 1, SPR: 1 } },
    { id: 9107, name: '招财猫', description: '随机属性+4', grade: 1, max: 2, effect: { RND: 4 } },
    { id: 9108, name: '学霸基因', description: '智力+1，起步就比同龄人快一点', grade: 1, max: 2, effect: { INT: 1 } },
    { id: 9109, name: '长命百岁', description: '体质高时寿命+1', grade: 1, max: 2, condition: '(STR>=8)', effect: { LIF: 1 } },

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

    // ——— 剧情线钥匙（E1 天才少年 / E5 航天）———
    { id: 9329, name: '航天苗子', description: '体检医生说你适合上天，体质+8 智力+10', grade: 2, max: 1, effect: { INT: 10, STR: 8 } },
    { id: 9330, name: '神童', description: '五岁就能看懂说明书，智力+5', grade: 2, max: 1, effect: { INT: 5 } },
    { id: 9331, name: '超忆症', description: '什么都忘不掉，智力+2 快乐-4。时光倒流后，你记得彩票的开奖号码', grade: 1, max: 1, effect: { INT: 2, SPR: -4 } },
    // 红档钥匙：抽到它就必定同时拿到天龙人 1010，专供「王炸线」。
    // replacement 是现成的盲盒机制，抽到 9332 时自动补一张 1010，
    // 原版词条零改动。天龙人本身仍可单独出现，不影响原有北京户口线。
    { id: 9332, name: '红的传承', description: '快乐+5。家里有些事，不必说得太明白', grade: 3, max: 1, effect: { SPR: 5 }, replacement: { talent: [[1010, 1]] }, exclude: [1012, 1013, 1014] },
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
        // 一生只录取一次：任何大学录取事件（原版或自创）已触发就不再进池。
        // 原版词条不能改，所以从自创侧互斥，挡住"北大→清华→出国"三次高考。
        exclude: 'EVT?[50020,10237,10238,10239,10579,10580,10581,10582,10583,10584,10586,10587,11067,11071,11072,50021,50022,50023,50024,52313,52314,53022,53023,53024,53025,53026]',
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

    /* -------------------------------------------------------------- *
     * D6 宠物线（52201~52204）
     * 原版已经有 10906/10907 童年养猫狗、11189~11195 七种小宠
     * （鱼/鸟/龟/仓鼠/猫/狗/守宫）、11225 数十万的猫、10742/10743
     * 中年养猫狗。这条线是它们之后的续篇，不另造一只猫、也不写死
     * "楼道"场景——文案对七种宠物都成立。
     * 不设年龄上限：80 岁才走到"它老了"也算风味文本，不是 bug。
     * 10744/10745/10908/10909（猫狗意外死亡）先发生就不进续篇。
     * 四级节点靠 include 自动串成线，玩家不做选择。
     * 52201 用概率化 v2 的累计概率：养了之后不是第二年就必定亲近，
     * 而是每年 15% 起、每年 +15%、90% 封顶——"混熟了"得花几年，
     * 总比一养就立刻写进人生强。触发后账本清零，后续四级链照旧。
     * 52203 用时序机制的 delay：取名后不是第二年就"它老了"，
     * 而是等 8 年——用显式时序替掉原来"把权重压到 60 拖几年"的 hack。
     * 等待期不进池、不掷骰，账本跨年保留，到点自动放行。
     * -------------------------------------------------------------- */
    {
        id: 52201,
        event: '你养的小家伙终于肯在你面前吃东西了。',
        grade: 0,
        include: 'EVT?[10906,10907,11189,11190,11191,11192,11193,11194,11195,11225,10742,10743]',
        exclude: 'EVT?[52201]|EVT?[10744,10745,10908,10909]',
        chance: 15,
        chanceStep: 15,
        chanceCap: 90,
        chanceLabel: '养过小家伙',
    },
    { id: 52202, event: '你给它取了个名字，从此每天多了一件事。', grade: 1, include: 'EVT?[52201]', exclude: 'EVT?[52202]', effect: { SPR: 2 } },
    { id: 52203, event: '它老了，动作慢下来了。', grade: 1, include: 'EVT?[52202]', exclude: 'EVT?[52203]', effect: { SPR: -1 }, delay: [5, 12] },
    { id: 52204, event: '你最后送它走，在楼下那棵树下给它留了个位置。', grade: 1, include: 'EVT?[52203]', exclude: 'EVT?[52204]', effect: { SPR: -3 } },

    /* -------------------------------------------------------------- *
     * E1 天才少年线（52301~52317）
     * 入口 INT>=8 是开局可分配的（实测开局 INT 上限就是 10，
     * 且到 10 的局不到 1%），所以这条线不靠天赋开门；
     * 9330 神童只负责把 INT 抬上去，当一个加速器。
     * 52312 是「出分」父节点：分支只能挂一层，清华/很好/本地
     * 三种结果必须全都挂在它身上，不能串两级条件。
     * -------------------------------------------------------------- */
    {
        id: 52301,
        event: '老师把你叫到办公室，让你做了一份不属于这个年级的卷子。',
        grade: 1,
        include: 'INT>=8&AGE>=11&AGE<16',
        exclude: 'EVT?[52301]',
        branch: [
            { condition: 'INT>=11', event: 52302 },
            { condition: 'INT>=9', event: 52303 },
            { condition: 'INT<9', event: 52304 },
        ],
    },
    { id: 52302, event: '你拿了省一等奖。名字被贴在走廊最显眼的那面墙上。', grade: 2, NoRandom: true, effect: { INT: 2, SPR: 1 } },
    { id: 52303, event: '你在市里拿了名次，奖品是一套文具。', grade: 1, NoRandom: true, effect: { INT: 1 } },
    { id: 52304, event: '你只做出三道题。老师说没关系，让你回去了。', grade: 0, NoRandom: true, effect: { SPR: 1 } },
    { id: 52311, event: '你进了集训队。同龄人在谈恋爱，你在做题。', grade: 2, include: 'EVT?[52302]', exclude: 'EVT?[52311]', effect: { INT: 3, STR: -1, SPR: -2 } },
    {
        id: 52312,
        event: '分数出来了。你的分够上任何一所。',
        grade: 2,
        include: '(EVT?[52302,52303])&(AGE>=17)',
        // 与 50020/53021 及原版录取互斥，一人只高考一次。
        exclude: 'EVT?[52312,10237,10238,10239,10579,10580,10581,10582,10583,10584,10586,10587,11067,11071,11072,50021,50022,50023,50024,52313,52314,53022,53023,53024,53025,53026]',
        effect: { MNY: 1, SPR: 2 },
        branch: [
            { condition: 'INT>=12', event: 52313 },
            { condition: 'INT<12', event: 52314 },
        ],
    },
    { id: 52313, event: '你去了清华。报到那天，你在校门口站了很久。', grade: 3, NoRandom: true, effect: { INT: 2, MNY: 2, SPR: 2 } },
    { id: 52314, event: '你上了一所很好的大学，但不是那一所。', grade: 1, NoRandom: true, effect: { INT: 1, MNY: 1 } },
    { id: 52316, event: '毕业时你有三份 offer，选了离家最远的那份。', grade: 2, include: '(EVT?[52313])&(AGE>=22)', exclude: 'EVT?[52316]', effect: { MNY: 3, SPR: 1 } },
    { id: 52317, event: '三十岁那年你发现，除了做题，你什么都不会。', grade: 1, include: '(EVT?[52313])&(AGE>=28)', exclude: 'EVT?[52317]', effect: { SPR: -3 } },

    /* -------------------------------------------------------------- *
     * E5 航天线（52701~52714）
     * 入口分两层：抽到 9329 航天苗子的人走航天员（INT+10 STR+8 直接
     * 越过分支门槛）；STR>=8&INT>=8 的普通人可以走飞行员那一支。
     * 天赋是航天员的钥匙，身体是飞行员的钥匙，两者共用一个入口。
     * 为了让「抽到就一定有路走」，权重给得很大——它带 include，
     * 对不达标的人生完全不可见，不会稀释别人的主线。
     * -------------------------------------------------------------- */
    {
        id: 52701,
        event: '体检的医生看了你的片子很久，说：你适合上天。',
        grade: 1,
        include: '((TLT?[9329])|(STR>=8&INT>=8))&(AGE>=20)&(AGE<32)',
        exclude: 'EVT?[52701]',
        branch: [
            { condition: 'INT>=13&STR>=9', event: 52702 },
            { condition: 'STR>=9', event: 52703 },
            { condition: 'STR<9', event: 52704 },
        ],
    },
    { id: 52702, event: '你被选为载荷专家。名单贴在食堂门口，你的名字在最后一行。', grade: 3, NoRandom: true, effect: { INT: 3, STR: 2, SPR: 2 } },
    { id: 52703, event: '你成了飞行员。第一次单飞，你在云上待了四十分钟。', grade: 2, NoRandom: true, effect: { STR: 2, SPR: 1 } },
    { id: 52704, event: '离心机转到 6G，你的视野先黑了。', grade: 0, NoRandom: true, effect: { STR: -1, SPR: -1 } },
    { id: 52711, event: '第一次进模拟舱，你在里面待了八个小时，出来时腿是软的。', grade: 2, include: 'EVT?[52702]', exclude: 'EVT?[52711]', effect: { INT: 2, SPR: 1 } },
    { id: 52712, event: '发射那天，家里人挤在电视机前，谁都没说话。', grade: 3, include: 'EVT?[52702]', exclude: 'EVT?[52712]', effect: { SPR: 3, MNY: 1 } },
    { id: 52713, event: '在轨的第七天，你一天里看了十六次日落。', grade: 3, include: 'EVT?[52712]', exclude: 'EVT?[52713]', effect: { SPR: 4 } },
    { id: 52714, event: '体检报告上写着脊柱的问题。你的飞行生涯到这儿。', grade: 1, include: 'EVT?[52703]', exclude: 'EVT?[52714]', effect: { STR: -2, MNY: 1 } },

    // ——— 诺贝尔亡灵（原版天赋 2024 得奖线的风味事件）———
    // 原版只写"得过诺贝尔奖可复活一次"，没交代为什么。这里补一段亡灵传说：
    // 得奖之后，奖章里的那位瑞典人可能找上门来。两条互斥，各凭权重抽取。
    // 附体 = 属性整体改写成诺贝尔本人的数值（CHR5/INT6/STR3/MNY6）；
    // 吃到 = 在他的基础上叠加。触发条件只挂"得过奖"，不强制天赋 2024。
    {
        id: 52720,
        event: '诺贝尔的亡灵从奖章里出来，借走了你的身体。',
        grade: 3,
        include: 'EVT?[10679,10680,10681,52904]',
        exclude: 'EVT?[52720,52721]',
        effect: { set: { CHR: 5, INT: 6, STR: 3, MNY: 6 } },
        postEvent: '从此你死了，现在我是诺贝尔，一个十九世纪的瑞典人。',
    },
    {
        id: 52721,
        event: '你把诺贝尔奖章连带着诺贝尔老不死的灵魂咬下来一块，吞了。',
        grade: 2,
        include: 'EVT?[10679,10680,10681,52904]',
        exclude: 'EVT?[52720,52721]',
        effect: { CHR: 5, INT: 6, STR: 3, MNY: 6 },
        postEvent: '从此打嗝都带着火药味。',
    },
    // 复活线：原版 11504「因为得过诺贝尔奖，你被复活了」之后补一段风味。
    // 挂 EVT?[11504] 而非天赋 TLT?[2024]，因为只有真复活过才该见到亡灵。
    {
        id: 52722,
        event: '你死过一次。诺贝尔的亡灵把你推了回来。',
        grade: 2,
        include: 'EVT?[11504]',
        exclude: 'EVT?[52722]',
        postEvent: '他还需要这副身体，暂时不肯让你死。',
    },
    // 诺贝尔修仙线：吞了诺贝尔（52721）之后若走上修仙，他会用炸药继续修行。
    // 挂"吞了诺贝尔 + 已在修仙途中"，不动原版修仙词条。
    // 数值按一次正经修炼给（金丹一层 10345 是 INT+2 STR+20，无垢筑基 40010 是 STR+20），
    // 否则玩家为了走这条彩蛋线，反而比寻常修仙少拿一大截。
    {
        id: 52723,
        event: '你在洞府里配出一种黄色粉末，点着了。整座山都响了一声。',
        grade: 3,
        include: 'EVT?[52721]&(EVT?[10345,10361,40010,40028])',
        exclude: 'EVT?[52723]',
        effect: { INT: 2, STR: 20 },
        postEvent: 'Explosion är konst（爆炸就是艺术）。',
    },
    // 炸药的实战用途：炸死修士，搜走他的财物。家境按原版斩杀修士"少量资源"的惯例给 +2。
    {
        id: 52724,
        event: '你用炸药炸死了一个筑基修士，拿走了他的储物袋。',
        grade: 2,
        include: 'EVT?[52723]',
        exclude: 'EVT?[52724]',
        effect: { MNY: 2 },
        postEvent: '袋子里有些散碎银钱。',
    },
    // 通用复活风味：三种复活（死者苏生/恶魔交易/诺贝尔）共用。
    // 主文案统一「你复活了。」；风味只写吓一跳 + 亲子互动，不写动作细节。
    // 儿女都有时同权重互斥，引擎按权重随机抽一条；只有一方或都没有时走对应分支。
    // 亲子好坏仍用原版 10283「孩子经常和你吵架」判定；孩子去世（11311）与
    // 不婚不育没孩子一样走护士兜底——没有活着的孩子来吓一跳。
    // 无性别的孩子来源（11240/10272/10621）也补了分支，不再错落到护士身上。
    {
        id: 52730,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT![10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '女儿吓了一跳。她高兴地抱住你。',
    },
    {
        id: 52731,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10268]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '女儿吓了一跳。她脸色不太好看。',
    },
    {
        id: 52732,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT![10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '儿子吓了一跳。他高兴地抱住你。',
    },
    {
        id: 52733,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10269]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '儿子吓了一跳。他脸色不太好看。',
    },
    {
        id: 52735,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10272,11240,10621]&EVT![10268,10269,10283,11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '孩子吓了一跳。抱住你。',
    },
    {
        id: 52736,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&EVT?[10272,11240,10621]&EVT?[10283]&EVT![11311]',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '孩子吓了一跳。脸色不太好看。',
    },
    {
        id: 52737,
        event: '你复活了。',
        grade: 2,
        include: 'EVT?[20000,20001,11504]&(EVT![10268,10269,10272,11240,10621]|EVT?[11311])',
        exclude: 'EVT?[52730,52731,52732,52733,52735,52736,52737]',
        postEvent: '护士吓了一跳。',
    },

    /* -------------------------------------------------------------- *
     * 亲子互动（52801~52804）
     * 原版已有 11311「你的孩子去世」与 10283「孩子经常和你吵架」，
     * 但缺一条把属性与亲子关系连起来的自动分叉。这里按用户选定门槛：
     *  - INT>6 才「经常教孩子写作业」（沿用原版 11398 的门槛）
     *  - INT<4 且吵过架 → 管教不了
     *  - MNY<4 但没吵过 → 家贫听话，望子成龙
     *  - 11311 已发生 → 白发人送黑发人，快乐再减一层
     * 四条互斥，引擎按权重自动抽，玩家不做选择。
     * 前三条是"孩子还在上学"的育儿场景，年龄上限压到 50 岁前
     * （原版同类辅导功课事件最晚也只到 44 岁），80 岁不再教作业。
     * -------------------------------------------------------------- */
    {
        id: 52801,
        event: '你经常教孩子写作业。',
        grade: 1,
        include: 'INT>6&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<50',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: 2 },
        postEvent: '孩子的成绩慢慢跟了上来。',
    },
    {
        id: 52802,
        event: '孩子不听你的话，你也没能力管教。',
        grade: 0,
        include: 'INT<4&EVT?[10283]&EVT?[10268,10269,10272,11240,10621]&EVT![11311]&AGE<50',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: -2 },
    },
    {
        id: 52803,
        event: '你们生活得不怎么样，孩子却很听话。你望子成龙。',
        grade: 1,
        include: 'MNY<4&EVT?[10268,10269,10272,11240,10621]&EVT![10283,11311]&AGE<50',
        exclude: 'EVT?[52801,52802,52803,52804]',
        effect: { SPR: 2, MNY: -1 },
        postEvent: '你把攒下的钱都花在孩子的功课上。',
    },
    {
        id: 52804,
        event: '白发人送黑发人。',
        grade: 1,
        include: 'EVT?[11311]&EVT?[10268,10269,10272,11240,10621]',
        exclude: 'EVT?[52804]',
        effect: { SPR: -1 },
        postEvent: '你再也高兴不起来了。',
    },

    /* -------------------------------------------------------------- *
     * 时间倒流联动（52901~52941）
     * 四条倒流节点各挂一条线，全部读原版事件/天赋当锚点，原版零改动：
     *  - 11468 AGE-5（1133 时光倒流）→ 诺奖抄论文 / 电竞重赛
     *  - 11469 AGE-50（1132 返老还童）→ 高考重考
     *  - 20390 AGE-100（10387 时间大道）→ 先知风味
     *  - 20409 AGE-500（1134 转世重修）→ 转世带记忆
     * 倒流不清 EVT，所以"见过"会一直留着，这是联动的基础。
     * -------------------------------------------------------------- */
    {
        id: 52901,
        event: '电视里在直播诺贝尔奖颁奖。',
        grade: 2,
        include: 'INT>=15&AGE>=25',
        exclude: 'EVT?[52901]',
        postEvent: '获奖论文你记住了。',
    },
    {
        id: 52902,
        event: '你还记得那篇论文。',
        grade: 2,
        include: 'EVT?[52901]&EVT?[11468]&INT>=15',
        exclude: 'EVT?[52902]',
    },
    {
        id: 52903,
        event: '你把那篇论文抄了一遍，署上自己的名字。',
        grade: 2,
        include: 'EVT?[52902]',
        exclude: 'EVT?[52903]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 52904,
        event: '你获得了诺贝尔奖。',
        grade: 3,
        include: 'EVT?[52903]',
        exclude: 'EVT?[52904]',
        effect: { MNY: 1, SPR: 2 },
    },
    {
        id: 52911,
        event: '成绩单发下来了。',
        grade: 0,
        include: 'EVT?[10237]',
        exclude: 'EVT?[52911]',
    },
    {
        id: 52912,
        event: '你记得那张成绩单。',
        grade: 2,
        include: 'EVT?[52911]&EVT?[11469]',
        exclude: 'EVT?[52912]',
    },
    {
        id: 52913,
        event: '你把志愿表重新填了一遍。',
        grade: 2,
        include: 'EVT?[52912]',
        exclude: 'EVT?[52913]',
        branch: [
            { condition: 'INT>=9', event: 52313 },
            { condition: 'INT<9', event: 52314 },
        ],
    },
    {
        id: 52921,
        event: '比赛结束，你在网吧坐了很久。',
        grade: 0,
        include: 'EVT?[10192]',
        exclude: 'EVT?[52921]',
    },
    {
        id: 52922,
        event: '你还记得那场比赛。',
        grade: 1,
        include: 'EVT?[52921]&EVT?[11468]',
        exclude: 'EVT?[52922]',
    },
    {
        id: 52923,
        event: '你重新打进了决赛。',
        grade: 1,
        include: 'EVT?[52922]',
        exclude: 'EVT?[52923]',
    },
    // 重赛不再稳赢：赢/输拆成两条可随机事件，权重 6:4（赢六成、输四成），
    // 两条互斥。赢的那条仍跳原版 10193「连续夺得大奖。」，接回原版退役链。
    {
        id: 52924,
        event: '你又赢了。',
        grade: 1,
        include: 'EVT?[52923]',
        exclude: 'EVT?[52924,52925]',
        branch: [{ condition: 'EVT?[52923]', event: 10193 }],
    },
    {
        id: 52925,
        event: '你还是输了。这次你打得比上次好。',
        grade: 0,
        include: 'EVT?[52923]',
        exclude: 'EVT?[52924,52925]',
        effect: { SPR: 1 },
    },
    {
        id: 52931,
        event: '你记得上一世。',
        grade: 2,
        include: 'EVT?[20409]&INT>=15',
        exclude: 'EVT?[52931]',
        effect: { INT: 2, SPR: 1 },
        postEvent: '你从很小就开始等一个人。',
    },
    {
        id: 52932,
        event: '你按记忆里的地址找过去。',
        grade: 1,
        include: 'EVT?[52931]&AGE>=20',
        exclude: 'EVT?[52932]',
        effect: { SPR: 2 },
        postEvent: '他把你也认出来了。',
    },
    {
        id: 52941,
        event: '你在一百年前醒来。',
        grade: 2,
        include: 'EVT?[20390]',
        exclude: 'EVT?[52941]',
        effect: { SPR: 1 },
        postEvent: '你知道这一百年会发生什么。',
    },
    /* 倒流风味：只有记忆跟着你回去，外面的东西都还没发生。
     * 每条挂一条原版倒流做入口，再联动一个原版锚点，不碰原版词条。 */
    {
        id: 52951,
        event: '由于你的逆天记忆，你记得中奖号码。',
        grade: 2,
        include: 'TLT?[9331]&EVT?[11468,11469,20390,20409]&AGE>=18',
        exclude: 'EVT?[52951]',
        effect: { MNY: 5 },
        postEvent: '你买了两注，中了奖。',
    },
    {
        id: 52952,
        event: '你记得考题和范围。',
        grade: 1,
        include: 'EVT?[11468,11469,20390,20409]&EVT?[10101]',
        exclude: 'EVT?[52952]',
        effect: { INT: 2, SPR: 1 },
        postEvent: '你刻苦训练，努力学习。',
    },
    {
        id: 52953,
        event: '你记得自己生过那场病。',
        grade: 1,
        include: 'EVT?[11468,11469,20390,20409]&EVT?[10003]',
        exclude: 'EVT?[52953]',
        effect: { STR: 2, SPR: 1 },
        postEvent: '那一年你没病。',
    },
    // 比特币与彩票分开：彩票记得号码，立刻中奖；比特币记得会涨，先买进，
    // 再过 4~10 年才涨、才加家境。原来用 AGE>=25 硬卡年龄，倒流后年龄拨回去会等更久；
    // 改用 delay 区间按真实流逝年数计时，首次命中掷定年数，倒流清账本后重新掷——这才是时序联动的落点。
    // 买进本身不给钱，收益延后到 52955。
    {
        id: 52954,
        event: '你记得比特币以后会涨。',
        grade: 2,
        include: 'EVT?[11468,11469,20390,20409]&AGE>=18',
        exclude: 'EVT?[52954]',
        postEvent: '你把钱都换成比特币。',
    },
    {
        id: 52955,
        event: '比特币涨了。',
        grade: 2,
        include: 'EVT?[52954]',
        // 53701 是同样读 52954 的四档结果分流线，两者互斥，避免同一笔比特币结算两次。
        exclude: 'EVT?[52955,53701,53702,53703,53704]',
        delay: [4, 10],
        effect: { MNY: 5 },
        postEvent: '你把比特币卖了。',
    },

    // ——— 北京户口线（53001~53036）———
    // 天赋 1010 天龙人是钥匙。原版铺了幼儿园→双语→人大附中→清北，
    // 但三十岁之后是空的。这里按四个年龄段各做一次判定：
    // 入园(4~8，且原版双语幼儿园已上就跳过) / 中考(12~17) / 高考(18~24) / 三十岁(30~44)。
    // 每阶段一条可抽入口 + 五条 NoRandom 结果，按 家境>智力>颜值>快乐>兜底
    // 的顺序由系统自动分流，玩家不参与选择。智力档接原版人大附中 10946
    // 与清华 11071，原版词条一个字不动词。
    {
        id: 53001,
        event: '你到了入园的年纪。',
        grade: 1,
        // 窗口收窄到 4~8 岁，跟原版双语幼儿园同步；已上过双语幼儿园就不再入园，
        // 保证"只入一个园"，不会 9 岁才入园、和 3 岁幼儿园打架。
        include: 'TLT?[1010]&AGE>=4&AGE<9&EVT![10822,10823]',
        exclude: 'EVT?[53001,10822,10823]',
        branch: [
            { condition: 'MNY>=7', event: 53002 },
            { condition: 'INT>=7', event: 53003 },
            { condition: 'CHR>=7', event: 53004 },
            { condition: 'SPR>=7', event: 53005 },
            { condition: 'EVT?[53001]', event: 53006 },
        ],
    },
    {
        id: 53002,
        event: '你家在学区买了房。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
        postEvent: '对口一所好幼儿园。',
    },
    {
        id: 53003,
        event: '老师让你跳了一级。',
        grade: 1,
        NoRandom: true,
        effect: { INT: 1 },
    },
    {
        id: 53004,
        event: '你被选去拍幼儿园的宣传照。',
        grade: 1,
        NoRandom: true,
        effect: { CHR: 1 },
    },
    {
        id: 53005,
        event: '你在幼儿园里玩得很开心。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
    },
    {
        id: 53006,
        event: '你上了一家普通的幼儿园。',
        grade: 1,
        NoRandom: true,
    },
    {
        id: 53011,
        event: '你能在北京参加中考。',
        grade: 1,
        include: 'TLT?[1010]&AGE>=12&AGE<18',
        exclude: 'EVT?[53011]',
        branch: [
            { condition: 'MNY>=7', event: 53012 },
            { condition: 'INT>=7', event: 53013 },
            { condition: 'CHR>=7', event: 53014 },
            { condition: 'SPR>=7', event: 53015 },
            { condition: 'EVT?[53011]', event: 53016 },
        ],
    },
    {
        id: 53012,
        event: '家里给你报了最贵的补习班。',
        grade: 1,
        NoRandom: true,
        effect: { INT: 1 },
    },
    {
        id: 53013,
        event: '你的分数够了。',
        grade: 2,
        NoRandom: true,
        branch: [{ condition: 'EVT?[53013]', event: 10946 }],
    },
    {
        id: 53014,
        event: '你在学校里很受欢迎。',
        grade: 1,
        NoRandom: true,
        effect: { CHR: 1, SPR: 1 },
    },
    {
        id: 53015,
        event: '你没怎么补课，过得很快活。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
    },
    {
        id: 53016,
        event: '你上了一所普通的中学。',
        grade: 1,
        NoRandom: true,
    },
    {
        id: 53021,
        event: '你能在北京参加高考。',
        grade: 1,
        include: 'TLT?[1010]&AGE>=18&AGE<25',
        // 与 50020/52312 及原版录取互斥，一人只高考一次。
        exclude: 'EVT?[53021,10237,10238,10239,10579,10580,10581,10582,10583,10584,10586,10587,11067,11071,11072,50021,50022,50023,50024,52313,52314,53022,53023,53024,53025,53026]',
        branch: [
            { condition: 'MNY>=7', event: 53022 },
            { condition: 'INT>=9', event: 53023 },
            { condition: 'CHR>=7', event: 53024 },
            { condition: 'SPR>=7', event: 53025 },
            { condition: 'EVT?[53021]', event: 53026 },
        ],
    },
    {
        id: 53022,
        event: '家里出钱，你去了国外读书。',
        grade: 2,
        NoRandom: true,
        effect: { INT: 2, MNY: -2 },
    },
    {
        id: 53023,
        event: '你的分数够上清华。',
        grade: 3,
        NoRandom: true,
        branch: [{ condition: 'EVT?[53023]', event: 11071 }],
    },
    {
        id: 53024,
        event: '你在大学里谈了一场恋爱。',
        grade: 1,
        NoRandom: true,
        effect: { CHR: 1, SPR: 1 },
    },
    {
        id: 53025,
        event: '你上了一所离家近的大学。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
    },
    {
        id: 53026,
        event: '你上了一所普通的大学。',
        grade: 1,
        NoRandom: true,
    },
    {
        id: 53031,
        event: '你三十岁了，户口还在北京。',
        grade: 1,
        include: 'TLT?[1010]&AGE>=30&AGE<45',
        exclude: 'EVT?[53031]',
        branch: [
            { condition: 'MNY>=8', event: 53032 },
            { condition: 'INT>=9', event: 53033 },
            { condition: 'CHR>=8', event: 53034 },
            { condition: 'SPR>=8', event: 53035 },
            { condition: 'EVT?[53031]', event: 53036 },
        ],
    },
    {
        id: 53032,
        event: '家里凑了首付，你在北京买了房。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: -3, SPR: 3 },
        postEvent: '从此你不用再解释户口的事。',
    },
    {
        id: 53033,
        event: '你靠学历留在了北京。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: 1, SPR: 1 },
        postEvent: '租的房子离公司很近。',
    },
    {
        id: 53034,
        event: '你结了婚，对方也是北京人。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 2 },
    },
    {
        id: 53035,
        event: '你觉得在哪都一样，回了老家。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 2, MNY: -1 },
        postEvent: '户口本还留着。',
    },
    {
        id: 53036,
        event: '你住在燕郊，每天通勤两小时去北京上班。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: -2 },
    },

    // ——— 红传承：出生与家族政治风味（53327~53336）———
    // 只挂 9332，按年龄窗口可抽。用户要的是"家族人讲述政治、后面治国理政出成果"：
    // 童年听大人说话、少年见过来人、成年旁听与签字、晚年看成果。白描不加评论。
    {
        id: 53327,
        event: '你出生在北京。',
        grade: 2,
        include: 'TLT?[9332]&AGE<1',
        exclude: 'EVT?[53327]',
        effect: { SPR: 1 },
    },
    {
        id: 53328,
        event: '饭桌上的话题，你从小听到大。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53328]',
        effect: { INT: 1 },
    },
    {
        id: 53329,
        event: '家里的电话，你很早就学会了不追问。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=6&AGE<16',
        exclude: 'EVT?[53329]',
        effect: { SPR: 1 },
    },
    {
        id: 53330,
        event: '长辈当着你的面谈事，你只负责倒茶。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=10&AGE<20',
        exclude: 'EVT?[53330]',
        effect: { CHR: 1 },
    },
    {
        id: 53331,
        event: '有人来家里，父亲让你叫伯伯。你后来才知道那是哪一级。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=12&AGE<22',
        exclude: 'EVT?[53331]',
        effect: { INT: 1 },
    },
    {
        id: 53332,
        event: '你旁听了一次会，全程没说话。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=22&AGE<40',
        exclude: 'EVT?[53332]',
        effect: { INT: 1, CHR: 1 },
    },
    {
        id: 53333,
        event: '一份文件递到你手上，你签了字。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=30&AGE<50',
        exclude: 'EVT?[53333]',
        effect: { MNY: 1, CHR: 1 },
    },
    {
        id: 53334,
        event: '你早年定下的事，如今还在办。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=50&AGE<70',
        exclude: 'EVT?[53334]',
        effect: { SPR: 2 },
    },
    {
        id: 53335,
        event: '有人整理材料，把你的名字写进了那几年。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=60&AGE<90',
        exclude: 'EVT?[53335]',
        effect: { CHR: 2 },
    },
    {
        id: 53336,
        event: '后辈问起当年，你说，都是大家一起做的。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=65&AGE<90',
        exclude: 'EVT?[53336]',
        effect: { SPR: 1, CHR: 1 },
    },

    // ——— 红的传承单独事件（53301~53304）———
    // 9332 自带的故事，只挂 TLT?[9332]。绑定天龙人后这些也会一起出现，
    // 但两类事件分开写，将来绑定方式变了仍能各自成立。
    {
        id: 53301,
        event: '你从小就知道，有些事不用问。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53301]',
        effect: { SPR: 1 },
    },
    {
        id: 53302,
        event: '大人带你见过一次世面。你没看懂，但记住了。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=12&AGE<18',
        exclude: 'EVT?[53302]',
        effect: { CHR: 1 },
    },
    {
        id: 53303,
        event: '同学家里是做什么的，你一眼就看得出来。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=12&AGE<22',
        exclude: 'EVT?[53303]',
        effect: { INT: 1 },
    },
    {
        id: 53304,
        event: '家里的事，你从不往外说。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=18&AGE<90',
        exclude: 'EVT?[53304]',
        effect: { SPR: 1 },
    },

    // ——— 红二代幼儿期（53314~53317）———
    // 只挂 9332，按年龄窗口可抽。用户要大胆反映真实情况：幼儿园的差别、
    // 出门的排场、家里来往的人、学校里没人敢惹，都是白描，不加评论。
    {
        id: 53314,
        event: '幼儿园的阿姨记得你爸妈的单位，对你格外客气。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53314]',
        effect: { CHR: 1 },
    },
    {
        id: 53315,
        event: '你小时候坐的车，从来不按喇叭。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=4&AGE<12',
        exclude: 'EVT?[53315]',
        effect: { SPR: 1 },
    },
    {
        id: 53316,
        event: '家里来往的人，你从小就知道该叫叔叔还是伯伯。',
        grade: 1,
        include: 'TLT?[9332]&AGE>=6&AGE<16',
        exclude: 'EVT?[53316]',
        effect: { INT: 1 },
    },
    {
        id: 53317,
        event: '别的小孩抢不过你，没人告诉你是为什么。',
        grade: 2,
        include: 'TLT?[9332]&AGE>=6&AGE<14',
        exclude: 'EVT?[53317]',
        effect: { CHR: 1, SPR: 1 },
    },

    // ——— 王炸线（53401~53412）———
    // 红传承 + 天龙人双钥匙。绑定后天龙人必在，但条件仍写双钥匙，
    // 让这条线的归属在条件串里一眼可见。原版词条一个字不动。
    {
        id: 53401,
        event: '双语幼儿园的学费单，你一次都没见过。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&EVT?[10822]&AGE>=4&AGE<12',
        exclude: 'EVT?[53401]',
        effect: { SPR: 2 },
    },
    {
        id: 53402,
        event: '园长记得你的名字，也记得你家里人的名字。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=4&AGE<12',
        exclude: 'EVT?[53402]',
        effect: { CHR: 1 },
    },
    {
        id: 53403,
        event: '你的同桌家里，也认识你家里人。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18',
        exclude: 'EVT?[53403]',
        effect: { CHR: 1 },
    },
    {
        id: 53404,
        event: '老师问你长大想做什么。你说没想过。',
        grade: 1,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18',
        exclude: 'EVT?[53404]',
        effect: { SPR: 1 },
    },
    {
        id: 53405,
        event: '学校组织参观。你以前来过。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18',
        exclude: 'EVT?[53405]',
        effect: { INT: 1 },
    },
    {
        id: 53406,
        event: '有人想把孩子调到你那个班。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=12&AGE<18',
        exclude: 'EVT?[53406]',
        effect: { MNY: 1 },
    },
    {
        id: 53407,
        event: '你的分数够了，家里也够。',
        grade: 3,
        include: 'TLT?[9332]&TLT?[1010]&EVT?[10946]',
        exclude: 'EVT?[53407]',
        effect: { INT: 2 },
        postEvent: '你进了人大附中，跟当年一样。',
    },
    {
        id: 53408,
        event: '填志愿那天，没人催你。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=18&AGE<25',
        exclude: 'EVT?[53408]',
        effect: { SPR: 1 },
    },
    {
        id: 53409,
        event: '第一份工作，家里没问你。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=22',
        exclude: 'EVT?[53409]',
        effect: { MNY: 2 },
    },
    {
        id: 53410,
        event: '同事管你叫某哥。你没纠正。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=22',
        exclude: 'EVT?[53410]',
        effect: { CHR: 1 },
    },
    {
        id: 53411,
        event: '相亲对象家里，跟你家是世交。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=25&AGE<40',
        exclude: 'EVT?[53411]',
        effect: { CHR: 1, SPR: 1 },
    },
    {
        id: 53412,
        event: '孩子在最好的学校读书，跟当年的你一样。',
        grade: 2,
        include: 'TLT?[9332]&TLT?[1010]&AGE>=40&EVT?[10268,10269,10272,11240,10621]',
        exclude: 'EVT?[53412]',
        effect: { SPR: 2 },
    },

    // ——— 红传承高位线（53305~53319）———
    // 关键岗位和后半段治国事件都只留给 9332，
    // 1116 的普通人线最高只到科室负责人/借调/闲职。
    // 这是本地小游戏，词只为风味：53306 人大、53318 全票当选主席、53319 总书记、
    // 53307 主席令、53308 出访美国签联合公报；53310~53313 写治国题材，
    // 反腐败、超级大国、思潮渗透、生育率，胜利与代价都配数值。
    {
        id: 53305,
        event: '家里给你安排了一个关键岗位。',
        grade: 3,
        include: 'TLT?[9332]&AGE>=28&AGE<90',
        exclude: 'EVT?[53305]',
        effect: { MNY: 2, CHR: 1 },
    },
    // ——— 地方任职风险分支（53320~53326）———
    // 做到省委书记/省长后，由属性自动判定是被现任拿下还是稳住，
    // 玩家不参与选择。被拿下的人进不了后面的人大链，仕途断在这里，
    // 后半段走私人监狱、被看管、无聊的下半辈子，和上升链彻底分开。
    {
        id: 53320,
        event: '你做上了省委书记，一方水土都归你管。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53305]&AGE>=32&AGE<90',
        exclude: 'EVT?[53320]',
        effect: { MNY: 2, CHR: 1 },
        branch: [
            { condition: 'INT>=8&CHR>=8', event: 53321 },
            { condition: 'INT<8|CHR<8', event: 53322 },
        ],
    },
    {
        id: 53321,
        event: '换届那关你稳稳过了，没人动得了你。',
        grade: 3,
        NoRandom: true,
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53322,
        event: '在一场关于中国最高权力的斗争中，你作为省长/省党委书记被现任主席以贪污罪拿下。',
        grade: 2,
        NoRandom: true,
        effect: { MNY: -5, CHR: -3, SPR: -5 },
    },
    {
        id: 53323,
        event: '调查组进驻了你原来的办公室。',
        grade: 2,
        include: 'EVT?[53322]&AGE>=34&AGE<90',
        exclude: 'EVT?[53323]',
        effect: { SPR: -2, MNY: -2 },
    },
    // 被拿下之后：私人监狱、被看管、无聊的下半辈子。
    // 这一段接在 53322 之后，和仕途上升链彻底分开，进不了人大。
    {
        id: 53324,
        event: '你被送进了一座私人监狱。',
        grade: 2,
        include: 'EVT?[53323]&AGE>=36&AGE<90',
        exclude: 'EVT?[53324]',
        effect: { MNY: -3, CHR: -2, SPR: -3 },
    },
    {
        id: 53325,
        event: '有人看着你，你走到哪儿都有人跟着。',
        grade: 1,
        include: 'EVT?[53324]&AGE>=42&AGE<90',
        exclude: 'EVT?[53325]',
        effect: { SPR: -2, INT: -1 },
    },
    {
        id: 53326,
        event: '日子一天天地过，没有什么事发生。',
        grade: 1,
        include: 'EVT?[53325]&AGE>=50&AGE<90',
        exclude: 'EVT?[53326]',
        effect: { SPR: -4, CHR: -1 },
    },
    {
        id: 53306,
        event: '你主持召开了一次全国人民代表大会。',
        grade: 3,
        include: 'EVT?[53305,53321]&EVT![53322]&AGE>=38&AGE<90',
        exclude: 'EVT?[53306]',
        effect: { CHR: 2 },
    },
    {
        id: 53318,
        event: '借助你和你家族的政治力量和人脉，你以全票当选了中华人民共和国主席。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53306]&AGE>=40&AGE<90',
        exclude: 'EVT?[53318]',
        effect: { SPR: 5, CHR: 3, MNY: 3 },
    },
    {
        id: 53319,
        event: '你成功当选了党中央总书记。',
        grade: 3,
        include: 'EVT?[53318]&AGE>=43&AGE<90',
        exclude: 'EVT?[53319]',
        effect: { SPR: 4, CHR: 2, MNY: 2 },
    },
    {
        id: 53307,
        event: '你签发了第一道主席令。',
        grade: 3,
        include: 'EVT?[53306,53318,53319]&AGE>=45&AGE<90',
        exclude: 'EVT?[53307]',
        effect: { MNY: 3, SPR: 2 },
    },
    {
        id: 53308,
        event: '你出访了美国，并和美国总统签订了联合公报。',
        grade: 3,
        include: 'EVT?[53307]&AGE>=52&AGE<90',
        exclude: 'EVT?[53308]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53309,
        event: '回国那天，门口站满了人。',
        grade: 3,
        include: 'EVT?[53308]&AGE>=55&AGE<90',
        exclude: 'EVT?[53309]',
        effect: { SPR: 2, CHR: 1 },
    },

    // ——— 治国线（53310~53313）———
    // 红传承线后半段，按用户给的原文写，胜利与代价都配数值。
    // 逐级挂前一级 + 年龄门槛，一年最多一件，不连锁跑完。
    {
        id: 53310,
        event: '你领导了反腐败斗争，清理了一批地方大员。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53309]&AGE>=58&AGE<90',
        exclude: 'EVT?[53310]',
        effect: { SPR: 3, MNY: 3 },
    },
    {
        id: 53311,
        event: '在你的英明领导下，中国成为世界上唯一的超级大国，形成了以中国为核心的世界和平局面。',
        grade: 3,
        include: 'EVT?[53310]&AGE>=60&AGE<90',
        exclude: 'EVT?[53311]',
        effect: { SPR: 4, MNY: 2 },
    },
    {
        id: 53312,
        event: '你对西方白左思想的渗透感到担忧。',
        grade: 3,
        include: 'EVT?[53311]&AGE>=62&AGE<90',
        exclude: 'EVT?[53312]',
        effect: { SPR: -2 },
    },
    {
        id: 53313,
        event: '新一代年轻人的生育率和结婚意愿显著降低，社会矛盾加剧，你感到很头疼。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=64&AGE<90',
        exclude: 'EVT?[53313]',
        effect: { SPR: -3 },
    },
    {
        id: 53337,
        event: '常有年轻人抱怨党和国家的声音传到耳边，你一点都不关心。',
        grade: 3,
        include: 'EVT?[53312]&AGE>=68&AGE<90',
        exclude: 'EVT?[53337]',
        effect: { SPR: -1, CHR: -1 },
    },
    {
        id: 53338,
        event: '你取消了任期制度，国内有不少人很不满意。',
        grade: 3,
        include: 'EVT?[53337]&AGE>=72&AGE<90',
        exclude: 'EVT?[53338]',
        effect: { SPR: -2, CHR: -2 },
    },

    // ——— 元首外交线（53339~53350）———
    // 接在出访美国 53308 之后。用户要的手法：按新闻上的大场面白描短句，
    // 峰会、巨头会面、五常、联合国，不评论、不加感情词。只挂 9332，
    // 按年龄逐级进池，引用原版 11432「印度成为联合国第六常」，原版一字不动。
    // 秘书长机制按事实写：安理会推荐、联大任命，五常各有一票否决；
    // 按地区轮换惯例秘书长一般不出自五常，所以主角不当秘书长，只行使否决权。
    {
        id: 53339,
        event: '你出席了二十国集团峰会，坐在第一排。',
        grade: 3,
        include: 'TLT?[9332]&EVT?[53308]&AGE>=56&AGE<90',
        exclude: 'EVT?[53339]',
        effect: { CHR: 2, SPR: 1 },
    },
    {
        id: 53340,
        event: '几位大国领导人和你私下见了面，照片是后来才登出来的。全世界震惊你的影响力。',
        grade: 3,
        include: 'EVT?[53339]&AGE>=58&AGE<90',
        exclude: 'EVT?[53340]',
        effect: { CHR: 2, MNY: 1 },
    },
    {
        id: 53341,
        event: '议程上，你的发言排在第一位。',
        grade: 3,
        include: 'EVT?[53340]&AGE>=60&AGE<90',
        exclude: 'EVT?[53341]',
        effect: { CHR: 2, SPR: 1 },
    },
    {
        id: 53342,
        event: '两国代表为一句话争了半个钟头，最后休会。',
        grade: 3,
        include: 'EVT?[53341]&AGE>=61&AGE<90',
        exclude: 'EVT?[53342]',
        effect: { CHR: 2, INT: 1 },
    },
    {
        id: 53343,
        event: '几个常任理事国先后打来电话，你让秘书记在日程表上。',
        grade: 3,
        include: 'EVT?[53342]&AGE>=62&AGE<90',
        exclude: 'EVT?[53343]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53344,
        event: '联合国大会上，你发言时，会场安静得能听见翻纸的声音。',
        grade: 3,
        include: 'EVT?[53343]&AGE>=64&AGE<90',
        exclude: 'EVT?[53344]',
        effect: { CHR: 3, SPR: 1 },
    },
    {
        id: 53345,
        event: '印度成为联合国第六常，你投了赞成票。',
        grade: 3,
        include: 'EVT?[53344]&EVT?[11432]&AGE>=66&AGE<90',
        exclude: 'EVT?[53345]',
        effect: { CHR: 2, MNY: 2 },
    },
    {
        id: 53346,
        event: '安理会上，你手里有一张否决票。',
        grade: 3,
        include: 'EVT?[53344]&AGE>=68&AGE<90',
        exclude: 'EVT?[53346]',
        effect: { CHR: 3, SPR: 2 },
    },
    {
        id: 53347,
        event: '秘书长的遴选卡住了，五个常任理事国各有一张否决票。',
        grade: 3,
        include: 'EVT?[53346]&AGE>=70&AGE<90',
        exclude: 'EVT?[53347]',
        effect: { CHR: 2, MNY: 1 },
    },
    {
        id: 53348,
        event: '有个候选人只差你一张票，你没点头。',
        grade: 3,
        include: 'EVT?[53347]&AGE>=72&AGE<90',
        exclude: 'EVT?[53348]',
        effect: { CHR: 2, SPR: -1 },
    },
    {
        id: 53349,
        event: '你出访的行程，提前一周就登在了报纸上。',
        grade: 3,
        include: 'EVT?[53346]&AGE>=74&AGE<90',
        exclude: 'EVT?[53349]',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53350,
        event: '任期取消后，你没再有卸任那天。会照旧开，日子照旧过。',
        grade: 3,
        include: 'EVT?[53348]&AGE>=78&AGE<90',
        exclude: 'EVT?[53350]',
        effect: { SPR: 2, CHR: 2 },
    },

    // ——— 官员线（53501~53538）———
    // 入口向所有考上公务员的人开放：抽到 1116 是保底考上，没抽到靠运气考上也能进。
    // 只有红传承 9332 排除在外——那条线走 53301~53350 高位，不稀释成普通人基层。
    // 原版 11127 考上公务员是入口；普通人只有三条上升路：
    // 熬资历、送钱、被异性上司赏识。中途会被举报或被伴侣发现，
    // 伴侣原谅和不原谅都掉快乐，只是掉的多少不同。
    // 全程用虚构单位与职级，不写现实政治头衔。
    // 9007 社交牛人给每次升官一个高权重副本，普通版本在天赋命中时退出。
    // 入口严格走原版 11125：必须先考上大学才能开始考公。1116「为人民服务」
    // 只保底考上（排除 11126），不保底"能考"；没上大学的人不另开入口。
    {
        id: 53501,
        event: '你被分到了基层。',
        grade: 2,
        include: 'EVT?[11127]',
        exclude: 'EVT?[53501]|TLT?[9332]',
        effect: { SPR: 1 },
        branch: [
            { condition: 'MNY>=7', event: 53513 },
            { condition: 'CHR>=8&EVT?[10001]', event: 53516 },
            { condition: 'CHR>=8&EVT?[10002]', event: 53537 },
            { condition: 'INT>=7', event: 53502 },
            { condition: 'MNY<7&CHR<8&INT<7', event: 53523 },
        ],
    },
    // 熬资历：最慢，但最干净。每一级挂前一级 + 年龄/属性，逐年进池。
    {
        id: 53502,
        event: '基层两年，你见了不少人。',
        grade: 2,
        include: 'EVT?[53501]&EVT![53513,53516,53523,53537]',
        exclude: 'EVT?[53502]',
        effect: { INT: 1 },
    },
    {
        id: 53503,
        event: '有人问你愿不愿意去更难的地方。',
        grade: 2,
        include: 'EVT?[53502]&AGE>=26',
        exclude: 'EVT?[53503]',
        effect: { SPR: 1 },
    },
    {
        id: 53504,
        event: '你被列进了后备名单。',
        grade: 2,
        include: 'EVT?[53503]&AGE>=30',
        exclude: 'EVT?[53504]',
    },
    {
        id: 53505,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35',
        exclude: 'EVT?[53505]|TLT?[9007]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53506,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=45&INT>=9',
        exclude: 'EVT?[53506]|TLT?[9007]',
        effect: { MNY: 1 },
    },
    {
        id: 53507,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506,53532]&AGE>=50',
        exclude: 'EVT?[53507]|TLT?[9007]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53508,
        event: '你没等到借调，成了单位里最老的那个人。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=55&EVT![53506,53532]',
        exclude: 'EVT?[53508]',
        effect: { SPR: 1 },
    },
    {
        id: 53509,
        event: '你领着退休金，日子一天天过。',
        grade: 2,
        include: 'EVT?[53507,53533]&AGE>=58',
        exclude: 'EVT?[53509]|TLT?[9007]',
        effect: { SPR: 2 },
    },
    {
        id: 53526,
        event: '世界变得很快，你只看得懂新闻标题。',
        grade: 1,
        include: 'EVT?[53509,53534]&AGE>=65',
        exclude: 'EVT?[53526]',
        effect: { SPR: 1 },
    },
    // 送钱：起步快，旧账也来得快。
    {
        id: 53513,
        event: '你把奖金装进信封，放在桌上。',
        grade: 2,
        include: 'EVT?[53501]&MNY>=7',
        exclude: 'EVT?[53513]',
        effect: { MNY: -2, SPR: -1 },
    },
    {
        id: 53514,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30',
        exclude: 'EVT?[53514]|TLT?[9007]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53515,
        event: '有人开始翻旧账。',
        grade: 2,
        include: 'EVT?[53514,53535]&AGE>=38',
        exclude: 'EVT?[53515]',
        effect: { SPR: -1 },
    },
    // 上司赏识：先看男女，上司性别相反，文案也分开写。
    {
        id: 53516,
        event: '女上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8&EVT?[10001]',
        exclude: 'EVT?[53516]',
        effect: { CHR: 1 },
    },
    {
        id: 53537,
        event: '男上司总在下班后找你谈话。',
        grade: 2,
        include: 'EVT?[53501]&CHR>=8&EVT?[10002]',
        exclude: 'EVT?[53537]',
        effect: { CHR: 1 },
    },
    {
        id: 53517,
        event: '权色交易。她要的不是报表，是你。',
        grade: 2,
        include: 'EVT?[53516]&AGE>=28',
        exclude: 'EVT?[53517]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53538,
        event: '权色交易。他要的不是报表，是你。',
        grade: 2,
        include: 'EVT?[53537]&AGE>=28',
        exclude: 'EVT?[53538]',
        effect: { MNY: 1, SPR: -1 },
    },
    {
        id: 53518,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517,53538]&AGE>=32',
        exclude: 'EVT?[53518]|TLT?[9007]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53519,
        event: '伴侣看到了那条消息。',
        grade: 2,
        include: 'EVT?[53517,53538]&EVT?[10229,10235,10236,10611,10612,11093,11171]&AGE>=33',
        exclude: 'EVT?[53519]',
        effect: { SPR: -2 },
        branch: [
            { condition: 'CHR>=8', event: 53521 },
            { condition: 'CHR<8', event: 53522 },
        ],
    },
    {
        id: 53521,
        event: '对方说，先别告诉你妈。',
        grade: 1,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53521]',
        effect: { SPR: -1 },
    },
    {
        id: 53522,
        event: '你把手机摔了，谁也没再提。',
        grade: 0,
        include: 'EVT?[53519]',
        exclude: 'EVT?[53522]',
        effect: { SPR: -3, CHR: -1 },
    },
    // 举报：送钱与上司赏识两条捷径共用，都是真风险，不是冤枉。
    {
        id: 53510,
        event: '有人举报了你。',
        grade: 2,
        include: '(EVT?[53514,53535]|EVT?[53517,53538])&AGE>=40',
        exclude: 'EVT?[53510]',
        effect: { SPR: -2 },
    },
    // 查实→开除→判刑→出狱→找工作做成一条 NoRandom 连锁：
    // 每一级只由前一级 branch 触发，同一年一气呵成，不会隔几年还串回基层。
    {
        id: 53511,
        event: '查了半年，你被开除了党籍。',
        grade: 2,
        include: 'EVT?[53510]',
        exclude: 'EVT?[53511]',
        effect: { SPR: -3, MNY: -2, CHR: -2 },
        branch: [{ condition: 'EVT?[53511]', event: 53512 }],
    },
    {
        id: 53512,
        event: '你被判了两年。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: -2, MNY: -2 },
        branch: [{ condition: 'EVT?[53512]', event: 53524 }],
    },
    {
        id: 53524,
        event: '你出来了，街上的招牌换了一批。',
        grade: 1,
        NoRandom: true,
        effect: { SPR: 1 },
        branch: [{ condition: 'EVT?[53524]', event: 53525 }],
    },
    {
        id: 53525,
        event: '你找了份工作，日子又和从前一样。',
        grade: 1,
        NoRandom: true,
    },
    // 没本钱也没门路：留在原地，也是一种现实。
    {
        id: 53523,
        event: '你在基层一待就是十年。',
        grade: 1,
        include: 'EVT?[53501]&MNY<7&CHR<8&INT<7',
        exclude: 'EVT?[53523]',
        effect: { SPR: -1 },
    },
    // 社交牛人副本：每次升官都多一条高权重事件，普通版在天赋命中时不进池。
    {
        id: 53531,
        event: '你熬成了科室负责人。',
        grade: 2,
        include: 'EVT?[53504]&AGE>=35&TLT?[9007]',
        exclude: 'EVT?[53531,53505]',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53532,
        event: '上级单位借调你帮忙。',
        grade: 2,
        include: 'EVT?[53505,53531]&AGE>=45&INT>=9&TLT?[9007]',
        exclude: 'EVT?[53532,53506]',
        effect: { MNY: 1 },
    },
    {
        id: 53533,
        event: '你在借调的岗位上留了下来。',
        grade: 2,
        include: 'EVT?[53506,53532]&AGE>=50&TLT?[9007]',
        exclude: 'EVT?[53533,53507]',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53534,
        event: '你领着退休金，日子一天天过。',
        grade: 2,
        include: 'EVT?[53507,53533]&AGE>=58&TLT?[9007]',
        exclude: 'EVT?[53534,53509]',
        effect: { SPR: 2 },
    },
    {
        id: 53535,
        event: '你被调去了好一点的岗位。',
        grade: 2,
        include: 'EVT?[53513]&AGE>=30&TLT?[9007]',
        exclude: 'EVT?[53535,53514]',
        effect: { MNY: 2, SPR: -1 },
    },
    {
        id: 53536,
        event: '你被调到了上司身边。',
        grade: 3,
        include: 'EVT?[53517,53538]&AGE>=32&TLT?[9007]',
        exclude: 'EVT?[53536,53518]',
        effect: { MNY: 2, SPR: -1 },
    },

    /* -------------------------------------------------------------- *
     * 电竞线扩展（53601~53657）
     *
     * 原版电竞线只有农村入口：10188/10194/10190 全挂 10009。
     * 这里从自创侧补城市入口，仍用原版天赋 1039 当钥匙；
     * 没有 1039 的人，智力/体质/颜值/快乐任一项够高也能挨门，
     * 判定阈值与下面六个项目的分流条件一一对应，不靠玩家点选。
     * 9332 红传承线排除在外，免得王炸人生稀释到职业比赛。
     *
     * 项目不设玩家选项：53610 按性别/属性自动分流到七个 NoRandom 旗标，
     * 每个旗标再开自己的联赛结果。女性只走第五人格 IVL（用户设定），
     * 原版 10191/10192/10193 仍是共同主线。
     * -------------------------------------------------------------- */
    {
        id: 53601,
        event: '同学把手机递过来，你在排位里打了一晚上。',
        grade: 0,
        include: 'EVT?[10010]&AGE>=10&AGE<16&(TLT?[1039]|(INT>=9&STR>=3)|(STR>=9)|(STR>=7&CHR>=8)|(CHR>=8)|(SPR>=8))',
        exclude: 'TLT?[9332]|EVT?[53601,10188,10194,10190,10191,10192,10942]',
        effect: { SPR: 1 },
        postEvent: '你开始在游戏里熬夜。',
    },
    {
        id: 53602,
        event: '你用攒下的零花钱买了台二手电脑。',
        grade: 0,
        include: 'EVT?[53601]&AGE>=12&AGE<19',
        exclude: 'EVT?[53602]',
        effect: { MNY: -1, SPR: 1 },
    },
    {
        id: 53603,
        event: '你在网赛里打出了名次，战队教练加了你。',
        grade: 1,
        include: 'EVT?[53602]&EVT![10191]&AGE>=15&AGE<21',
        exclude: 'EVT?[53603]',
        branch: [{ condition: 'EVT?[53602]', event: 10191 }],
    },
    {
        id: 53610,
        event: '训练室墙上贴着赛程表，你的名字在首发名单里。',
        grade: 1,
        include: 'EVT?[10191]&AGE>=17&AGE<25',
        exclude: 'EVT?[53610,53611,53612,53613,53614,53615,53616,53617]',
        postEvent: '教练把项目表推过来，指着其中一行。',
        // 按用户设定：本局里女性职业选手只走第五人格线。
        // 现实对应是 IVL 现役唯一的女首发穆欣月（桃晚安），
        // 不把这些现实人名写进游戏，只写这条线的位置。
        branch: [
            { condition: 'EVT?[10002]', event: 53617 },
            { condition: 'INT>=11&STR>=8', event: 53611 },
            { condition: 'INT>=9', event: 53612 },
            { condition: 'STR>=9', event: 53613 },
            { condition: 'STR>=7&CHR>=8', event: 53614 },
            { condition: 'CHR>=8|SPR>=8', event: 53615 },
            { condition: 'EVT?[10191]', event: 53616 },
        ],
    },
    // 六个项目旗标只由 53610 的 branch 触发，不进随机池。
    {
        id: 53611,
        event: '你开始打 DOTA2。',
        grade: 1,
        NoRandom: true,
        postEvent: '训练赛从晚上打到天亮。',
        effect: { SPR: -1 },
    },
    {
        id: 53612,
        event: '你开始打英雄联盟。',
        grade: 1,
        NoRandom: true,
        postEvent: '教练让你把每一波兵线背下来。',
        effect: { INT: 1, SPR: -1 },
    },
    {
        id: 53613,
        event: '你开始打无畏契约。',
        grade: 1,
        NoRandom: true,
        postEvent: '每天五百次压枪，手腕肿了。',
        effect: { STR: 1, SPR: -1 },
    },
    {
        id: 53614,
        event: '你开始打 CS2。',
        grade: 1,
        NoRandom: true,
        postEvent: '你对着墙练了一年爆头线。',
        effect: { STR: 1, SPR: -1 },
    },
    {
        id: 53615,
        event: '你开始打王者荣耀。',
        grade: 0,
        NoRandom: true,
        postEvent: '手机屏幕上磨出了茧。',
        effect: { SPR: 1, STR: -1 },
    },
    {
        id: 53616,
        event: '你开始打和平精英。',
        grade: 0,
        NoRandom: true,
        postEvent: '你把每张地图的跳点都背熟了。',
        effect: { STR: 1, SPR: -1 },
    },
    {
        id: 53617,
        event: '你开始打第五人格。',
        grade: 1,
        NoRandom: true,
        postEvent: '你练的是求生者，机械师。',
        effect: { SPR: 1 },
    },
    // 英雄联盟：LPL。先试训，再按属性自动分到五支队伍，不写死一个队名。
    {
        id: 53642,
        event: '冬季转会期，你收到 LPL 的试训通知。',
        grade: 1,
        include: 'EVT?[53612]&AGE>=19&AGE<32',
        exclude: 'EVT?[53642,53621,53643,53644,53645,53646]',
        branch: [
            { condition: 'SPR>=8&CHR>=8', event: 53621 },
            { condition: 'INT>=11', event: 53643 },
            { condition: 'STR>=9', event: 53644 },
            { condition: 'CHR>=9', event: 53645 },
            { condition: 'EVT?[53612]', event: 53646 },
        ],
    },
    {
        id: 53621,
        event: '你在 BLG 的试训名单里留到了最后。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53621]',
        NoRandom: true,
        postEvent: '冬季转会期结束，你的 ID 出现在首发名单上。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53643,
        event: '你加入了 JDG。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53643]',
        NoRandom: true,
        postEvent: '你用三个月把英雄池练到了五个。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53644,
        event: '你加入了 TES。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53644]',
        NoRandom: true,
        postEvent: '训练赛结束，你把对线细节写满一页。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53645,
        event: '你加入了 WBG。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53645]',
        NoRandom: true,
        postEvent: '第一次首发，你打满了三十分钟。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53646,
        event: '你从 EDG 的二队升上了一队。',
        grade: 2,
        include: 'EVT?[53642]&AGE>=19&AGE<32',
        exclude: 'EVT?[53646]',
        NoRandom: true,
        postEvent: '老队员把训练赛的录像拷给了你。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53622,
        event: '夏季赛决赛第五局，你打满了最后一场团战。',
        grade: 3,
        include: 'EVT?[53612]&EVT?[53621,53643,53644,53645,53646]&EVT?[10193]&AGE>=20&AGE<36',
        exclude: 'EVT?[53622]',
        postEvent: '训练室里复盘过无数遍的那一波，你打出来了。',
        effect: { SPR: 2 },
    },
    // 王者荣耀：KPL
    {
        id: 53623,
        event: '你打进了 KPL。',
        grade: 2,
        include: 'EVT?[53615]&AGE>=18&AGE<30',
        exclude: 'EVT?[53623]',
        postEvent: '比赛在城里打，场馆坐满了人。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53624,
        event: 'KPL 的年度总决赛在成都打。',
        grade: 3,
        include: 'EVT?[53615]&EVT?[53623]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53624]',
        postEvent: '你听了三遍主持人念你的名字。',
        effect: { SPR: 2 },
    },
    // 无畏契约：VCT CN
    {
        id: 53625,
        event: '你打进了 VCT CN。',
        grade: 2,
        include: 'EVT?[53613]&AGE>=19&AGE<32',
        exclude: 'EVT?[53625]',
        postEvent: '第一场国际赛，你打出了两张地图。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53626,
        event: 'VCT CN 的赛季结束了。',
        grade: 3,
        include: 'EVT?[53613]&EVT?[53625]&EVT?[10193]&AGE>=20&AGE<35',
        exclude: 'EVT?[53626]',
        postEvent: '你把比赛录像看了三遍。',
        effect: { SPR: 2 },
    },
    // DOTA2：TI
    {
        id: 53627,
        event: '你拿到了 TI 的门票。',
        grade: 2,
        include: 'EVT?[53611]&AGE>=19&AGE<34',
        exclude: 'EVT?[53627]',
        postEvent: '门票开售几分钟就没了。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53628,
        event: 'TI 的小组赛打完了。',
        grade: 3,
        include: 'EVT?[53611]&EVT?[53627]&EVT?[10193]&AGE>=20&AGE<38',
        exclude: 'EVT?[53628]',
        postEvent: '你在休息室里睡了一觉。',
        effect: { SPR: 2 },
    },
    // CS2：国际邀请赛
    {
        id: 53629,
        event: '你开始打 CS2 的职业比赛。',
        grade: 2,
        include: 'EVT?[53614]&AGE>=19&AGE<32',
        exclude: 'EVT?[53629]',
        postEvent: '队伍去了欧洲打邀请赛。',
        effect: { MNY: 1, SPR: 1 },
    },
    {
        id: 53630,
        event: '你在 CS2 邀请赛上打进了淘汰赛。',
        grade: 3,
        include: 'EVT?[53614]&EVT?[53629]&EVT?[10193]&AGE>=20&AGE<35',
        exclude: 'EVT?[53630]',
        postEvent: '回去的飞机上，你一直在看回放。',
        effect: { SPR: 2 },
    },
    // 和平精英：PEL
    {
        id: 53631,
        event: '你打进了 PEL。',
        grade: 2,
        include: 'EVT?[53616]&AGE>=18&AGE<30',
        exclude: 'EVT?[53631]',
        postEvent: '比赛打到深夜，你还在复盘跳点。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53632,
        event: 'PEL 的决赛打到了最后一局。',
        grade: 3,
        include: 'EVT?[53616]&EVT?[53631]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53632]',
        postEvent: '结算画面停了很久。',
        effect: { SPR: 2 },
    },
    // 第五人格：IVL。女性在本局里只能走这条线。
    {
        id: 53633,
        event: '你打进了 IVL。',
        grade: 2,
        include: 'EVT?[53617]&AGE>=18&AGE<30',
        exclude: 'EVT?[53633]',
        postEvent: '队里只有你一个女首发。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53634,
        event: '你拿了亚运金牌。',
        grade: 3,
        include: 'EVT?[53617]&EVT?[53633]&EVT?[10193]&AGE>=19&AGE<35',
        exclude: 'EVT?[53634]',
        postEvent: '赛后采访里，你说自己只是普通职业选手。',
        effect: { SPR: 3, CHR: 1, flags: { F_GLORY: 1 } },
    },
    // 各项目的成绩风味：只挂对应旗标与夺冠节点，全部按“你夺冠”写。
    // 用户标准：写队名必须先写“你加入了”；成绩由你上场拿下，不按现实成绩收着写。
    // DOTA2：TI 神盾由你举起。
    {
        id: 53651,
        event: '你在 TI 决赛举起了神盾。',
        grade: 1,
        include: 'EVT?[53627]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53651]',
        postEvent: '台下喊的是你的 ID，你把奖杯举过头顶。',
        effect: { SPR: 2, flags: { F_GLORY: 1 } },
    },
    // LOL：你举杯。BLG 线可以是全华班，跨过 T1 那条只挂 BLG。
    {
        id: 53652,
        event: '从 EDG 那年算起，LPL 等了五年。这一次是你举起召唤师杯。',
        grade: 1,
        include: 'EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53652]',
        postEvent: '你翻出 2021 年的录像，关掉时天已经亮了。',
        effect: { SPR: 1, flags: { F_GLORY: 1 } },
    },
    {
        id: 53654,
        event: '半决赛，你跨过了 Faker 和 T1 这座最高的山、最长的河。',
        grade: 2,
        include: 'EVT?[53621]&EVT?[53622]&AGE>=20&AGE<45',
        exclude: 'EVT?[53654]',
        postEvent: '你们五个人都是中国人。决赛让一追三，奖杯上刻了你的名字。',
        effect: { SPR: 2 },
    },
    // CS2：Major 冠军由你拿下。
    {
        id: 53653,
        event: '你拿下了 CS 的 Major 冠军。',
        grade: 1,
        include: 'EVT?[53629]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53653]',
        postEvent: '回国那天，机场里有人认出了你。',
        effect: { SPR: 2 },
    },
    // 无畏契约：大师赛冠军由你拿下。
    {
        id: 53655,
        event: '你在伦敦大师赛决赛拿下了冠军。',
        grade: 1,
        include: 'EVT?[53625]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53655]',
        postEvent: 'CN 赛区的队伍第一次站上这个位置。',
        effect: { SPR: 2 },
    },
    // 王者荣耀：含金量最高的是 KPL 年度总决赛，不是世界赛。
    {
        id: 53656,
        event: '你在 KPL 年度总决赛上拿下了冠军。',
        grade: 1,
        include: 'EVT?[53624]&AGE>=20&AGE<45',
        exclude: 'EVT?[53656]',
        postEvent: '主持人念你的名字，场馆里的声音盖过了耳机。',
        effect: { SPR: 2 },
    },
    // 和平精英：PMGC 世界冠军由你拿下。
    {
        id: 53657,
        event: '你在 PMGC 总决赛拿下了世界冠军。',
        grade: 1,
        include: 'EVT?[53631]&EVT?[10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53657]',
        postEvent: '最后一局的结算画面停了很久。',
        effect: { SPR: 2 },
    },
    {
        id: 53641,
        event: '退役后你开了直播，弹幕还在问那场比赛。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617]&EVT?[10195,10197]&AGE>=28&AGE<60',
        exclude: 'EVT?[53641]',
        effect: { MNY: 1, SPR: 1 },
    },
    // 电竞线通用的主播线：走电竞线的职业选手不再去 996，
    // 不分夺冠与否，也不分项目——项目旗标或原版电竞链任一命中即可开播。
    // 与 53641 的退役直播并存，不互斥：那条是退役后回头看，这条是当打之年开播。
    {
        id: 53660,
        event: '你把训练室搬到了直播间。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617,10191,10192,10193]&AGE>=20&AGE<45',
        exclude: 'EVT?[53660]',
        postEvent: '开播第一天，弹幕只有十几个人，你打得很认真。',
        effect: { MNY: 2, SPR: 2 },
    },
    {
        id: 53661,
        event: '直播间的人越来越多。',
        grade: 2,
        include: 'EVT?[53660]&AGE>=22&AGE<50',
        exclude: 'EVT?[53661]',
        postEvent: '有人刷礼物，让你再打一局那年的决赛地图。',
        effect: { MNY: 2, SPR: 1 },
    },
    {
        id: 53662,
        event: '你签了直播合约。',
        grade: 2,
        include: 'EVT?[53661]&AGE>=24&AGE<55',
        exclude: 'EVT?[53662]',
        postEvent: '合同里写着，每周播满二十小时。',
        effect: { MNY: 3, SPR: -1 },
    },
    {
        id: 53663,
        event: '你成了全职主播。',
        grade: 1,
        include: 'EVT?[53662]&AGE>=28&AGE<60',
        exclude: 'EVT?[53663]',
        postEvent: '新来的观众不知道你打过职业，你也不主动提。',
        effect: { MNY: 2, SPR: 1 },
    },
    /* -------------------------------------------------------------- *
     * 主播线的三种后续（53680~53682）· 概率化 v2 互斥组
     * 全职之后走哪条不再按属性分叉，而是 35% 爆红 / 30% 恰饭 /
     * 15% 悄悄退网，剩下 20% 什么都没发生。chanceGroup 让三条共掷
     * 一次骰，不可能同一年同时走两条；不靠调权重碰概率，也不新增
     * 玩家选择点。三条都挂 53663，属电竞主播线，不是散装随机事件。
     * -------------------------------------------------------------- */
    {
        id: 53680,
        event: '你熬夜剪的合集突然上了热门，弹幕刷到看不清。',
        grade: 2,
        include: 'EVT?[53663]&AGE>=30&AGE<65',
        exclude: 'EVT?[53680,53681,53682]',
        chance: 35,
        chanceGroup: 'streamerAfter',
        chanceLabel: '爆红',
        effect: { MNY: 3, SPR: 2 },
    },
    {
        id: 53681,
        event: '品牌方找你念十秒钟口播，你发现恰饭比冲分轻松。',
        grade: 1,
        include: 'EVT?[53663]&AGE>=30&AGE<65',
        exclude: 'EVT?[53680,53681,53682]',
        chance: 30,
        chanceGroup: 'streamerAfter',
        chanceLabel: '恰饭',
        effect: { MNY: 4, SPR: -1 },
    },
    {
        id: 53682,
        event: '你关掉摄像头，发现窗外天已经亮了，忽然不想再播了。',
        grade: 1,
        include: 'EVT?[53663]&AGE>=30&AGE<65',
        exclude: 'EVT?[53680,53681,53682]',
        chance: 15,
        chanceGroup: 'streamerAfter',
        chanceLabel: '退网',
        effect: { MNY: -1, SPR: 2 },
    },
    // 电竞线通用的教练线：不当主播的人去带队伍。
    // 53671 按属性自动分到青训/一队助教，不改变玩家选择点。
    {
        id: 53670,
        event: '退役那天，教练问你愿不愿意留下来。',
        grade: 1,
        include: 'EVT?[53611,53612,53613,53614,53615,53616,53617,10191,10192,10193]&AGE>=26&AGE<48',
        exclude: 'EVT?[53670]',
        postEvent: '你想了一晚上，第二天回了消息。',
        effect: { SPR: 1 },
        branch: [
            { condition: 'INT>=9', event: 53671 },
            { condition: 'CHR>=9', event: 53672 },
            { condition: 'EVT?[10193]', event: 53671 },
            { condition: 'EVT?[53611,53612,53613,53614,53615,53616,53617]', event: 53672 },
        ],
    },
    {
        id: 53671,
        event: '你带起了青训。',
        grade: 1,
        NoRandom: true,
        postEvent: '你把自己当年写满细节的那本笔记给了他们。',
        effect: { INT: 1, SPR: 1 },
    },
    {
        id: 53672,
        event: '你进了一队的教练组。',
        grade: 2,
        NoRandom: true,
        postEvent: '第一堂训练课，你把录像一帧一帧拆给他们看。',
        effect: { MNY: 2, CHR: 1 },
    },
    {
        id: 53673,
        event: '你带的队伍打进了决赛。',
        grade: 2,
        include: 'EVT?[53671,53672]&AGE>=30&AGE<58',
        exclude: 'EVT?[53673]',
        postEvent: '你在教练席上，手里的战术板被捏出了折痕。',
        effect: { SPR: 2 },
    },
    // 决赛结果不写死：53675 夺冠和 53676 止步是两条可抽事件，按权重分，
    // 互相 exclude 只能中一条。夺冠权重低（1500），止步权重高（8000），
    // 所以「运气好才看着队伍再拿一次冠军」；没夺得过冠的人也能走到这里。
    {
        id: 53674,
        event: '决赛最后一局，你叫了暂停。',
        grade: 3,
        include: 'EVT?[53673]&AGE>=31&AGE<60',
        exclude: 'EVT?[53674]',
        postEvent: '你布置完最后一波，他们围着战术板点了点头。',
        effect: { SPR: 1 },
    },
    {
        id: 53675,
        event: '你站在教练席上，看着自己带出来的队伍举起了奖杯。',
        grade: 3,
        include: 'EVT?[53674]&AGE>=31&AGE<60',
        exclude: 'EVT?[53675,53676]',
        postEvent: '这次你没上场，但奖杯从他们手里传到了你手上。',
        effect: { MNY: 3, SPR: 4, CHR: 1, flags: { F_GLORY: 1 } },
    },
    // --------------------------------------------------------------
    // 通用状态账本 flags 的落地：退役后按这一生累计的冠军数自动分叉。
    // F_GLORY 由 53634（亚运）/53651（TI）/53652（召唤师杯）/53675（教练夺冠）
    // 等夺冠节点逐次 +1——这是 EVT?[] 做不到的连续量：EVT 只能问"有没有"，
    // flags 能问"有几次"。53690 是入口，branch 按 F_GLORY 档位自动分流，
    // 玩家不做选择；三档结局都有对应的成就档，走到的那条就是证据。
    // --------------------------------------------------------------
    {
        id: 53690,
        event: '你终于从赛场上退了下来。',
        grade: 1,
        include: 'EVT?[53641,53660,53670]&AGE>=30',
        exclude: 'EVT?[53690]',
        branch: [
            { condition: 'F_GLORY>=3', event: 53691 },
            { condition: 'F_GLORY>=1', event: 53692 },
            { condition: 'F_GLORY<1', event: 53693 },
        ],
    },
    {
        id: 53691,
        event: '你的名字被刻进了场馆外的名人堂。',
        grade: 3,
        include: 'EVT?[53690]',
        exclude: 'EVT?[53691]',
        NoRandom: true,
        postEvent: '那面墙上全是别人，你是少数几个自己打上来的。',
        effect: { SPR: 3 },
    },
    {
        id: 53692,
        event: '多年以后，还有人记得你那场比赛。',
        grade: 1,
        include: 'EVT?[53690]',
        exclude: 'EVT?[53692]',
        NoRandom: true,
        postEvent: '不是最亮的那一届，但总有人翻出录像。',
        effect: { SPR: 1 },
    },
    {
        id: 53693,
        event: '你没拿过冠军，但带过你的人记得你。',
        grade: 0,
        include: 'EVT?[53690]',
        exclude: 'EVT?[53693]',
        NoRandom: true,
        postEvent: '退役那天，教练把他用了很久的战术板递给你。',
        effect: { SPR: 1 },
    },
    {
        id: 53676,
        event: '决赛还是输了。',
        grade: 1,
        include: 'EVT?[53674]&AGE>=31&AGE<60',
        exclude: 'EVT?[53675,53676]',
        postEvent: '你挨个拍了拍他们的肩，说明年再来。',
        effect: { SPR: -1, CHR: 1 },
    },

    // ——— 结果分流线（53701~53740）———
    // 机制：branch 的 group 字段，同组共掷一次骰、chance 当份额，一次只走一条结果。
    // 世界法则：份额固定，不写 chanceBy，个人属性不碰运气；年龄/经历只做进池开关。
    // 原版词条只增不改：彩票线、理财线各用一个自创入口读原版 EVT 旗标做「后续」，
    // 原版的文本、数值、名字、include/exclude 一律不动。

    // 一、比特币收益四档：52955 原本固定 MNY+5，这里新增一条替代结果线，
    // 只在 52954 买进后接上，与原 52955 互斥（谁先触发谁挡住对方）。
    {
        id: 53701,
        event: '比特币涨了。',
        grade: 2,
        include: 'EVT?[52954]',
        exclude: 'EVT?[53701,53702,53703,53704,52955]',
        delay: [4, 10],
        branch: [
            { condition: 'AGE>-999', event: 53711, chance: 15, group: 'btcGain', chanceLabel: '暴涨' },
            { condition: 'AGE>-999', event: 53712, chance: 35, group: 'btcGain', chanceLabel: '小涨' },
            { condition: 'AGE>-999', event: 53713, chance: 30, group: 'btcGain', chanceLabel: '小跌' },
            { condition: 'AGE>-999', event: 53714, chance: 20, group: 'btcGain', chanceLabel: '暴跌' },
        ],
    },
    { id: 53711, event: '比特币涨疯了，你抛掉一半，换了套小房子。', grade: 3, NoRandom: true, effect: { MNY: 10, SPR: 2 }, postEvent: '你请当年那个劝你别买的人吃了顿饭。' },
    { id: 53712, event: '比特币稳稳涨了一截。', grade: 2, NoRandom: true, effect: { MNY: 4 }, postEvent: '你把本金拿出来，剩下的让它继续跑。' },
    { id: 53713, event: '比特币跌了一阵，又慢慢爬回来。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: -1 }, postEvent: '你删掉了那个天天看盘的软件。' },
    { id: 53714, event: '比特币崩了，账户里几乎什么都不剩。', grade: 2, NoRandom: true, effect: { MNY: -5, SPR: -2 }, postEvent: '你想起来，这笔钱本来也不是你的。' },

    // 二、普通投资入口：人人可遇，不挂钥匙；原版 10431 股灾是其世界观锚点，
    // 股灾之后更有味道，但不锁定——没有股灾记忆也能自己拿钱去投。
    {
        id: 53720,
        event: '手里有点闲钱，你决定投一笔。',
        grade: 1,
        include: 'AGE>=22&AGE<60',
        exclude: 'EVT?[53720,53721,53722,53723,53724]',
        branch: [
            { condition: 'AGE>-999', event: 53721, chance: 15, group: 'invest', chanceLabel: '翻倍' },
            { condition: 'AGE>-999', event: 53722, chance: 35, group: 'invest', chanceLabel: '小赚' },
            { condition: 'AGE>-999', event: 53723, chance: 30, group: 'invest', chanceLabel: '保本' },
            { condition: 'AGE>-999', event: 53724, chance: 20, group: 'invest', chanceLabel: '亏光' },
        ],
    },
    { id: 53721, event: '你押中的那只票翻了倍。', grade: 3, NoRandom: true, effect: { MNY: 6, SPR: 2 }, postEvent: '你把盈利落袋，留了一点继续玩。' },
    { id: 53722, event: '这笔投资小赚了一笔。', grade: 1, NoRandom: true, effect: { MNY: 2 }, postEvent: '够添一台新冰箱。' },
    { id: 53723, event: '行情来回震荡，最后勉强保本。', grade: 0, NoRandom: true, effect: { SPR: -1 }, postEvent: '你算了下，至少没赔。' },
    { id: 53724, event: '你投的钱打了水漂。', grade: 1, NoRandom: true, effect: { MNY: -3, SPR: -2 }, postEvent: '你没告诉家里人。' },

    // 三、彩票续篇（原版 10159 只增不改）：中奖之后，这笔钱怎么花又是一次分流。
    // 入口读 EVT?[10159]，原版「中了个大奖」的文本和 MNY+2 SPR+2 原样保留。
    {
        id: 53730,
        event: '奖金打到卡上，你盯着那串数字看了很久。',
        grade: 1,
        include: 'EVT?[10159]',
        exclude: 'EVT?[53730,53731,53732,53733,53734]',
        branch: [
            { condition: 'AGE>-999', event: 53731, chance: 20, group: 'lotteryAfter', chanceLabel: '全花' },
            { condition: 'AGE>-999', event: 53732, chance: 30, group: 'lotteryAfter', chanceLabel: '存起来' },
            { condition: 'AGE>-999', event: 53733, chance: 30, group: 'lotteryAfter', chanceLabel: '分一半' },
            { condition: 'AGE>-999', event: 53734, chance: 20, group: 'lotteryAfter', chanceLabel: '又买了' },
        ],
    },
    { id: 53731, event: '你把奖金花了个干净。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: 2 }, postEvent: '那阵子你过得很痛快。' },
    { id: 53732, event: '你把奖金存进了银行。', grade: 1, NoRandom: true, effect: { MNY: 1, SPR: 1 }, postEvent: '存折上的数字让你踏实。' },
    { id: 53733, event: '你分了一半给家里。', grade: 1, NoRandom: true, effect: { MNY: -1, SPR: 3 }, postEvent: '母亲说不用，你还是留下了。' },
    { id: 53734, event: '你又拿奖金买了彩票。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: -1 }, postEvent: '这次没有中奖。' },

    // 四、理财续篇（原版 10756 只增不改）：收益不错之后，下一年行情如何。
    // 入口读 EVT?[10756]，原版「理财收益不错」的文本和 MNY+1 原样保留。
    {
        id: 53740,
        event: '尝到甜头后，你把更多钱投了进去。',
        grade: 1,
        include: 'EVT?[10756]',
        exclude: 'EVT?[53740,53741,53742,53743,53744]',
        branch: [
            { condition: 'AGE>-999', event: 53741, chance: 15, group: 'financeAfter', chanceLabel: '大赚' },
            { condition: 'AGE>-999', event: 53742, chance: 35, group: 'financeAfter', chanceLabel: '小赚' },
            { condition: 'AGE>-999', event: 53743, chance: 30, group: 'financeAfter', chanceLabel: '持平' },
            { condition: 'AGE>-999', event: 53744, chance: 20, group: 'financeAfter', chanceLabel: '亏了' },
        ],
    },
    { id: 53741, event: '这一年行情好得不像话。', grade: 2, NoRandom: true, effect: { MNY: 5, SPR: 2 }, postEvent: '你开始觉得自己很懂理财。' },
    { id: 53742, event: '收益还算稳定。', grade: 1, NoRandom: true, effect: { MNY: 2 }, postEvent: '你把利息又投了回去。' },
    { id: 53743, event: '这一年不赚不亏。', grade: 0, NoRandom: true, effect: {}, postEvent: '你决定先观望。' },
    { id: 53744, event: '这一年的收益全吐了回去。', grade: 1, NoRandom: true, effect: { MNY: -2, SPR: -1 }, postEvent: '你想起那句话：投资有风险。' },
]

// ——— 3.5 社会关系：三代风味轨道（53801~53830）———
// 风味事件不进主线池，由引擎每 3 年各轨抽一条（独立 :flavor 流）。
// include 里写年龄区间 + 前置 EVT + 死亡停轨；不在区间/对象不在就不抽。
// flavorContact 标记"联系类"：抽中会写关系值并刷新上次联系年龄，
// 久未联系则按累加概率衰减关系值（引擎关系演化）。
// 效果完整：遗产 +MNY、教诲 +INT/STR、悲伤 −SPR 都照常生效。
// 父母死亡全集：10016/10017/10125/10126/10253/10254/10255/10256/10257/
// 10649/10650/10651/10652/10868/10869/11217/11218/11257/11258。
const PARENT_GONE = '10016,10017,10125,10126,10253,10254,10255,10256,10257,10649,10650,10651,10652,10868,10869,11217,11218,11257,11258'
const CHILD_BORN = '10268,10269,10272,11240,10621'

const flavoredEvents: Event[] = [
    // ===== 上轨：父母（你出生起，父母双亡停）=====
    {
        id: 53801, event: '母亲整夜抱着你，哄你入睡。', grade: 1,
        include: `AGE>=3&AGE<9&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { SPR: 1, flags: { F_REL_PARENT: 1 } },
        postEvent: '你攥着她的衣角，不肯松手。',
    },
    {
        id: 53802, event: '父亲手把手教你系鞋带、骑车。', grade: 1,
        include: `AGE>=6&AGE<15&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { STR: 1, flags: { F_REL_PARENT: 1 } },
        postEvent: '他松手的时候，你已经会骑了。',
    },
    {
        id: 53803, event: '家里省吃俭用，供你读书。', grade: 2,
        // 只有家境不宽裕才谈得上省吃俭用；有钱人家不会突然开始砸锅卖铁。
        include: `AGE>=12&AGE<22&MNY<3&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { INT: 1, SPR: 1, flags: { F_REL_PARENT: 1 } },
        postEvent: '母亲说，砸锅卖铁也供你。',
    },
    {
        id: 53804, event: '你和父母吵了一架，摔门而出。', grade: 0,
        include: `AGE>=16&AGE<40&EVT![${PARENT_GONE}]`,
        flavor: 'parent',
        effect: { SPR: -2, flags: { F_REL_PARENT: -2 } },
        postEvent: '你在街上逛到天黑，还是回了家。',
    },
    {
        id: 53805, event: '过年回家，母亲做了一桌子你爱吃的菜。', grade: 1,
        include: `AGE>=22&AGE<60&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { SPR: 2, flags: { F_REL_PARENT: 1 } },
        postEvent: '她一直往你碗里夹菜。',
    },
    {
        id: 53806, event: '你给父母买了套带电梯的房子。', grade: 2,
        // 父母已走就停止上轨日常；遗产另由 53808 接，不会串戏。
        include: `AGE>=35&AGE<70&MNY>=5&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { MNY: -3, SPR: 2, flags: { F_REL_PARENT: 2 } },
        postEvent: '父亲嘴上说乱花钱，钥匙却收得很快。',
    },
    {
        id: 53807, event: '你接到了父亲住院的电话，连夜赶回去。', grade: 1,
        include: `AGE>=40&AGE<80&EVT![${PARENT_GONE}]`,
        flavor: 'parent', flavorContact: true,
        effect: { MNY: -1, SPR: -2, flags: { F_REL_PARENT: 1 } },
        postEvent: '你在病床边守了三天。',
    },
    {
        id: 53808, event: '父母先后走了，留下一笔遗产和一些旧照片。', grade: 2,
        include: `AGE>=45&EVT?[${PARENT_GONE}]&EVT![53808]`,
        flavor: 'parent',
        // 遗产走收支账本：30 点按定标兑 1 点家境，语义是"父母一辈子的积蓄"。
        // 不直接写 MNY，保留原版 ±1 量纲，由引擎每 3 年结算兑现。
        effect: { SPR: -3, flags: { F_REL_PARENT: -1, F_CASH: 30 } },
        postEvent: '你翻着照片，很久没说话。',
    },

    // ===== 下轨：子女（孩子出生起，孩子去世停）=====
    {
        id: 53811, event: '你整夜抱着刚出生的孩子，不敢睡。', grade: 1,
        include: `AGE>=20&AGE<45&EVT?[${CHILD_BORN}]&EVT![11311]`,
        flavor: 'child', flavorContact: true,
        effect: { SPR: 2, flags: { F_REL_CHILD: 1 } },
        postEvent: '他攥着你的手指，力气出奇地大。',
    },
    {
        id: 53812, event: '你教孩子写作业，一道题讲了三遍。', grade: 1,
        include: `AGE>=30&AGE<50&EVT?[${CHILD_BORN}]&EVT![11311]&INT>6`,
        flavor: 'child', flavorContact: true,
        effect: { SPR: 1, flags: { F_REL_CHILD: 1 } },
        postEvent: '他终于点头的时候，你松了口气。',
    },
    {
        id: 53813, event: '孩子不听话，你们大吵一架。', grade: 0,
        include: `AGE>=35&AGE<60&EVT?[${CHILD_BORN}]&EVT![11311]`,
        flavor: 'child',
        effect: { SPR: -2, flags: { F_REL_CHILD: -2 } },
        postEvent: '青春期的小孩，什么话都听不进去。',
    },
    {
        id: 53814, event: '你拿出积蓄，帮孩子付了首付。', grade: 2,
        include: `AGE>=45&AGE<75&EVT?[${CHILD_BORN}]&EVT![11311]&MNY>=3`,
        flavor: 'child', flavorContact: true,
        effect: { MNY: -2, SPR: 2, flags: { F_REL_CHILD: 2 } },
        postEvent: '他拿到钥匙，第一时间拍了张照发给你。',
    },
    {
        id: 53815, event: '孩子买了车，第一个想法是带你去兜风。', grade: 1,
        include: `AGE>=50&EVT?[${CHILD_BORN}]&EVT![11311]`,
        flavor: 'child', flavorContact: true,
        effect: { SPR: 2, flags: { F_REL_CHILD: 1 } },
        postEvent: '他开车很稳，你却在副驾紧张地抓着扶手。',
    },
    {
        id: 53816, event: '逢年过节，孩子总会带着孙辈回来看你。', grade: 1,
        include: `AGE>=60&EVT?[${CHILD_BORN}]&EVT![11311]`,
        flavor: 'child', flavorContact: true,
        effect: { SPR: 3, flags: { F_REL_CHILD: 1 } },
        postEvent: '家里难得这么热闹。',
    },
    {
        id: 53817, event: '孩子在城市里安了家，一年也回不来一次。', grade: 0,
        include: `AGE>=60&EVT?[${CHILD_BORN}]&EVT![11311]`,
        flavor: 'child',
        effect: { SPR: -2, flags: { F_REL_CHILD: -1 } },
        postEvent: '电话里他说忙，你连说好几句没事。',
    },

    // ===== 同轨：兄弟姐妹（出生起，本人去世停）=====
    {
        id: 53821, event: '弟弟出生了，你抱着他不肯撒手。', grade: 1,
        include: 'AGE>=6&AGE<18&EVT?[10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '从此家里多了一个跟你抢东西的人。',
    },
    {
        id: 53822, event: '姐姐把她的旧衣服给你穿。', grade: 0,
        include: 'AGE>=6&AGE<18&EVT?[10012]',
        flavor: 'sibling', flavorContact: true,
        effect: { SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '衣服大了一号，你穿着像个小大人。',
    },
    {
        id: 53823, event: '你和兄弟姐妹抢电视，吵得不可开交。', grade: 0,
        include: 'AGE>=10&AGE<25&EVT?[10012,10014]',
        flavor: 'sibling',
        effect: { SPR: -1, flags: { F_REL_SIBLING: -1 } },
        postEvent: '最后谁也没看成，被父母关了电视。',
    },
    {
        id: 53824, event: '你替兄弟姐妹背了锅，挨了一顿骂。', grade: 1,
        include: 'AGE>=12&AGE<30&EVT?[10012,10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { SPR: -1, flags: { F_REL_SIBLING: 2 } },
        postEvent: '他偷偷塞给你半块糖。',
    },
    {
        id: 53825, event: '兄弟姐妹结婚了，你包了个大红包。', grade: 1,
        // 家徒四壁时包不起大红包，留给手头有余的人。
        include: 'AGE>=25&MNY>=1&EVT?[10012,10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { MNY: -1, SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '宴席上，你们聊起小时候的事。',
    },
    {
        id: 53826, event: '兄弟姐妹生了个孩子，你成了叔叔/阿姨。', grade: 1,
        include: 'AGE>=30&EVT?[10012,10014]',
        flavor: 'sibling', flavorContact: true,
        effect: { SPR: 1, flags: { F_REL_SIBLING: 1 } },
        postEvent: '你抱着这个小人，恍惚看见当年的自己。',
    },

    // ===== 收支轨 cash：挣钱与负债写 F_CASH，30 点兑 1 点家境 =====
    {
        // 工资：在岗才发，随年份慢慢攒；低收入组攒得慢，高收入组靠下面几条拉开。
        id: 53831, event: '发了这一年的工资，除去开销还剩一点。', grade: 1,
        include: 'AGE>=20&AGE<60&EVT?[11123,10586,10587]',
        flavor: 'cash',
        effect: { flags: { F_CASH: 12 } },
        postEvent: '你把余额看了两遍，才敢松口气。',
    },
    {
        id: 53832, event: '年底奖金发下来了，比预想的多。', grade: 2,
        include: 'AGE>=25&AGE<55&EVT?[11123,10586,10587]',
        flavor: 'cash',
        effect: { SPR: 1, flags: { F_CASH: 18 } },
        postEvent: '你请全家吃了一顿好的。',
    },
    {
        // 高收入线：走电竞夺冠或名人堂的人，收入档次更高。
        id: 53833, event: '你的名字开始出现在行业薪资榜上。', grade: 3,
        include: 'AGE>=22&AGE<50&EVT?[10193,53691]',
        flavor: 'cash',
        effect: { SPR: 2, flags: { F_CASH: 40 } },
        postEvent: '你第一次觉得，钱不再是个需要算的东西。',
    },
    {
        // 加班费：与 996 线联动，走了打工人链才可能拿到。
        id: 53834, event: '连续的加班终于折算成了加班费。', grade: 1,
        include: 'AGE>=22&AGE<55&EVT?[11133]',
        flavor: 'cash',
        effect: { SPR: -1, flags: { F_CASH: 10, F_HEALTH: 1 } },
        postEvent: '钱到账那晚，你十一点就睡了。',
    },
    {
        // 负债：房贷月供，结婚买房的人背。
        id: 53835, event: '这个月的房贷又扣走了。', grade: 1,
        include: 'AGE>=25&AGE<60&EVT?[10012,10101]&MNY>=1',
        flavor: 'cash',
        effect: { SPR: -1, flags: { F_CASH: -18 } },
        postEvent: '你把还款日设成了日历里唯一的提醒。',
    },
    {
        // 负债：养孩子花钱，孩子出生后才有。
        id: 53836, event: '孩子的奶粉钱、学费，一样样都涨了。', grade: 1,
        include: 'AGE>=22&AGE<55&EVT?[10268,10269,10272,11240,10621]',
        flavor: 'cash',
        effect: { SPR: -1, flags: { F_CASH: -15 } },
        postEvent: '你开始认真研究哪张优惠券更划算。',
    },
    {
        // 负债：大病花积蓄，与重病线联动。
        id: 53837, event: '一场病下来，积蓄去了大半。', grade: 2,
        include: 'AGE>=40&EVT?[10290,10153,10003,10844]',
        flavor: 'cash',
        effect: { MNY: -1, SPR: -2, flags: { F_CASH: -30 } },
        postEvent: '你在缴费单上坐了很久。',
    },
    {
        // 省吃俭用：真穷的人才省，和 parent 轨的 53803 用不同旗标避免重复。
        id: 53838, event: '这一年你几乎没买过新衣服。', grade: 1,
        include: 'AGE>=16&AGE<65&MNY<3&F_CASH<12',
        flavor: 'cash',
        effect: { SPR: -1, flags: { F_CASH: 6 } },
        postEvent: '你算了算，还是攒下了一点。',
    },

    // ===== 健康轨 health：透支写 F_HEALTH，4 点兑 −1 体质 =====
    {
        // 熬夜：学生与在岗都可能，年轻时最常见。
        id: 53841, event: '你连着几个晚上熬夜，白天靠咖啡撑着。', grade: 1,
        include: 'AGE>=15&AGE<45',
        flavor: 'health',
        effect: { SPR: -1, flags: { F_HEALTH: 1 } },
        postEvent: '你告诉自己，年轻扛得住。',
    },
    {
        // 996：接原版 11133 打工人链，抽烟喝酒接 10187。
        id: 53842, event: '996 加上烟酒，体检报告开始不太好看了。', grade: 2,
        include: 'AGE>=22&AGE<55&EVT?[11133,10187]',
        flavor: 'health',
        effect: { STR: -1, SPR: -1, flags: { F_HEALTH: 3 } },
        postEvent: '你把报告塞进抽屉，没敢细看。',
    },
    {
        // 锻炼养生：还债，接原版 10293 经常锻炼与 10693 坚持延长寿命。
        id: 53843, event: '你开始规律作息，坚持锻炼和体检。', grade: 1,
        include: 'AGE>=25&EVT?[10293,10693]',
        flavor: 'health',
        effect: { STR: 1, SPR: 1, flags: { F_HEALTH: -3 } },
        postEvent: '几年下来，指标居然都回到正常范围。',
    },
    {
        // 重病关：债到高位且体质见底，才用概率层判死。
        // chanceStep 让每 3 年没过的人下一次更容易，触发后账本清零。
        // 不写 branch：命中即扣 LIF——LIF 初始为 1，扣一次就是这一世终点。
        id: 53844, event: '旧病终于扛不住了，你没能挺过这一关。', grade: 3,
        include: 'AGE>=45&F_HEALTH>=6&STR<=0',
        chance: 25, chanceStep: 15, chanceCap: 85,
        chanceLabel: '健康债高企且体质见底',
        flavor: 'health',
        effect: { LIF: -1, SPR: -2 },
    },
    {
        // 小病小灾：债到中位就有机会，只扣体质和快乐，不碰寿命。
        id: 53845, event: '你病了一场，住了几天院。', grade: 1,
        include: 'AGE>=35&F_HEALTH>=4&F_HEALTH<8',
        flavor: 'health',
        effect: { STR: -1, SPR: -1, flags: { F_HEALTH: -2 } },
        postEvent: '出院那天你下定决心早点睡。',
    },

    // ===== 早发现线：体检是钥匙，早发现的癌症概率小、治愈率高 =====
    // 与撤回主线的晚发现（10290 突然晚期、命中即死）构成两条对照线：
    // 晚发现靠年龄权重突然砸下来；早发现靠花钱体检换一个温和的机会。
    // 全链用 branch 级联、NoRandom 不进抽取池，一生一次；概率均为固定百分比，
    // 不读任何个人属性——守住"个人属性不得影响运气层"这条世界法则。
    {
        // 钥匙：花钱年年体检，养成习惯旗标。小概率照出早期阴影进化疗链。
        id: 53846, event: '你开始每年体检，报告都收在抽屉最底下。', grade: 1,
        include: 'AGE>=28&MNY>=2&EVT![53846]',
        flavor: 'health',
        effect: { SPR: -1, flags: { F_CASH: -18 }, setFlags: { F_CHECKUP: 1 } },
        branch: [{ condition: 'AGE>=28', event: 53847, chance: 15, chanceLabel: '体检照出早期阴影' }],
        postEvent: '医生说指标都还行，你没多想。',
    },
    {
        // 早发现确诊：只由 53846 的 branch 触发，不进任何抽取池。
        id: 53847, event: '复查结果出来了：早期癌症。医生说，幸亏发现得早。', grade: 2,
        include: 'AGE>=28&EVT?[53846]&F_CHECKUP>=1',
        NoRandom: true,
        flavor: 'health',
        effect: { SPR: -2, flags: { F_CASH: -30 } },
        branch: [{ condition: 'AGE>=28', event: 53848 }],
    },
    {
        // 化疗第一步：开始治疗，钱与健康债一起上。
        id: 53848, event: '你开始化疗。', grade: 2,
        include: 'EVT?[53847]',
        NoRandom: true,
        flavor: 'health',
        effect: { STR: -1, SPR: -2, flags: { F_CASH: -45, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53849 }],
        postEvent: '第一次做完，你在洗手间吐了很久。',
    },
    {
        // 化疗第二笔：改编吸毒链"日渐消瘦"的重复恶化笔法。
        id: 53849, event: '化疗让头发一把把地掉。', grade: 2,
        include: 'EVT?[53848]',
        NoRandom: true,
        flavor: 'health',
        effect: { CHR: -2, SPR: -2, flags: { F_CASH: -30, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53850 }],
    },
    {
        // 化疗第三笔：身体逐渐虚弱。结尾用互斥分支分康复 / 晚期。
        id: 53850, event: '你的身体一天比一天虚弱。', grade: 2,
        include: 'EVT?[53849]',
        NoRandom: true,
        flavor: 'health',
        effect: { STR: -1, SPR: -2, flags: { F_HEALTH: 2 } },
        branch: [
            { condition: 'AGE>=0', event: 53851, chance: 95, chanceLabel: '复查指标正常', group: 'earlyOutcome' },
            { condition: 'AGE>=0', event: 53852, chance: 5, chanceLabel: '癌症到了晚期', group: 'earlyOutcome' },
        ],
    },
    {
        // 早发现的绝大多数结局：治好了，健康债也还回去一些。
        id: 53851, event: '复查结果出来了，指标都回到了正常范围。', grade: 2,
        include: 'EVT?[53850]',
        NoRandom: true,
        flavor: 'health',
        effect: { SPR: 3, flags: { F_HEALTH: -3 } },
        postEvent: '你把那张报告单折好，放进了钱包。',
    },
    {
        // 早发现仍走到晚期：接原版"你死了"，与晚发现线殊途同归。
        id: 53852, event: '复查结果不好，癌症已经到了晚期。', grade: 3,
        include: 'EVT?[53850]',
        NoRandom: true,
        flavor: 'health',
        effect: { SPR: -3, flags: { F_HEALTH: 3 } },
        branch: [{ condition: 'AGE>=0', event: 10000 }],
    },

    // ===== 男女分流的多癌种线：原版出生旗标分流，全部自创，原版一字不动 =====
    // 性别直接读原版 10001(男孩)/10002(女孩)，10110/10111 按原版恋爱线的写法并入双方。
    // 入口概率很小（1~2%/年）、年龄窗口错开；治疗有真实支出；治愈后每年留一笔小复查费。
    // 康复判定只读 F_CHECKUP（体检行为旗标），不读任何个人属性——守住世界法则。
    {
        id: 53853, event: '体检报告上写着一个你没见过的词：甲状腺结节。', grade: 2,
        include: 'AGE>=28&AGE<=52&EVT?[10002,10110,10111]&EVT![53853]',
        flavor: 'health', chance: 2, chanceLabel: '甲状腺问题被查出来',
        effect: { SPR: -1, flags: { F_CASH: -20 } },
        branch: [{ condition: 'AGE>=0', event: 53854 }],
    },
    {
        id: 53854, event: '甲状腺手术做完了，接下来还要吃药和复查。', grade: 2,
        include: 'EVT?[53853]', NoRandom: true, flavor: 'health',
        effect: { STR: -1, SPR: -1, flags: { F_CASH: -40, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53869 }],
    },
    {
        id: 53857, event: '乳腺彩超照出一小块阴影，医生说要再做一次。', grade: 2,
        include: 'AGE>=38&AGE<=68&EVT?[10002,10110,10111]&EVT![53857]',
        flavor: 'health', chance: 2, chanceLabel: '乳腺问题被查出来',
        effect: { SPR: -1, flags: { F_CASH: -25 } },
        branch: [{ condition: 'AGE>=0', event: 53858 }],
    },
    {
        id: 53858, event: '手术后你做完了疗程，头发掉了一片。', grade: 2,
        include: 'EVT?[53857]', NoRandom: true, flavor: 'health',
        effect: { CHR: -1, SPR: -2, flags: { F_CASH: -50, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53869 }],
    },
    {
        id: 53861, event: '体检的指标一路往上走，医生建议再查一次前列腺。', grade: 2,
        include: 'AGE>=52&AGE<=82&EVT?[10001,10110,10111]&EVT![53861]',
        flavor: 'health', chance: 2, chanceLabel: '前列腺问题被查出来',
        effect: { SPR: -1, flags: { F_CASH: -20 } },
        branch: [{ condition: 'AGE>=0', event: 53862 }],
    },
    {
        id: 53862, event: '治疗结束，你开始按时吃药，夜里起身的次数多了。', grade: 2,
        include: 'EVT?[53861]', NoRandom: true, flavor: 'health',
        effect: { STR: -1, SPR: -1, flags: { F_CASH: -35, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53869 }],
    },
    {
        id: 53865, event: '你摸到一处不对劲，去了医院，结果出来得很不妙。', grade: 2,
        include: 'AGE>=18&AGE<=45&EVT?[10001,10110,10111]&EVT![53865]',
        flavor: 'health', chance: 1, chanceLabel: '被查出问题',
        effect: { SPR: -1, flags: { F_CASH: -15 } },
        branch: [{ condition: 'AGE>=0', event: 53866 }],
    },
    {
        id: 53866, event: '化疗做了几个疗程，你瘦了一圈，但医生说反应不错。', grade: 2,
        include: 'EVT?[53865]', NoRandom: true, flavor: 'health',
        effect: { STR: -1, CHR: -1, flags: { F_CASH: -25, F_HEALTH: 1 } },
        branch: [{ condition: 'AGE>=0', event: 53869 }],
    },
    {
        // 结果分流：同一组里按 F_CHECKUP 分两套份额——体检的人康复率明显更高。
        id: 53869, event: '一个疗程下来，你在等复查结果。', grade: 2,
        include: 'EVT?[53854,53858,53862,53866]', NoRandom: true, flavor: 'health',
        branch: [
            { condition: 'F_CHECKUP>=1', event: 53870, chance: 95, group: 'cancerOutcome', chanceLabel: '年年体检，复查过关' },
            { condition: 'F_CHECKUP>=1', event: 53871, chance: 5, group: 'cancerOutcome', chanceLabel: '还是复发了' },
            { condition: 'F_CHECKUP<1', event: 53870, chance: 60, group: 'cancerOutcomeLate', chanceLabel: '复查过关' },
            { condition: 'F_CHECKUP<1', event: 53871, chance: 40, group: 'cancerOutcomeLate', chanceLabel: '拖成晚期' },
        ],
    },
    {
        id: 53870, event: '复查结果出来了，指标都回到了正常范围。', grade: 2,
        include: 'EVT?[53869]', NoRandom: true, flavor: 'health',
        effect: { SPR: 3, flags: { F_HEALTH: -2 }, setFlags: { F_FOLLOWUP: 1 } },
        postEvent: '医生说往后每年都要复查，你把日子记在了日历上。',
    },
    {
        id: 53871, event: '复查结果不好，癌症已经到了晚期。', grade: 3,
        include: 'EVT?[53869]', NoRandom: true, flavor: 'health',
        effect: { SPR: -3, flags: { F_HEALTH: 3 } },
        branch: [{ condition: 'AGE>=0', event: 10000 }],
    },

    // ===== 自创吸毒风味：参考原版日渐消瘦的笔法，不搬原版词条 =====
    {
        id: 53872, event: '那段时间你常跟人混到深夜，有人递来一支烟，说吸了就不烦。', grade: 2,
        include: 'AGE>=15&AGE<=30&EVT![53872]',
        flavor: 'health', chance: 1, chanceLabel: '好奇尝了一口',
        effect: { SPR: -1, flags: { F_HEALTH: 2, F_CASH: -10 } },
        branch: [{ condition: 'AGE>=0', event: 53873 }],
    },
    {
        id: 53873, event: '后来你把这个习惯戒掉了，说起那段日子只当是走错了一步。', grade: 1,
        include: 'EVT?[53872]', NoRandom: true, flavor: 'health',
        effect: { SPR: 1, flags: { F_HEALTH: -1 } },
    },

    // ===== 3.7 第二层「分配器」：成年漏网者兜底 =====
    // 原版职业入口全挂在一组前置事件上（学历链 11071~11077、低学历 10237 等），
    // 没触发这组事件的人属性再好也进不了门。分配器只给这批「活到成年、没进任何门、
    // 也没走电竞/修仙等专门线」的漏网者一个归宿，不重造原版已有的属性分配。
    // 属性定门不掷骰（branch 命中即停，属看数值判定，不碰概率层，守世界法则二）；
    // 玩家全程不做选择；原版入口后续触发仍会覆盖身份档（原版优先）。
    {
        id: 53890, event: '这些年过去，你一直没个正经去处。', grade: 1,
        include: 'AGE>=24&F_CAREER=0',
        exclude: 'EVT?[53890,53601,10191,10323,10361,10737,11124,11127,11123,11126,11155,10468]',
        branch: [
            { condition: 'INT>=7', event: 53891 },
            { condition: 'MNY>=7', event: 53892 },
            { condition: 'AGE>-999', event: 53893 }, // 其余兜底：恒真条件（不依赖年龄，测试直接 trigger 也命中）
        ],
    },
    {
        id: 53891, event: '你进了间研究所，从最基础的活干起。', grade: 1, NoRandom: true,
        effect: { setFlags: { F_CAREER: 4 }, flags: { F_SENIORITY: 1 } },
    },
    {
        id: 53892, event: '你盘了个小铺子，自己做起了老板。', grade: 1, NoRandom: true,
        effect: { setFlags: { F_CAREER: 2 }, flags: { F_SENIORITY: 1 } },
    },
    {
        id: 53893, event: '你找了份工作，日子就这么定了下来。', grade: 0, NoRandom: true,
        effect: { setFlags: { F_CAREER: 1 }, flags: { F_SENIORITY: 1 } },
    },
]

/** 癌症已确诊的事件集合：得过癌的判定只看这些旗标，与原版数值无关。 */
const cancerDiagnosisEvents = [
    10290, 11306,                       // 原版查出晚期 / 癌症去世
    53847, 53852,                       // 早发现确诊 / 早发现转晚期
    53853, 53857, 53861, 53865,         // 四种易治愈癌种入口
    53871,                              // 多癌种线转晚期
] as const
const CANCER_EVER = `EVT?[${cancerDiagnosisEvents.join(',')}]`
const CURED = 'EVT?[11305]'

/**
 * 伴生追加文本：宿主事件触发后，若条件命中，紧接着追加一段文字。
 *
 * 用途（2026-12-12 用户点名）：原版 11305「癌症被攻克了。」一字不改。
 * - 已得癌的人抽到攻克 → 追加「恭喜你好运…延续人生」；
 * - 攻克之后又得癌 → 追加「癌症只是听话的吞金兽…肯花钱能保命」。
 *
 * 追加事件本身是纯文本：NoRandom、不进抽取池、无数值效果、一生一次。
 * 宿主只登记 ID 与条件，不碰原版词条——原版零改动。
 */
export interface EventAddendum {
    readonly condition: string
    readonly event: Event['id']
}

const addendumEvents: Event[] = [
    {
        id: 53874,
        event: '好消息是，现在的癌症对人类来说只是一只听话的吞金兽——只要肯花钱，总能保住你这条小命。',
        grade: 2,
        NoRandom: true,
    },
    {
        id: 53875,
        event: '恭喜你的好运气，癌症被攻克了，你能延续属于你自己的人生了。',
        grade: 3,
        NoRandom: true,
    },
]
extendedEvents.push(...addendumEvents)

export const eventAddenda: Partial<Record<Event['id'], readonly EventAddendum[]>> = {
    // 已得癌的人抽到「癌症被攻克」：追加劫后余生。
    11305: [{ condition: CANCER_EVER, event: 53875 }],
    // 攻克之后再确诊癌症：追加吞金兽的世道感慨。
    ...Object.fromEntries(cancerDiagnosisEvents.map(id => [id, [{ condition: CURED, event: 53874 }]])),
}

extendedEvents.push(...flavoredEvents)


/**
 * 叙事屏蔽：走电竞线后不再抽原版"打工人 / 996"链。
 *
 * 原版 11123（成为打工人）与 11126（没考上公务员）会开出一串
 * 996、私人生活被剥夺、厌烦工作等事件；职业选手不该再走这条路。
 * 对整条电竞线通用——项目旗标或原版电竞链任一命中即生效，
 * 不分夺冠与否。只屏蔽入口两条与直接风味，不动原版词条，
 * 也不影响没走电竞线的人——他们照常打工。
 */
const workChain = [
    11123, 11126, // 打工人入口
    11133, 11135, 11136, 11137, 11138, 11139, // 996 与打工风味
]

/**
 * 叙事屏蔽：任一"已录取"旗标命中后，原版三条高考结果不再进池。
 *
 * 原版 10237/10238/10239 的 exclude 只写 `EVT?[10237,10238,10239,10468]`，
 * 不认扩展录取（52313 清华 / 50021~50024 / 53022~53026）也不认原版其他
 * 录取（10579~10587 / 11067 / 11071 / 11072）。于是 17 岁走了 E1 出分去清华，
 * 18 岁又冒一句"高考，你考上了大城市的重点本科"，白占格子。
 * 这里把录取结果统一做成旗标屏蔽原版高考三条，不改原版词条本身。
 */
const gaokaoResults = [10237, 10238, 10239]
const admittedFlags = [
    50020, 50021, 50022, 50023, 50024, // 自创志愿表出分与四种结果
    52312, 52313, 52314, // E1 天才少年出分与清华/好大学
    53021, 53022, 53023, 53024, 53025, 53026, // 北京户口高考与五种结果
    10579, 10580, 10581, 10582, 10583, 10584, 10586, 10587, // 原版留学/名校
    11067, 11071, 11072, // 原版少年班/清华/北大
]

/**
 * 叙事屏蔽：开除党籍（53511）后，体制内升迁/资历/伴侣链全部退场。
 *
 * 官员线的熬资历、送钱、上司赏识三条链，加上伴侣发现支线，都只认
 * 各自前一级 + 年龄，不认"已经被举报开除"。于是会冒出
 * "58 岁开除党籍 → 60 岁却成了单位里最老的那个人"这种串戏。
 * 只用 53511 作旗标：开除即出局，后面只留判刑→出狱→找工作这条收尾链，
 * 判刑链本身（53512/53524/53525）不在屏蔽名单里。
 */
const expelledCareerChain = [
    53502, 53503, 53504, 53505, 53506, 53507, 53508, 53509, 53526, // 熬资历到退休
    53513, 53514, 53515, // 送钱与翻旧账
    53516, 53537, 53517, 53538, 53518, // 上司赏识
    53519, 53521, 53522, // 伴侣发现
    53523, // 基层十年
    53531, 53532, 53533, 53534, 53535, 53536, // 9007 社交牛人副本
]

/**
 * 叙事屏蔽：职业线确立后，电竞线退场。
 *
 * 电竞的比赛/夺冠/直播事件只挂项目旗标 + 年龄，不认"已经考上公务员"
 * 或"已经创业"。于是会冒出"23 岁考上公务员、24 岁举 TI 神盾"、
 * "22 岁创业、27 岁还在开播"这种串戏——像狗皮膏药一样甩不掉。
 * 以 11125（开始考公）、11127（考上公务员）、11124（开始创业）为旗标，
 * 职业方向一确定，整条电竞线退场。
 *
 * 电竞线自身也缺收口：开了直播还能回头打小组赛。
 * 以 53641/53660/53670（退役直播、开播、当教练）为旗标，
 * 转型后不再打在役赛事；这三条旗标不在屏蔽名单里，链条不会自断。
 */
const esportsActiveChain = [
    10192, 10196, // 原版：开始为战队打比赛、继续打比赛
    53610, // 首发名单
    53622, 53623, 53624, 53625, 53626, 53627, 53628, 53629, 53630, 53631, 53632, 53633, 53634, // 各项目联赛与决赛
    53651, 53652, 53653, 53654, 53655, 53656, 53657, // 夺冠成绩风味
]
const esportsFullChain = [
    ...esportsActiveChain,
    53641, 53660, 53661, 53662, 53663, // 退役直播与主播线
    53670, 53673, 53674, // 教练线（53671/53672/53675/53676 由 branch/互斥触发，不进池）
    53690, // 退役收尾入口（53691~53693 由 branch 触发，不进池）
]
export const suppressedEvents: Record<number, readonly number[]> = Object.fromEntries([
    // 53611~53617 是七个项目旗标；10191/10192/10193 是原版电竞链。
    ...[53611, 53612, 53613, 53614, 53615, 53616, 53617, 10191, 10192, 10193]
        .map(id => [id, workChain]),
    ...admittedFlags.map(id => [id, gaokaoResults]),
    ...[53511].map(id => [id, expelledCareerChain]),
    // 考公/创业一旦确立，整条电竞线退场（单向：退役后转行考公仍允许）。
    ...[11125, 11127, 11124].map(id => [id, esportsFullChain]),
    // 电竞内部收口：开播/当教练/退役直播后不再打在役赛事。
    ...[53660, 53670, 53641].map(id => [id, esportsActiveChain]),
])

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

    /* 剧情线权重按主池真实总量校准，不是方案里的 250 / 500。
     * 主池每一年多打底 1.6 万~4 万权重（13 岁的 10157 一条就 20000），
     * 20 岁以后因为修仙线有 40 万权重的节点，单年总量能到 60 万。
     * 所以：普通年龄段的线要用几千，20 岁以后的线要上万。
     * 这些值全部只对 include 命中的人生效，不会稀释别人。
     */
    // D6 宠物线：接原版养宠旗标的续篇，四级权重 2500/450/60/400。
    // 入口只在原版养过宠物后进池，不稀释公共池；不设年龄上限。
    // 52203 压到 60 是刻意的——没有计时器，只能用低权重把"它老了"拖后几年。
    [52201, 2500],
    [52202, 450],
    // 52203 权重从 60 恢复到 400：拖时间交给 delay:8，权重只管"到点后多常见"。
    [52203, 400],
    [52204, 400],
    [52301, 2500],
    [52311, 4000],
    [52312, 5000],
    [52316, 5000],
    [52317, 3000],
    [52701, 15000],
    [52711, 20000],
    [52712, 20000],
    [52713, 20000],
    [52714, 15000],
    // 诺贝尔亡灵只在得奖后生效（include 命中才进池），不稀释别人。
    // 附体是主线设定（亡灵找上门），给更高权重；吃到是偶发彩蛋，权重减半。
    [52720, 6],
    [52721, 3],
    [52722, 4],
    [52723, 6],
    [52724, 4],
    [52730, 4],
    [52731, 4],
    [52732, 4],
    [52733, 4],
    [52735, 4],
    [52736, 4],
    [52737, 4],
    // 亲子互动只在有孩子且条件命中时进池，给 8 保证可见但不压原版主线。
    [52801, 8],
    [52802, 8],
    [52803, 8],
    [52804, 6],
    // 倒流联动只在原版锚点命中后进池；INT>=15 的诺奖链不稀释别人。
    [52901, 6],
    [52902, 8],
    [52903, 8],
    [52904, 8],
    [52911, 8],
    [52912, 8],
    [52913, 8],
    [52921, 8],
    [52922, 8],
    [52923, 8],
    [52924, 6],
    [52925, 4],
    [52931, 6],
    [52932, 6],
    [52941, 6],
    [52951, 5],
    [52952, 5],
    [52953, 5],
    [52954, 5],
    [52955, 5],
    // 结果分流入口：比特币用低权重（有 52954 才命中），普通投资人人可遇给 150，
    // 彩票续篇和理财续篇挂原版 EVT，权重 120。四组结果事件 NoRandom，只由 group 触发。
    [53701, 5],
    [53720, 150],
    [53730, 120],
    [53740, 120],
    // 北京户口线只在 TLT?[1010] 命中时进池，不稀释别人。
    // 四个判定入口给 2500（和 E1 天才少年同档），抽到天龙人的人多半会经历。
    // 结果事件 NoRandom，只由 branch 触发，不进随机池。
    [53001, 2500],
    [53011, 2500],
    [53021, 2500],
    [53031, 2500],
    // 红传承系只在 TLT?[9332] 命中时进池，不稀释别人。
    // 红档本就极稀有且绑定天龙人，权重给足，抽到就能看见线。
    // 出生与家族政治风味：跟传承线其他事件同档权重。
    [53327, 2500],
    [53328, 2500],
    [53329, 2500],
    [53330, 2500],
    [53331, 2500],
    [53332, 2500],
    [53333, 2500],
    [53334, 2500],
    [53335, 2500],
    [53336, 2500],
    [53301, 2500],
    [53302, 2500],
    [53303, 2500],
    [53304, 2500],
    [53314, 2500],
    [53315, 2500],
    [53316, 2500],
    [53317, 2500],
    [53305, 2500],
    [53320, 2500],
    [53323, 2500],
    [53324, 2500],
    [53325, 2500],
    [53326, 2500],
    [53306, 2500],
    [53318, 2500],
    [53319, 2500],
    [53307, 2500],
    [53308, 2500],
    [53309, 2500],
    [53310, 2500],
    [53311, 2500],
    [53312, 2500],
    [53313, 2500],
    [53337, 2500],
    [53338, 2500],
    // 元首外交线：接 53308 出访美国之后逐级进池，只挂 9332。
    [53339, 2500],
    [53340, 2500],
    [53341, 2500],
    [53342, 2500],
    [53343, 2500],
    [53344, 2500],
    [53345, 2500],
    [53346, 2500],
    [53347, 2500],
    [53348, 2500],
    [53349, 2500],
    [53350, 2500],
    [53401, 2500],
    [53402, 2500],
    [53403, 2500],
    [53404, 2500],
    [53405, 2500],
    [53406, 2500],
    [53407, 2500],
    [53408, 2500],
    [53409, 2500],
    [53410, 2500],
    [53411, 2500],
    [53412, 2500],
    // 官员线入口：原版 11125 先要考上大学，11127 考上公务员后才进 53501，红传承 9332 除外。
    // 53501 一次性分叉到熬资历(53502)/送钱(53513)/上司赏识(53516/53537)/留在基层(53523)。
    // 之后每级靠 include 挂前一级 + 年龄门槛逐年进池，一年最多升一级。
    // 所有事件都只在天赋命中或前一级达成后进池，不稀释公共事件池。
    [53501, 2500],
    [53502, 2500],
    [53503, 2500],
    [53504, 2500],
    [53505, 2500],
    [53506, 2500],
    [53507, 2500],
    [53508, 2500],
    [53509, 2500],
    [53510, 2500],
    [53511, 2500],
    [53512, 2500],
    [53513, 2500],
    [53514, 2500],
    [53515, 2500],
    [53516, 2500],
    [53517, 2500],
    [53518, 2500],
    [53519, 2500],
    [53521, 2500],
    [53522, 2500],
    [53523, 2500],
    [53524, 2500],
    [53525, 2500],
    [53526, 2500],
    [53537, 2500],
    [53538, 2500],
    // 9007 社交牛人：升官副本权重 7500，普通版本 2500 且天赋命中时退出。
    [53531, 7500],
    [53532, 7500],
    [53533, 7500],
    [53534, 7500],
    [53535, 7500],
    [53536, 7500],
    // 电竞扩展：城市入口只在 10010 + 属性/1039 命中时进池，不稀释别人。
    // 项目旗标 53611~53616 由 53610 的 branch 直接触发，不进池。
    // 联赛结果都挂了对应旗标，只有走过那条线的人才看得见。
    [53601, 15000],
    [53602, 15000],
    [53603, 15000],
    [53610, 15000],
    [53642, 12000],
    [53622, 8000],
    [53623, 12000],
    [53624, 8000],
    [53625, 12000],
    [53626, 8000],
    [53627, 12000],
    [53628, 8000],
    [53629, 12000],
    [53630, 8000],
    [53631, 12000],
    [53632, 8000],
    [53633, 12000],
    [53634, 8000],
    // 成绩风味只挂对应项目旗标，过 20 岁才进池。
    [53651, 8000],
    [53652, 8000],
    [53654, 8000],
    [53653, 8000],
    [53655, 8000],
    [53656, 8000],
    [53657, 8000],
    [53641, 6000],
    [53660, 12000],
    [53661, 10000],
    [53662, 8000],
    [53663, 6000],
    // 三种主播结局的权重只用来和同年事件竞争；组内概率由 chanceGroup 决定。
    [53680, 5000],
    [53681, 5000],
    [53682, 5000],
    [53670, 12000],
    [53673, 8000],
    [53674, 8000],
    [53675, 1500],
    [53676, 8000],
    [53690, 6000],
    // 3.7 分配器兜底入口：只在成年漏网者（F_CAREER=0）命中，权重适中；
    // 三个结果事件 NoRandom，只由 branch 触发，不进池。
    [53890, 300],
])

/**
 * 扩展成就：ID 从 901 开始
 *
 * 成就原本没有扩展通道（data/index.ts 只合并了天赋与事件），
 * 这里补齐；合并同样必须在 data/index.ts 顶层完成，否则
 * core/achievement.ts 构建 OpportunityMap 时看不到它们。
 */
export const extendedAchievements: Achievement[] = [
    { id: 936, name: '铲屎官', description: '取名之后，每天多了一件事', grade: 0, condition: 'EVT?[52202]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 937, name: '送它走', description: '埋在楼下那棵树下', grade: 2, condition: 'EVT?[52204]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 938, name: '天才少年', description: '做了一份超纲的卷子', grade: 1, condition: 'EVT?[52301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 939, name: '保送', description: '拿了省一等奖', grade: 2, condition: 'EVT?[52302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 940, name: '清华', description: '到清华报到了', grade: 3, condition: 'EVT?[52313]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 949, name: '上天', description: '把人送上了天', grade: 3, condition: 'EVT?[52712]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 950, name: '出舱', description: '一天里看了十六次日落', grade: 3, condition: 'EVT?[52713]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 951, name: '停飞', description: '体检没过，停飞了', grade: 1, condition: 'EVT?[52714]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 952, name: '借尸还魂', description: '瑞典人借尸还魂', grade: 3, condition: 'EVT?[52720]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 953, name: '火药味', description: '吞下诺贝尔奖章', grade: 2, condition: 'EVT?[52721]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 954, name: '不肯让你死', description: '他还需要这副身体', grade: 3, condition: 'EVT?[52722]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 955, name: '炸药艺术家', description: 'Explosion är konst（爆炸就是艺术）', grade: 3, condition: '(EVT?[52721])&(EVT?[52723])', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 956, name: '诺贝尔飞升', description: '瑞典人借你飞升', grade: 3, condition: '(EVT?[52721])&(EVT?[10409,40050])', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 957, name: '爆炸就是艺术', description: '炸修士后搜走财物', grade: 2, condition: 'EVT?[52724]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 958, name: '诈尸', description: '复活吓了一跳', grade: 2, condition: 'EVT?[52730,52731,52732,52733,52735,52736,52737]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 959, name: '白发人送黑发人', description: '孩子先你一步走了', grade: 2, condition: 'EVT?[11311]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 960, name: '教子有方', description: '孩子成绩跟上了', grade: 1, condition: 'EVT?[52801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 961, name: '望子成龙', description: '钱都花在孩子功课上', grade: 1, condition: 'EVT?[52803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 962, name: '管不了', description: '孩子不服管', grade: 0, condition: 'EVT?[52802]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 963, name: '抄来的', description: '获奖论文你早就背下来了', grade: 2, condition: 'EVT?[52903]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 964, name: '重来一次', description: '志愿表重新填了一遍', grade: 2, condition: 'EVT?[52912]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 965, name: '重赛', description: '决赛又打了一场', grade: 1, condition: 'EVT?[52923]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 966, name: '记得', description: '从小等到大', grade: 2, condition: 'EVT?[52931]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 967, name: '先知', description: '知道未来一百年', grade: 2, condition: 'EVT?[52941]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 968, name: '学区房', description: '你家在学区买了房', grade: 1, condition: 'EVT?[53002]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 969, name: '人大附中', description: '你的分数够了', grade: 2, condition: 'EVT?[53013]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 970, name: '出国', description: '家里出钱，你去了国外读书', grade: 1, condition: 'EVT?[53022]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 971, name: '够上清华', description: '分数够上清华', grade: 2, condition: 'EVT?[53023]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 972, name: '有房', description: '在北京买了房', grade: 2, condition: 'EVT?[53032]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 973, name: '留下', description: '你靠学历留在了北京', grade: 2, condition: 'EVT?[53033]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 974, name: '回老家', description: '户口本还留着', grade: 1, condition: 'EVT?[53035]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 975, name: '燕郊', description: '每天通勤两小时去北京上班', grade: 1, condition: 'EVT?[53036]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 红传承线：单独成就与王炸线节点。王炸线成就只挂一个汇总节点，
    // 避免十几条事件刷屏；隐藏成就留给需要双钥匙才成立的节点。
    { id: 976, name: '不用问', description: '有些事不用问', grade: 2, condition: 'EVT?[53301]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 977, name: '世面', description: '大人带你见过一次世面', grade: 2, condition: 'EVT?[53302]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 978, name: '王炸', description: '户口和家世，你都有', grade: 3, condition: 'EVT?[53401]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 979, name: '跟当年一样', description: '两代人进同一所学校', grade: 3, condition: 'EVT?[53412]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 红传承高位只给 9332；1116 普通人最高只到虚构的科室负责人/借调/闲职。
    { id: 983, name: '人大', description: '主持全国人民代表大会', grade: 3, condition: 'EVT?[53306]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 984, name: '主席令', description: '签发第一道主席令', grade: 3, condition: 'EVT?[53307]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 989, name: '联合公报', description: '访美并签联合公报', grade: 3, condition: 'EVT?[53308]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    // 治国线：成就挂对应事件，隐藏成就留给高位；胜利与代价都有记录。
    { id: 990, name: '反腐败', description: '清理一批地方大员', grade: 3, condition: 'EVT?[53310]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 991, name: '超级大国', description: '中国成为唯一超级大国', grade: 3, condition: 'EVT?[53311]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 992, name: '忧心', description: '担忧西方白左渗透', grade: 3, condition: 'EVT?[53312]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 993, name: '头疼', description: '生育率下降，矛盾加剧', grade: 3, condition: 'EVT?[53313]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1013, name: '不关心', description: '听见抱怨，没放心上', grade: 3, condition: 'EVT?[53337]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1014, name: '取消任期', description: '取消任期制度', grade: 3, condition: 'EVT?[53338]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1015, name: '第一排', description: 'G20 峰会坐第一排', grade: 3, condition: 'EVT?[53339]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1016, name: '私下见面', description: '与大国领导人私下会面', grade: 3, condition: 'EVT?[53340]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1017, name: '第一位', description: '议程上第一个发言', grade: 3, condition: 'EVT?[53341]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1018, name: '休会', description: '谈判争到休会', grade: 3, condition: 'EVT?[53342]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1019, name: '记在日程表', description: '常任理事国排队约见', grade: 3, condition: 'EVT?[53343]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1020, name: '翻纸的声音', description: '联大发言，全场安静', grade: 3, condition: 'EVT?[53344]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1021, name: '第六常', description: '赞成印度入常', grade: 3, condition: 'EVT?[53345]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1022, name: '否决票', description: '手握安理会否决票', grade: 3, condition: 'EVT?[53346]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1023, name: '遴选卡住', description: '秘书长遴选卡住', grade: 3, condition: 'EVT?[53347]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1024, name: '没点头', description: '只差你一票，你没点头', grade: 3, condition: 'EVT?[53348]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1025, name: '登在报纸上', description: '出访行程上了报纸', grade: 3, condition: 'EVT?[53349]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1026, name: '没有卸任', description: '任期取消，再无卸任', grade: 3, condition: 'EVT?[53350]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 994, name: '格外客气', description: '幼儿园阿姨格外客气', grade: 1, condition: 'EVT?[53314]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 995, name: '没人敢惹', description: '没人告诉你为什么', grade: 2, condition: 'EVT?[53317]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 996, name: '全票当选', description: '全票当选国家主席', grade: 3, condition: 'EVT?[53318]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 997, name: '总书记', description: '当选党中央总书记', grade: 3, condition: 'EVT?[53319]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 998, name: '封疆', description: '当上省委书记', grade: 2, condition: 'EVT?[53320]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 999, name: '被拿下', description: '以贪污罪被拿下', grade: 1, condition: 'EVT?[53322]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1000, name: '私人监狱', description: '你被送进了一座私人监狱', grade: 1, condition: 'EVT?[53324]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1001, name: '被看管', description: '你走到哪儿都有人跟着', grade: 0, condition: 'EVT?[53325]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1002, name: '下半辈子', description: '日子照旧过', grade: 0, condition: 'EVT?[53326]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1003, name: '北京出生', description: '你出生在北京', grade: 2, condition: 'EVT?[53327]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1004, name: '听到大', description: '饭桌话题从小听到大', grade: 1, condition: 'EVT?[53328]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1005, name: '不追问', description: '家里的电话，你很早就学会了不追问', grade: 1, condition: 'EVT?[53329]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1006, name: '倒茶', description: '长辈当着你的面谈事，你只负责倒茶', grade: 1, condition: 'EVT?[53330]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1007, name: '哪一级', description: '后来才知道是哪一级', grade: 2, condition: 'EVT?[53331]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1008, name: '旁听', description: '你旁听了一次会，全程没说话', grade: 2, condition: 'EVT?[53332]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1009, name: '签字', description: '一份文件递到你手上，你签了字', grade: 2, condition: 'EVT?[53333]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1010, name: '还在办', description: '你早年定下的事，如今还在办', grade: 2, condition: 'EVT?[53334]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1011, name: '写进那几年', description: '名字写进那几年', grade: 2, condition: 'EVT?[53335]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1012, name: '大家一起', description: '功劳归于大家一起', grade: 2, condition: 'EVT?[53336]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 官员线：为人民服务专属，三条上升路各有代价；举报是风险，不是冤枉。
    // 980/981 同时认社交牛人副本 53531/53532，否则抽到 9007 反而拿不到成就。
    { id: 980, name: '熬出头', description: '熬成科室负责人', grade: 2, condition: 'EVT?[53505,53531]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 981, name: '借调', description: '上级单位借调你帮忙', grade: 2, condition: 'EVT?[53506,53532]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 982, name: '除名', description: '被开除党籍', grade: 2, condition: 'EVT?[53511]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 985, name: '信封', description: '你把奖金装进信封，放在桌上', grade: 1, condition: 'EVT?[53513]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 986, name: '当然选择原谅TA', description: '先别告诉你妈', grade: 1, condition: 'EVT?[53521]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 987, name: '崩', description: '你把手机摔了，谁也没再提', grade: 0, condition: 'EVT?[53522]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 988, name: '世道变了', description: '出来后招牌换了一批', grade: 1, condition: 'EVT?[53524]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 电竞扩展：城市入口与六个项目的联赛门票。原版「我们是冠军」仍认 10193。
    { id: 1027, name: '城里来的', description: '家里有电脑，你照样打了进去', grade: 1, condition: 'EVT?[53601]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1028, name: 'LPL', description: '打进 LPL', grade: 2, condition: 'EVT?[53621,53643,53644,53645,53646]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1029, name: 'KPL', description: '打进 KPL', grade: 2, condition: 'EVT?[53623]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1030, name: 'VCT CN', description: '打进 VCT CN', grade: 2, condition: 'EVT?[53625]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1031, name: 'TI', description: '拿到 TI 门票', grade: 3, condition: 'EVT?[53627]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1032, name: 'CS2', description: '打上 CS2 职业赛', grade: 2, condition: 'EVT?[53629]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1033, name: 'PEL', description: '打进 PEL', grade: 2, condition: 'EVT?[53631]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1034, name: '又赢一次', description: '又举起一座奖杯', grade: 3, condition: 'EVT?[53622,53624,53626,53628,53630,53632]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1035, name: '女首发', description: 'IVL 唯一的女选手', grade: 3, condition: 'EVT?[53633]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1036, name: '亚运金牌', description: '拿了亚运金牌', grade: 3, condition: 'EVT?[53634]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1037, name: '翻过那座山', description: '越过 Faker 和 T1', grade: 3, condition: 'EVT?[53654]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 概率化 v2 互斥组的证据：三种主播后续任一走到都算，不区分是哪一条。
    { id: 1038, name: '第二种人生', description: '主播之后又拐弯', grade: 1, condition: 'EVT?[53680,53681,53682]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1039, name: '名人堂', description: '名字刻上名人堂', grade: 3, condition: 'EVT?[53691]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 3.5 三代风味轨道的成就证据：走到哪条风味就挂哪条。
    { id: 1040, name: '掌心的温度', description: '被母亲抱了整夜', grade: 1, condition: 'EVT?[53801]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1041, name: '砸锅卖铁', description: '穷家里供你读书', grade: 2, condition: 'EVT?[53803]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1042, name: '一桌菜', description: '回家吃了一桌菜', grade: 1, condition: 'EVT?[53805]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1043, name: '电梯房', description: '给父母买了电梯房', grade: 2, condition: 'EVT?[53806]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1044, name: '旧照片', description: '父母留下遗产和照片', grade: 2, condition: 'EVT?[53808]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1045, name: '初抱', description: '抱了孩子一整夜', grade: 1, condition: 'EVT?[53811]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1046, name: '首付', description: '帮孩子付了首付', grade: 2, condition: 'EVT?[53814]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1047, name: '儿孙满堂', description: '孩子带孙辈回家', grade: 2, condition: 'EVT?[53816]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1048, name: '抢电视', description: '和兄弟姐妹抢电视', grade: 0, condition: 'EVT?[53823]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1049, name: '大红包', description: '给兄弟姐妹包大红包', grade: 1, condition: 'EVT?[53825]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 收支 / 健康风味轨的证据：挣钱、负债、透支、还债、扛过病。
    { id: 1050, name: '第一笔积蓄', description: '工资攒下了余钱', grade: 1, condition: 'EVT?[53831]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1051, name: '年终奖', description: '奖金比预想的多', grade: 1, condition: 'EVT?[53832]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1052, name: '薪资榜', description: '收入挤进同行前列', grade: 3, condition: 'EVT?[53833]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1053, name: '加班费', description: '熬夜的钱到账了', grade: 1, condition: 'EVT?[53834]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1054, name: '月供', description: '房贷又扣走一笔', grade: 1, condition: 'EVT?[53835]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1055, name: '养娃', description: '奶粉钱一样样涨了', grade: 1, condition: 'EVT?[53836]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1056, name: '一场病', description: '看病掏空了存款', grade: 2, condition: 'EVT?[53837]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1057, name: '没买新衣', description: '这一年省了下来', grade: 0, condition: 'EVT?[53838]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1058, name: '熬夜', description: '靠咖啡撑了几个晚上', grade: 0, condition: 'EVT?[53841]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1059, name: '报告塞进抽屉', description: '996 加烟酒换了张报告', grade: 1, condition: 'EVT?[53842]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1060, name: '回到正常', description: '锻炼把指标拉了回来', grade: 1, condition: 'EVT?[53843]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1061, name: '没挺过去', description: '旧病扛不住了', grade: 3, condition: 'EVT?[53844]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1062, name: '住了几天院', description: '病了一场，早点睡了', grade: 1, condition: 'EVT?[53845]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    // 早发现线：短名 + 简短结果描述，学原版语感。
    { id: 1063, name: '年年体检', description: '体检成了每年的习惯', grade: 1, condition: 'EVT?[53846]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1064, name: '发现得早', description: '查得早，还有得治', grade: 2, condition: 'EVT?[53847]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1065, name: '化疗', description: '治疗比想象的难过', grade: 2, condition: 'EVT?[53848]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1066, name: '头发掉了', description: '头发没能保住', grade: 2, condition: 'EVT?[53849]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1067, name: '一天不如一天', description: '疗程里日渐虚弱', grade: 2, condition: 'EVT?[53850]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1068, name: '指标正常', description: '复查过关了', grade: 2, condition: 'EVT?[53851]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1069, name: '还是晚期', description: '发现得早也没留住', grade: 3, condition: 'EVT?[53852]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1070, name: '甲状腺结节', description: '查出来了，做了手术', grade: 2, condition: 'EVT?[53853]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1071, name: '乳腺阴影', description: '治疗是一段煎熬', grade: 2, condition: 'EVT?[53857]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1072, name: '指标往上走', description: '前列腺也查了一遍', grade: 2, condition: 'EVT?[53861]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1073, name: '瘦了一圈', description: '治疗的反应还算好', grade: 2, condition: 'EVT?[53865]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1074, name: '慢慢好了', description: '康复后年年复查', grade: 2, condition: 'EVT?[53870]', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1075, name: '没留住', description: '还是到了晚期', grade: 3, condition: 'EVT?[53871]', hide: true, opportunity: AchievementOpportunity.Trajectory },
    { id: 1076, name: '那段时间', description: '碰过不该碰的，后来戒了', grade: 2, condition: 'EVT?[53872]', hide: false, opportunity: AchievementOpportunity.Trajectory },
]

/* ------------------------------------------------------------------ *
 * 3.7 职业身份账本注册表（第一层：身份账本）
 *
 * 设计红线：原版职业词条文本/数值/条件/分支一字不动（法则一），
 * 账本由这张表「挂」在原版节点上，引擎结算时查表累加。玩家全程不做
 * 选择，账本也不进玩家界面（只在开发者面板显示）。
 *
 * 身份档 F_CAREER（覆盖写）：
 *   1 打工人 · 2 创业者 · 3 公务员 · 4 科研/学术 · 5 名企 · 6 工厂工人
 *   入口事件写档；同档内的日常/升迁事件不重写档，只加资历。
 * 资历 F_SENIORITY（累加）：
 *   进门 +1，升迁/里程碑 +1~2。升级靠资历 + 能力自动判定，不掷骰，
 *   所以运气只决定进哪扇门，进门后走多远看自己攒的资历（世界法则二）。
 *
 * 覆盖节点均取原版 existing ID，只登记增量，不改原词条一个字段。
 * 横向接口（F_CASH 升职加薪 / F_HEALTH 的 996 债）留到第三层「阶段晋升」
 * 用自创晋升节点接线：原版 10746/10747 升职已自带 MNY+1，此处若再写
 * F_CASH 会双重加薪，故第一层不碰收支/健康两本账，避免破坏数值平衡。
 * ------------------------------------------------------------------ */
export const careerLedger: Record<number, CareerLedgerEntry> = {
    // —— 入口：确立身份档 + 起点资历 ——
    11123: { career: 1, seniority: 1 }, // 你成为了打工人
    11126: { career: 1, seniority: 1 }, // 你没考上公务员（原版 postEvent：你成为了打工人）
    11124: { career: 2, seniority: 1 }, // 你开始创业
    11127: { career: 3, seniority: 1 }, // 你考上了公务员
    11155: { career: 4, seniority: 1 }, // 你正式步入科研
    10737: { career: 5, seniority: 1 }, // 你进入名企工作
    10468: { career: 6, seniority: 1 }, // 你进入流水线工厂工作
    // —— 打工人链：升迁与日常熬资历（不重写档）——
    10746: { seniority: 1 }, // 你升职了（原版已 MNY+1，账本只记资历）
    10747: { seniority: 2 }, // 你又升职了（连升两级）
    11147: { seniority: 1 }, // 普通的打工人生活（一年一年熬）
    // —— 公务员链：铁饭碗资历 ——
    11164: { seniority: 1 }, // 安逸的铁饭碗生活
    // —— 科研/学术链：职称晋升 ——
    11162: { seniority: 1 }, // 留校担任讲师
    11259: { seniority: 2 }, // 当上了副教授
    10669: { seniority: 2 }, // 担任副教授
    // —— 创业链：开公司 = 生涯里程碑 ——
    11174: { seniority: 1 }, // 开了一家互联网公司
    11175: { seniority: 1 }, // 开了一家金融公司
    11176: { seniority: 1 }, // 开了一家二次元公司
    11177: { seniority: 1 }, // 开了一家实业公司
    11178: { seniority: 1 }, // 开了一家新技术产业公司
    // —— 工厂链：流水线上攒工龄 ——
    10471: { seniority: 1 }, // 工作攒下了一点钱
    10487: { seniority: 1 }, // 工作顺利的一年
}
