/**
 * 合欢传承目录 —— 天赋 9333、采补账本、挡劫条件、事件与成就的唯一真相源。
 *
 * 设计红线：
 * - 原版词条一字不改（法则一）；本线是挂在 9333 上的自创平行支线，与 1048 双向互斥。
 * - 玩家不做选择：18 岁交合按出生性别自动分流，人间/上界词条全靠属性与条件自动推进。
 * - 人间数值照 10324 练气 STR+1 / 10336 锻体 STR+2，上界照 40002 排出凡胎杂质 STR+5；
 *   概率列全 100（接入时不写 chance 字段），不额外消耗 :chance 随机流。
 * - 挡劫按目录化「额外通过路径」挂在原版 10391 / 10392~10400 / 10402~10408 上，
 *   仅在悟得魅惑大道 + 合欢大道时生效；原版 STR 阈值、20381、SPR>10 全部照旧。
 * - 新增/修改词条只改本文件的 specs 一处，权重、账本、修仙白名单、自检全部派生。
 */
import type { Event } from './event.types'
import type { Talent } from './talent.types'
import { AchievementOpportunity, type Achievement } from './achievement.types'

export const HONEY_TALENT_ID = 9333
export const F_HONEY = 'F_HONEY'
export const HONEY_18_MALE = 54055
export const HONEY_18_FEMALE = 54056
export const HONEY_DAO_CHARM = 54097
export const HONEY_DAO_UNION = 54098
export const HONEY_ENTER = 54099
export const HONEY_TRIAL = 54100

/** 挡劫额外通过路径的启用条件：两大道都悟得 */
export const HONEY_BYPASS_CONDITION =
    'TLT?[9333]&EVT?[54097,54098]'

/** 挡劫目录：原版劫节点 → 通过后的下一节点（自检核对与原版 branch 成功分支一致） */
export const honeymoonBypass: Readonly<Record<number, number>> = {
    10391: 10392,
    10392: 10393, 10393: 10394, 10394: 10395, 10395: 10396,
    10396: 10397, 10397: 10398, 10398: 10399, 10399: 10400, 10400: 10401,
    10401: 10402, 10402: 10403, 10403: 10404, 10404: 10405,
    10405: 10406, 10406: 10407, 10407: 10408, 10408: 10409,
}

export const honeymoonTalent: Talent = {
    id: HONEY_TALENT_ID,
    name: '合欢传承',
    description: '夜半有神人自荐枕席，授你《阳男姹女极乐妙法》；十八岁破身，此后以胴体为炉鼎，采补入道。',
    grade: 3,
    max: 1,
    exclude: [1048],
    effect: { CHR: 2, SPR: 2, LIF: 2 },
}

export const honeymoonAchievements: Achievement[] = [
    { id: 1129, name: '百人斩', description: '帐前不曾虚度', grade: 3,
        condition: 'F_HONEY>=100', hide: false, opportunity: AchievementOpportunity.Trajectory },
    { id: 1130, name: '合欢飞升', description: '雷火不焚，携千万炉鼎上青天', grade: 3,
        condition: 'TLT?[9333]&EVT?[10409]', hide: false, opportunity: AchievementOpportunity.Trajectory },
]

type HoneySpec = {
    readonly event: Event
    readonly weight: number
    readonly honey: number
}

/** 唯一真相源：新增词条只在这里加一行，下游权重 / 账本 / 白名单自动派生 */
const honeymoonSpecs: readonly HoneySpec[] = [
    {
        event: {
        id: 54055, grade: 3,
        event: "十八岁生日那夜，素衣女子自称被追杀合欢宗圣女,强迫你双修。她握住你的手贴上自己腰窝，教你把一息阳气渡进她丹田，一遍遍，直到云雨都走成了周天。\n你破了童子身,,感到交合的美妙。在一阵香艳气氛里,你学会了合欢宗至高功法《阳男姹女极乐妙法》",
        postEvent: "你踏上了合欢的道途,肩负复兴合欢宗的使命。`自那夜起，你越发喜欢这种让人舒服的功法。`",
        effect: { STR: 3, INT: 3, CHR: 3, SPR: 2, LIF: 3 },
        include: "TLT?[9333]&AGE>=18&AGE<19&EVT?[10001,10111]&EVT![54055,54056]",
        milestone: true,
        },
        weight: 1000,
        honey: 1,
    },
    {
        event: {
        id: 54056, grade: 3,
        event: "十八岁及笄，夜里来了个不相识的男子，说你天生是合欢圣体。他强迫把你抱上床，抵着檀口渡进一口暖气，教你如何在喘息里反采元阳，一节节把气海撑开。\n你破处了,感到交合的美妙。在一阵香艳气氛里,你学会了合欢宗至高功法《阳男姹女极乐妙法》",
        postEvent: "你踏上了合欢的道途,肩负复兴合欢宗的使命。`此后每逢月圆，你都记得那句：合欢不老。`",
        effect: { STR: 3, INT: 3, CHR: 4, SPR: 2, LIF: 3 },
        include: "TLT?[9333]&AGE>=18&AGE<19&EVT?[10002,10110,10111]&EVT![54055,54056]",
        milestone: true,
        },
        weight: 1000,
        honey: 1,
    },
    {
        event: {
        id: 54057, grade: 0,
        event: "你凭借《阳男姹女极乐妙法》,交了个{炮友/炉鼎},采得越来越顺手。",
        postEvent: "气海涨了一分。",
        effect: { STR: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 1000,
        honey: 2,
    },
    {
        event: {
        id: 54058, grade: 0,
        event: "你与{她/他}对坐合体,一息一息地渡。",
        postEvent: "天亮时,对方脸色白了一层。",
        effect: { STR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 800,
        honey: 2,
    },
    {
        event: {
        id: 54059, grade: 0,
        event: "{雨夜/停电夜/出租屋},你在床上行《阳男姹女极乐妙法》。",
        postEvent: "云散时,周天又紧了一圈。",
        effect: { STR: 2, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 600,
        honey: 2,
    },
    {
        event: {
        id: 54060, grade: 0,
        event: "炉鼎换了一个,你已记不清是第几炉。",
        postEvent: "新来的这个比上一个更听话。",
        effect: { STR: 1, CHR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 600,
        honey: 2,
    },
    {
        event: {
        id: 54061, grade: 0,
        event: "你放慢呼吸,等{她/他}攀上肩头再收功。",
        postEvent: "这一炉采得比上一炉足。",
        effect: { STR: 2, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 500,
        honey: 2,
    },
    {
        event: {
        id: 54062, grade: 0,
        event: "{女同事/邻居/陌生女子}自荐枕席,只求借你一分真阳。",
        postEvent: "你允了,顺手收了她一缕阴息。",
        effect: { STR: 1, CHR: 1, SPR: 1, MNY: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 500,
        honey: 2,
    },
    {
        event: {
        id: 54063, grade: 0,
        event: "合欢毕,你闭门把采来的气压实。",
        postEvent: "皮肉底下,像有谁还留着余温。",
        effect: { STR: 2, INT: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 200,
        honey: 0,
    },
    {
        event: {
        id: 54064, grade: 0,
        event: "你凭借自己的颜值,交了一个炮友,颜值{尚可/非凡/国色天香}",
        effect: { STR: 2, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 1000,
        honey: 3,
    },
    {
        event: {
        id: 54065, grade: 0,
        event: "你整天都在{女人肚皮上/男人怀里}辗转",
        effect: { STR: 2, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 1000,
        honey: 3,
    },
    {
        event: {
        id: 54066, grade: 0,
        event: "香艳的一年",
        effect: { STR: 2, CHR: 2, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 1000,
        honey: 3,
    },
    {
        event: {
        id: 54067, grade: 0,
        event: "你今年{肏了很多女人/勾引了很多男人}",
        effect: { STR: 2, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 1000,
        honey: 4,
    },
    {
        event: {
        id: 54068, grade: 0,
        event: "合体双修",
        effect: { STR: 2, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 800,
        honey: 3,
    },
    {
        event: {
        id: 54069, grade: 0,
        event: "你的一个炮友自愿成为你的炉鼎",
        effect: { STR: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 800,
        honey: 3,
    },
    {
        event: {
        id: 54070, grade: 0,
        event: "你第一次和自己的妻子双修,感觉自己并不是很喜欢妻子",
        effect: { STR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        },
        weight: 600,
        honey: 2,
    },
    {
        event: {
        id: 54071, grade: 0,
        event: "富二代在酒吧拿钱砸你,说这桌的{女伴/男伴}今晚归他。{她/他}却端着酒坐到你这边。",
        postEvent: "你没动手,只看了{她/他}一眼。酒劲散了,人也跟着你走了。",
        effect: { STR: 3, CHR: 2, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 18,
        },
        weight: 26,
        honey: 3,
    },
    {
        event: {
        id: 54072, grade: 0,
        event: "{女老板/男老板}把一条{皮带/领带}丢在桌上,说今晚照规矩来,谁都不许先求饶。",
        postEvent: "你依言{跪下/俯身},收功时反倒把{她/他}的气采了个干净。",
        effect: { STR: 3, CHR: 2, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 25,
        },
        weight: 22,
        honey: 4,
    },
    {
        event: {
        id: 54073, grade: 0,
        event: "夜场认识的{姑娘/小伙}喜欢被{系上绳结/扣住手腕},越凶越安静。",
        postEvent: "你照{她/他}的规矩收了功。临走时,{她/他}自己把奶子贴了上来。",
        effect: { STR: 2, CHR: 1, SPR: 2 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 22,
        },
        weight: 20,
        honey: 3,
    },
    {
        event: {
        id: 54074, grade: 0,
        event: "酒会上{千金/少爷}被长辈逼着敬酒,一把把你拉到前面,说这是未婚夫。",
        postEvent: "假戏一路做到车里,真气也顺势渡了过去。",
        effect: { STR: 2, INT: 1, CHR: 2, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 20,
        },
        weight: 20,
        honey: 3,
    },
    {
        event: {
        id: 54075, grade: 0,
        event: "{集团老板/富家少爷}开价一百万,要你陪{她/他}过周末。",
        postEvent: "钱收了,气也采了。{她/他}说下周继续。",
        effect: { STR: 2, CHR: 1, SPR: 2, MNY: 2 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 24,
        },
        weight: 18,
        honey: 3,
    },
    {
        event: {
        id: 54076, grade: 0,
        event: "{合租的警花/隔壁的富家子}一直当你是{老实人/良家子},直到半夜两个人偶然发生关系。",
        effect: { STR: 3, CHR: 1, SPR: 2 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 28,
        },
        weight: 16,
        honey: 3,
    },
    {
        event: {
        id: 54077, grade: 0,
        event: "地下拳场赢了那场,{看台上的女人/看台上的男人}把外套丢给你,说今晚随便开价。",
        postEvent: "你没要钱,只要了{她/他}。",
        effect: { STR: 3, INT: 1, CHR: 1, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 30,
        },
        weight: 14,
        honey: 4,
    },
    {
        event: {
        id: 54078, grade: 0,
        event: "酒吧散场,{黑丝秘书/西装少爷}在门口拦你,说车钥匙可以不要,只要你今晚。",
        postEvent: "双方意义上的白嫖。丹田比钱包鼓。",
        effect: { STR: 2, CHR: 1, SPR: 2 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 20,
        },
        weight: 14,
        honey: 3,
    },
    {
        event: {
        id: 54079, grade: 0,
        event: "霓虹太吵,你回住处照《阳男姹女极乐妙法》把气息压回丹田。",
        postEvent: "门外高跟鞋声走远了,灯还亮着。",
        effect: { STR: 2, INT: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=19&AGE<100&EVT?[54055,54056]",
        cooldown: 15,
        },
        weight: 8,
        honey: 0,
    },
    {
        event: {
        id: 54080, grade: 0,
        event: "上界{仙君/剑修/妖皇}点你侍寝,你顺手把{她/他}也收成了炉鼎。",
        postEvent: "道侣的仙元渡来,玉牌归你掌。",
        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 1000,
        honey: 0,
    },
    {
        event: {
        id: 54081, grade: 0,
        event: "你在灵脉洞府吐纳仙灵,顺带让侍鼎替你添了炉火。",
        postEvent: "《合欢道典》自己翻了一页。",
        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 800,
        honey: 0,
    },
    {
        event: {
        id: 54082, grade: 0,
        event: "新收的炉鼎跪在玉案下不敢抬头,契上按的是{她/他}的手印。",
        postEvent: "你已记不清是第几炉。",
        effect: { STR: 5, INT: 2, CHR: 2, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 600,
        honey: 0,
    },
    {
        event: {
        id: 54083, grade: 0,
        event: "合欢殿开席,满座都是来投道侣的,你只挑合眼缘的。",
        postEvent: "席上有人问你收不收门人。",
        effect: { STR: 5, INT: 2, CHR: 1, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 600,
        honey: 0,
    },
    {
        event: {
        id: 54084, grade: 0,
        event: "{侍鼎/炉奴}替你添火,火到最旺时你让{她/他}退到幔后候着。",
        postEvent: "炉鼎是炉,也是人。",
        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 500,
        honey: 0,
    },
    {
        event: {
        id: 54085, grade: 0,
        event: "那位不肯低头的{剑修/仙君},被你以魅惑大道收进帐下。",
        postEvent: "拔剑时还嘴硬,出殿时已唤你师尊。",
        effect: { STR: 5, INT: 2, CHR: 1, SPR: 2 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 400,
        honey: 0,
    },
    {
        event: {
        id: 54086, grade: 0,
        event: "你闭关百年,把采来的仙息炼成道果。",
        postEvent: "出关时侍鼎已换了两批。",
        effect: { STR: 5, INT: 2, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 200,
        honey: 0,
    },
    {
        event: {
        id: 54087, grade: 0,
        event: "《合欢道典》又解一重,情与欲本是一炉。",
        postEvent: "火候到了,分不清谁在采谁。",
        effect: { STR: 5, INT: 3, CHR: 1, SPR: 2 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 150,
        honey: 0,
    },
    {
        event: {
        id: 54088, grade: 0,
        event: "上古合欢魔祖的遗府开门,你取了《欢欲道印》,顺手收了守阵的两个石女。",
        postEvent: "出来时玉牌上多了一行你的道号。",
        effect: { STR: 8, INT: 3, CHR: 3, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 25,
        },
        weight: 30,
        honey: 0,
    },
    {
        event: {
        id: 54089, grade: 0,
        event: "天河宴上几位仙君拿道侣跟你赌,你回眸一笑,满座都输了。",
        postEvent: "天明时赌注抬进洞府。九转灵药在左,人在右。",
        effect: { STR: 6, INT: 2, CHR: 3, SPR: 2, MNY: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 20,
        },
        weight: 25,
        honey: 0,
    },
    {
        event: {
        id: 54090, grade: 0,
        event: "合欢宗长老赐你《乙字鼎令》,从此你可以自己立奴籍。",
        postEvent: "来投帖的人排到山门外。你只收肯诚心修合欢道的。",
        effect: { STR: 7, INT: 3, CHR: 2, SPR: 3, MNY: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 30,
        },
        weight: 22,
        honey: 0,
    },
    {
        event: {
        id: 54091, grade: 0,
        event: "妖族皇女化形来投,自请入帐为炉鼎,只求解一身血脉咒。",
        postEvent: "解咒那夜,她把妖丹也一并交了出来。",
        effect: { STR: 6, INT: 2, CHR: 3, SPR: 2 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 28,
        },
        weight: 20,
        honey: 0,
    },
    {
        event: {
        id: 54092, grade: 0,
        event: "一位闭关三百年的剑修找你论道,出殿时唤你师尊。",
        postEvent: "他的剑意被你收进炉里,成了《合欢剑炉》的第一缕火。",
        effect: { STR: 7, INT: 3, CHR: 3, SPR: 3 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 25,
        },
        weight: 18,
        honey: 0,
    },
    {
        event: {
        id: 54093, grade: 0,
        event: "仙市开仓,你买下一批战俘,亲手给他们刻了侍鼎的契。",
        postEvent: "有人笑你铺张。你只道:缺的不是人,是肯听话的人。",
        effect: { STR: 5, INT: 2, CHR: 2, SPR: 2, MNY: -1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 22,
        },
        weight: 16,
        honey: 0,
    },
    {
        event: {
        id: 54094, grade: 0,
        event: "秘境里一尊上古采补大能要夺你道果,反被你采干净了。",
        postEvent: "腕上浮出一道《反采》真印。",
        effect: { STR: 8, INT: 3, CHR: 2, SPR: 3 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 35,
        },
        weight: 15,
        honey: 0,
    },
    {
        event: {
        id: 54095, grade: 0,
        event: "陨落仙帝的旧宠捧着秘库来换你一夜,你收了库房也收了她。",
        postEvent: "库房归了宗门,人归了你的帐。",
        effect: { STR: 6, INT: 2, CHR: 2, SPR: 3, MNY: 2 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 30,
        },
        weight: 12,
        honey: 0,
    },
    {
        event: {
        id: 54096, grade: 0,
        event: "你在《合欢碑》前坐了九十九年,起身时碑上多了一道纹。",
        postEvent: "你终于悟了「情即道,欲即炉」。",
        effect: { STR: 5, INT: 4, CHR: 1, SPR: 3 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        cooldown: 40,
        },
        weight: 10,
        honey: 0,
    },
    {
        event: {
        id: 54097, grade: 3,
        event: "你不必再主动采补了。只需回眸,便有{仙君/剑修/妖皇}自己解衣跪到帐前。",
        postEvent: "你悟出了魅惑大道",
        effect: { STR: 20, INT: 20, CHR: 5, SPR: 5, LIF: 5 },
        include: "TLT?[9333]&AGE>=40&AGE<100&F_HONEY>=60",
        exclude: 'EVT?[54097]',
        },
        weight: 600,
        honey: 0,
    },
    {
        event: {
        id: 54098, grade: 3,
        event: "那一夜你和{道侣/炉鼎}同时到了极乐,阴阳在丹田里合成一团光,屋瓦上落了细碎的雷。",
        postEvent: "你悟出了合欢大道。",
        effect: { STR: 50, INT: 50, CHR: 5, SPR: 10, LIF: 10 },
        include: "TLT?[9333]&AGE>=50&AGE<100&F_HONEY>=100&EVT?[54097]",
        exclude: 'EVT?[54098]',
        },
        weight: 900,
        honey: 0,
    },
    {
        event: {
        id: 54099, grade: 3,
        event: "百岁那年，你发现师尊也不过如此,当年的{他/她}已经是苟延残喘,{他/她}告诉你足够去上界闯荡了,在这之前要来一场最后的极乐",
        postEvent: "你拢好衣襟，回想着自己在人间香艳的场面，向上界进发。",
        effect: { STR: 10, INT: 10, CHR: 5, SPR: 5, LIF: 10 },
        include: "TLT?[9333]&AGE>=100&AGE<101&EVT![54099]",
        milestone: true,
        },
        weight: 1000,
        honey: 0,
    },
    {
        event: {
        id: HONEY_TRIAL, grade: 3,
        event: "五百岁上，上界的九重雷劫终于寻到了你。你拢了拢衣襟，帐前诸天皆静。",
        postEvent: "魅惑与合欢两道齐鸣，雷火自两侧分开。",
        include: "TLT?[9333]&AGE>=500&AGE<501&EVT?[54099,54097,54098]",
        milestone: true,
        branch: [{ condition: 'TLT?[9333]&EVT?[54097,54098]', event: 10391 }],
        },
        weight: 1000,
        honey: 0,
    },
    {
        event: {
        id: 54101, grade: 0,
        event: "合体双修",
        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 3000,
        honey: 0,
    },
    {
        event: {
        id: 54102, grade: 0,
        event: "四处寻找上好的炉鼎和自己双修",
        effect: { STR: 5, INT: 1, CHR: 1, SPR: 1 },
        include: "TLT?[9333]&AGE>=100&EVT?[54099]",
        },
        weight: 2800,
        honey: 0,
    }
]

/** 死亡封死：一旦日志里出现过「你死了」(10000)，本线任何词条都不再进池 */
export const HONEY_DEATH_GUARD = 'EVT![10000]'
export const honeymoonEvents: Event[] = honeymoonSpecs.map(s => ({
    ...s.event,
    include: s.event.include ? `${s.event.include}&${HONEY_DEATH_GUARD}` : HONEY_DEATH_GUARD,
}))
export const honeymoonEventWeights: Map<number, number> = new Map(
    honeymoonSpecs.map(s => [s.event.id, s.weight]),
)
/** 事件 → 采补计数（F_HONEY）增量；挂在引擎结算层，与职业账本同构 */
export const honeymoonLedger: Readonly<Record<number, number>> = Object.fromEntries(
    honeymoonSpecs.filter(s => s.honey !== 0).map(s => [s.event.id, s.honey]),
)
/** 合欢词条全部进修仙隔离白名单，避免命中修仙锚点后自创词条被误屏蔽 */
export const honeymoonCompatibleEvents: readonly Event['id'][] = honeymoonSpecs.map(s => s.event.id)

/** 18 岁入门旗标：此后随机池只留合欢本线，原版与其余轨道全部退场 */
export const HONEY_EXCLUSIVE_ANCHORS: readonly Event['id'][] = [HONEY_18_MALE, HONEY_18_FEMALE]
/** 独占白名单：本线全部词条 + 原版 10391 渡劫入口（年龄池 500 岁，两大道才放行） */
export const HONEY_EXCLUSIVE_ALLOWED: readonly Event['id'][] = [
    ...honeymoonCompatibleEvents,
    10391,
]
export function inHoneymoonExclusive(triggeredEvents: ReadonlySet<Event['id']>): boolean {
    return HONEY_EXCLUSIVE_ANCHORS.some(id => triggeredEvents.has(id))
}
/** 主池 / 风味轨 / 大事扫描共用：18 岁入门后只放行本线词条与两大道后的 10391 */
export function isHoneymoonExclusiveBlocked(
    id: Event['id'],
    triggeredEvents: ReadonlySet<Event['id']>,
): boolean {
    if (!inHoneymoonExclusive(triggeredEvents)) return false
    if (id === 10391) {
        return !(triggeredEvents.has(HONEY_DAO_CHARM) && triggeredEvents.has(HONEY_DAO_UNION))
    }
    return !HONEY_EXCLUSIVE_ALLOWED.includes(id)
}

/** 出生性别旗标 → 变量填词用（照原版 10001/10002/10110/10111） */
export type HoneyGender = 'male' | 'female' | 'other'
export function genderFromEvents(triggered: ReadonlySet<number>): HoneyGender {
    if (triggered.has(10001)) return 'male'
    if (triggered.has(10002)) return 'female'
    return 'other'
}

/**
 * 性别变量目录：key = 文案里的 `{...}` 原文，value = [男主角可选串, 女主角可选串]。
 * 一律取与出生性别**相反**的对象（男→女、女→男）；男主角视角保持用户填词一字不改。
 * 新增含性别的变量组必须在此登记，否则 validateHoneymoonCatalog 拦下。
 */
export const HONEY_GENDERED_OPTIONS: Readonly<Record<string, readonly [string, string]>> = {
    '{她/他}': ['她', '他'],
    '{他/她}': ['她', '他'],
    '{女伴/男伴}': ['女伴', '男伴'],
    '{女老板/男老板}': ['女老板', '男老板'],
    '{姑娘/小伙}': ['姑娘', '小伙'],
    '{千金/少爷}': ['千金', '少爷'],
    '{集团老板/富家少爷}': ['集团老板', '富家少爷'],
    '{合租的警花/隔壁的富家子}': ['合租的警花', '隔壁的富家子'],
    '{看台上的女人/看台上的男人}': ['看台上的女人', '看台上的男人'],
    '{黑丝秘书/西装少爷}': ['黑丝秘书', '西装少爷'],
    '{女人肚皮上/男人怀里}': ['女人肚皮上', '男人怀里'],
    '{肏了很多女人/勾引了很多男人}': ['肏了很多女人', '勾引了很多男人'],
    '{女同事/邻居/陌生女子}': ['女同事/邻居/陌生女子', '男同事/邻居/陌生男子'],
}

/** 跟随主角自身性别的变量组（不是对象性别） */
export const HONEY_SELF_GENDERED_OPTIONS: Readonly<Record<string, readonly [string, string]>> = {
    '{老实人/良家子}': ['老实人', '良家子'],
}

/** 不在变量组里、但写死了对象性别的整词替换：[男主角原文, 女主角对调] */
export const HONEY_GENDER_SWAPS: Readonly<Record<string, readonly [string, string]>> = {
    '收了她一缕阴息': ['收了她一缕阴息', '收了他一缕阳息'],
    '妻子': ['妻子', '丈夫'],
    '未婚夫': ['未婚夫', '未婚妻'],
    '两个石女': ['两个石女', '两个石人'],
    '妖族皇女': ['妖族皇女', '妖族皇子'],
    '她把妖丹': ['她把妖丹', '他把妖丹'],
    '他的剑意': ['她的剑意', '他的剑意'],
    '也收了她。': ['也收了她。', '也收了他。'],
}

const GENDER_MARKER = /[男女她他妻夫姑娘少爷千金警花秘书黑丝西装小伙]/
const MALE_OBJECT_MARKER = /男|他|少爷|小伙|富家子|西装|夫/
const FEMALE_OBJECT_MARKER = /女|她|姑娘|千金|警花|秘书|黑丝|妻/

function pickVariant(options: readonly string[], eventId: number, age: number): string {
    if (options.length === 1) return options[0]!
    const hash = (eventId * 31 + age * 17 + options.length * 7) % options.length
    return options[hash]!
}

/**
 * {A/B/C} 变量自动填词：不新增玩家决策点、不消耗任何 RNG 流。
 * 性别变量按出生性别取异性对象；其余组由事件 ID + 年龄确定性取模，同种子同结果。
 */
export function resolveHoneymoonText(
    text: string,
    gender: HoneyGender,
    eventId: number,
    age: number,
): string {
    let out = text
    if (out.includes('{')) {
        out = out.replace(/\{([^{}]+)\}/g, (whole, raw: string) => {
            const key = `{${raw}}`
            const pair = HONEY_GENDERED_OPTIONS[key] ?? HONEY_SELF_GENDERED_OPTIONS[key]
            if (pair) {
                const chosen = gender === 'female' ? pair[1] : pair[0]
                return pickVariant(chosen.split('/'), eventId, age)
            }
            const options = raw.split('/')
            if (options.length < 2) return whole
            return pickVariant(options, eventId, age)
        })
    }
    for (const [src, pair] of Object.entries(HONEY_GENDER_SWAPS))
        out = out.split(src).join(gender === 'female' ? pair[1] : pair[0])
    return out
}

/** 目录自检：撞号 / 挡劫映射漂移 / 账本与词条一致 / 与 1048 互斥 */
export function validateHoneymoonCatalog(
    knownEvents: ReadonlyMap<number, Event> = new Map(),
    knownTalents: ReadonlySet<number> = new Set(),
    knownAchievements: ReadonlySet<number> = new Set(),
): string[] {
    const issues: string[] = []
    const ids = new Set<number>()
    for (const s of honeymoonSpecs) {
        const e = s.event
        if (ids.has(e.id)) issues.push(`合欢事件 ${e.id} 撞号`)
        ids.add(e.id)
        if (e.id < 50000) issues.push(`合欢事件 ${e.id} 不在扩展段`)
        if (s.weight <= 0) issues.push(`合欢事件 ${e.id} 权重非正`)
        if ((honeymoonLedger[e.id] ?? 0) !== s.honey)
            issues.push(`合欢事件 ${e.id} 账本与 specs 不一致`)
        if (e.effect?.flags?.F_HONEY !== undefined)
            issues.push(`合欢事件 ${e.id} 重复在 effect.flags 写 F_HONEY（会双重记账）`)
        // 变量口径自检：花括号必须成对闭合
        const opens = (e.event.match(/\{/g) ?? []).length
        const closes = (e.event.match(/\}/g) ?? []).length
        if (opens !== closes) issues.push(`合欢事件 ${e.id} 变量括号不配对`)
        if (e.include && !e.include.includes('TLT?[9333]'))
            issues.push(`合欢事件 ${e.id} 未挂 9333 天赋门`)
        if (knownEvents.size && knownEvents.has(e.id) && !ids.has(e.id))
            issues.push(`合欢事件 ${e.id} 与原版/扩展撞号`)
    }
    // 死亡封死由派生层统一追加，自检盯派生产物，保证新增词条自动继承
    for (const e of honeymoonEvents) {
        if (!e.include?.includes(HONEY_DEATH_GUARD))
            issues.push(`合欢事件 ${e.id} 未挂死亡封死 ${HONEY_DEATH_GUARD}`)
    }
    const enter = honeymoonSpecs.find(s => s.event.id === HONEY_ENTER)?.event
    if (!enter || enter.branch?.some(b => b.event === 10391))
        issues.push('100 岁上界入口 54099 不得直连 10391 雷劫（雷劫回原版 500 岁）')
    if (HONEY_EXCLUSIVE_ALLOWED.filter(id => id === 10391).length !== 1)
        issues.push('独占白名单必须且只放行原版 10391 一处渡劫入口')
    for (const id of [HONEY_18_MALE, HONEY_18_FEMALE, HONEY_DAO_CHARM, HONEY_DAO_UNION, HONEY_ENTER, HONEY_TRIAL]) {
        if (!ids.has(id)) issues.push(`合欢锚点事件 ${id} 缺失`)
    }
    const trial = honeymoonSpecs.find(s => s.event.id === HONEY_TRIAL)?.event
    if (!trial || trial.branch?.[0]?.event !== 10391)
        issues.push('500 岁渡劫入口 54100 必须接原版 10391，且不得提前到 100 岁')
    // 上界两条核心双修词条必须权重最高
    for (const id of [54101, 54102]) {
        const spec = honeymoonSpecs.find(s => s.event.id === id)
        if (!spec) issues.push(`上界核心双修词条 ${id} 缺失`)
    }
    const upperOthers = honeymoonSpecs
        .filter(s => s.event.include?.includes('AGE>=100&EVT?[54099]') &&
            s.event.id !== HONEY_ENTER && s.event.id !== 54101 && s.event.id !== 54102)
        .map(s => s.weight)
    const coreFloor = Math.min(honeymoonEventWeights.get(54101) ?? 0, honeymoonEventWeights.get(54102) ?? 0)
    if (upperOthers.length && coreFloor <= Math.max(...upperOthers))
        issues.push('上界「合体双修」「四处寻找上好的炉鼎和自己双修」必须是权重最高的两条')
    // 性别变量目录自检：凡带性别标记的变量组必须显式登记，且对象方向与出生性别相反
    const allText = honeymoonEvents.flatMap(e => [e.event, e.postEvent ?? '']).join('\n')
    const groups = new Set<string>()
    for (const m of allText.matchAll(/\{([^{}]+)\}/g)) {
        const raw = m[1]!
        if (GENDER_MARKER.test(raw)) groups.add(`{${raw}}`)
    }
    for (const key of groups) {
        if (!HONEY_GENDERED_OPTIONS[key] && !HONEY_SELF_GENDERED_OPTIONS[key])
            issues.push(`性别变量组 ${key} 未登记到性别目录`)
    }
    for (const [key, pair] of Object.entries(HONEY_GENDERED_OPTIONS)) {
        if (MALE_OBJECT_MARKER.test(pair[0])) issues.push(`性别变量 ${key} 男主角选项含男性对象`)
        if (FEMALE_OBJECT_MARKER.test(pair[1])) issues.push(`性别变量 ${key} 女主角选项含女性对象`)
        if (!allText.includes(key)) issues.push(`性别变量 ${key} 已不在任何合欢词条中`)
    }
    for (const [src, pair] of Object.entries(HONEY_GENDER_SWAPS)) {
        if (pair[0] === pair[1] || !allText.includes(src))
            issues.push(`性别对调 ${src} 与原词条不符`)
    }
    if (honeymoonTalent.exclude?.includes(1048) !== true)
        issues.push('9333 未与 1048 互斥')
    if (knownTalents.size && !knownTalents.has(1048))
        issues.push('互斥目标 1048 不存在于天赋表')
    const ownAchievements = new Set(honeymoonAchievements.map(a => a.id))
    for (const a of honeymoonAchievements) {
        if (knownAchievements.size && knownAchievements.has(a.id) && !ownAchievements.has(a.id))
            issues.push(`合欢成就 ${a.id} 撞号`)
    }
    // 挡劫映射必须与原版 branch 成功分支首条一致（防原版改动导致漂移）
    for (const [src, dst] of Object.entries(honeymoonBypass)) {
        const orig = knownEvents.get(Number(src))
        if (orig && orig.branch?.[0]?.event !== dst)
            issues.push(`挡劫映射 ${src}->${dst} 与原版成功分支不符`)
    }
    return issues
}
