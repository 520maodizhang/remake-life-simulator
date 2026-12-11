import { useGoHome } from '@remake/hooks'
import './Guide.css'

/** 词条作者说明页。内容与工作区《人生模拟器词条总表.xlsx》的说明/机制字典保持一致。 */
export default function Guide() {
    const goHome = useGoHome()
    return (
        <div className="screen guide">
            <div className="guide-head">
                <button className="primary" onClick={goHome}>
                    返回
                </button>
                <h2>词条说明</h2>
            </div>

            <div className="guide-scroll hide-scrollbar">
                <section>
                    <h3>一句话讲清这个游戏怎么跑</h3>
                    <p>
                        开局抽天赋、分点数，然后每过一年，引擎从当前年龄的事件池里按权重抽一条事件，念给你听、改你的属性，直到死亡。
                        玩家全程不做选择——差别来自你开局的天赋和点数，以及运气。
                    </p>
                    <p className="guide-quote">
                        剧情线为主，天赋为根，随机事件增风味。线是骨架，天赋决定能不能上线、从哪起步，随机事件只调味。
                    </p>
                </section>

                <section>
                    <h3>各种词条的准确叫法</h3>
                    <dl className="guide-dl">
                        <dt>词条</dt>
                        <dd>一条游戏内容。就是表格里的一行：一段文字 + 一堆规则。</dd>
                        <dt>事件</dt>
                        <dd>人生里发生的一件事，每年抽一条。文案给玩家看，条件决定它何时出现。</dd>
                        <dt>天赋</dt>
                        <dd>开局抽到的能力。是“钥匙”——决定你能不能进某条线，或给某条线供货。</dd>
                        <dt>成就</dt>
                        <dd>达成某个条件的证明，在特定时机（开局/过程/总结/重开）检查解锁。</dd>
                        <dt>线 / 剧情线</dt>
                        <dd>一串有因果的事件：入口 → 属性分叉 → 跟进 → 终点。原版词条与自创词条都按线组织。</dd>
                        <dt>旗标事件</dt>
                        <dd>用来“记住某事发生过”的事件。后文用 EVT?[编号] 判断是否走过了。</dd>
                        <dt>屏蔽表</dt>
                        <dd>拿到某个旗标后，屏蔽掉不合时宜的事件。比如电竞夺冠后不再 996，避免两条线串戏。</dd>
                        <dt>权重</dt>
                        <dd>进随机池后的相对分量，越大越常见。不是百分比——60 不是 60% 概率，只是比 400 难抽到。</dd>
                        <dt>状态账本</dt>
                        <dd>本局的一组命名数字（F_ 开头），如『累计拿过几次冠军』。重开即清零。EVT 只能问『有没有触发过』，状态账本能问『有几次』。</dd>
                        <dt>时序</dt>
                        <dd>控制『什么时候发生』。<code>delay</code> 让事件满足条件后再等 N 年才出现；<code>cooldown</code> 让同类事件触发后 N 年内不再来。年数可以写死（<code>8</code>），也可以写区间（<code>[5,12]</code>）——首次用到时掷一次骰定下实际年数，同一局不再改，不同局各有各的节奏。时间倒流会把年龄拨回过去，此时时序账本连同掷定的年数一起重置，等待和冷却从倒流后的年龄重新掷、重新算，就像真的回到过去重活一遍。</dd>
                    </dl>
                </section>

                <section>
                    <h3>四种叙事结构怎么填</h3>
                    <dl className="guide-dl">
                        <dt>线性链</dt>
                        <dd>A → B → C → D。每条事件的“前置条件”写上一条的编号，如 B 填 <code>EVT?[52201]</code>，就串成一条线。</dd>
                        <dt>分支（按属性分叉）</dt>
                        <dd>父事件的“分支”列填 <code>条件:事件编号</code>，如 <code>INT&gt;8:52312</code>。满足条件时引擎强制接上子事件，同年发生，玩家不选择。</dd>
                        <dt>多结局</dt>
                        <dd>写多条互斥的终点事件，各填不同前置条件，用“排除条件”互相挡住。想精确控制每条的概率，就给它们填同一个 chanceGroup，概率写进 chance，全组只掷一次骰。</dd>
                        <dt>结果分流（branch group）</dt>
                        <dd>一个事件触发后要按概率走不同结果（投资暴涨/小涨/小跌/大跌）时，给它写多条 branch，填同一个 group、各自填 chance 份额，引擎全组只掷一次骰、只走一条。跟 chanceGroup 对称：chanceGroup 管“事件之间”，branch group 管“一个事件的结果之间”。</dd>
                        <dt>单结局</dt>
                        <dd>只写一条终点事件，后面不再接节点。比如“你把它埋在楼下那棵树下”就是终点。</dd>
                        <dt>风味轨道</dt>
                        <dd>五条轨：父母 / 子女 / 兄弟姐妹三条关系轨，外加收支（cash）与健康（health）两条生活轨。填了“风味轨道”和年龄区间的事件不跟主线抢位，每轨按自己的节奏抽一条（父母 3 年、子女 2 年、兄弟姐妹 4 年、收支和健康每年）、独立显示一行。<b>每条风味一辈子只出现一次</b>，不会隔几年又把「买了车」「省吃俭用」念一遍。关系轨标了“联系”的风味会刷新关系值，久不联系则按累加概率变淡；生活轨写收支 / 健康账本，攒够阈值自动折成家境或体质。原版吸毒与癌症词条全部留主线，健康轨的同题材内容都是自创的；晚期癌症仍走原版主线，年纪大了可能突然查出。健康轨还能走早发现线：花钱年年体检，少数人照出早期阴影，接着化疗、掉头发、身体虚弱，多半能治好；也能按原版出生时的男女，走上甲状腺、乳腺、前列腺或睾丸的易治愈癌种线，治疗要花钱，治好了往后每年还要复查，体检过的人康复率更高。抽到原版「癌症被攻克了」时，得没得过癌会有两句不同的追加感慨。大事（结婚、生子、父母去世）另填 milestone，条件满足必定发生一次。</dd>
                    </dl>
                    <p className="guide-tip">
                        概率化 v1 + v2 已上线：条件命中后还能再掷一次百分比骰子，也能逐年累计、按互斥组抽结局。不填 chance 就是原来的必定触发，原版词条零改动；权重决定“进池后抽谁”，chance 决定“有没有资格进池”。
                    </p>
                </section>

                <section>
                    <h3>字段怎么写</h3>
                    <div className="guide-table-wrap">
                        <table className="guide-table">
                            <thead>
                                <tr><th>字段</th><th>写法</th><th>作用 / 限制</th></tr>
                            </thead>
                            <tbody>
                                <tr><td>AGE 年龄</td><td><code>AGE&gt;=18</code> <code>AGE&lt;35</code></td><td>按岁数限制。区间要写两个比较，<code>AGE?[18]</code> 只匹配正好 18 岁。</td></tr>
                                <tr><td>EVT 事件</td><td><code>EVT?[52201]</code> / <code>EVT![123]</code></td><td>问号=触发过，叹号=从未触发。填多个编号是“任一命中”。</td></tr>
                                <tr><td>TLT 天赋</td><td><code>TLT?[1116]</code></td><td>判断开局是否抽到该天赋。</td></tr>
                                <tr><td>属性</td><td><code>INT&gt;=8</code> <code>STR&lt;4</code></td><td>INT智力 STR体质 CHR颜值 MNY家境 SPR快乐 LIF寿命。</td></tr>
                                <tr><td>条件连接</td><td><code>&amp;</code> 并且 <code>|</code> 或者</td><td>可用括号分组。<code>?</code> 是“属于数组”，不是区间。</td></tr>
                                <tr><td>include</td><td><code>EVT?[上一条ID]</code></td><td>前置条件。线性链靠它串，也可写属性当入口。</td></tr>
                                <tr><td>exclude</td><td><code>EVT?[自身ID]</code></td><td>排除条件。填自身编号实现“一生只触发一次”。</td></tr>
                                <tr><td>branch</td><td><code>条件:事件ID</code> <code>group名</code></td><td>强制子事件，同年发生，只支持一层。填 group 后同组分支共掷一次骰、按 chance 份额只走一条。</td></tr>
                                <tr><td>chance</td><td><code>30</code></td><td>条件命中后只有 30% 进池；0~100 整数，不填等于 100。</td></tr>
                                <tr><td>chanceBy</td><td><code>{'[{"condition":"STR<2&MNY<3","chance":30}]'}</code></td><td>不同条件不同概率，按顺序取第一条命中的规则。</td></tr>
                                <tr><td>chanceLabel</td><td>体质&lt;2 且 家境&lt;3</td><td>内部判定说明的人话，可省略；不显示给玩家，日志照原版只念事件。</td></tr>
                                <tr><td>chanceStep</td><td><code>15</code></td><td>v2 累计：每失败一次，下次概率加 15。不填就不累计。</td></tr>
                                <tr><td>chanceCap</td><td><code>90</code></td><td>累计上限，默认 100，只在写了 chanceStep 时生效。</td></tr>
                                <tr><td>chanceGroup</td><td><code>streamerAfter</code></td><td>v2 互斥组：同名事件共掷一次骰，chance 作为组内份额；份额不足 100 时剩下的是“什么都没发生”。</td></tr>
                                <tr><td>TRIES / SINCE / LAST</td><td><code>TRIES&gt;=2</code></td><td>v2 状态记忆：当前事件连续未触发次数 / 距上次判定年数 / 上次是否通过。只用在 chanceBy 等概率条件里。</td></tr>
                                <tr><td>F_ 状态账本</td><td><code>F_GLORY&gt;=3</code></td><td>读本局命名变量，缺省 0。键以 F_ 开头、只用字母数字下划线；可写在 include / exclude / branch / chanceBy 里。</td></tr>
                                <tr><td>effect</td><td><code>{'{"SPR":2,"MNY":-1}'}</code></td><td>属性增减，正数加负数减。</td></tr>
                                <tr><td>flags 增减</td><td><code>{'{"flags":{"F_GLORY":1}}'}</code></td><td>状态账本增减，写在 effect 里。先有冠军节点各 +1，退役时才能按累计数分叉。</td></tr>
                                <tr><td>setFlags 覆盖</td><td><code>{'{"setFlags":{"F_GLORY":0}}'}</code></td><td>覆盖赋值，先于 flags 增减生效，与属性 set / effect 同语义。</td></tr>
                                <tr><td>delay 延迟</td><td><code>8</code> 或 <code>[5,12]</code></td><td>首次命中条件后等 N 年才进池；等待期不掷骰、不抽中。写区间时首次命中掷定一个年数（宠物 5~12 年、比特币 4~10 年），同局不再变。</td></tr>
                                <tr><td>cooldown 冷却</td><td><code>5</code> 或 <code>[2,6]</code></td><td>真正触发后 N 年内不再进池，到期自动恢复。写区间时触发后掷定实际年数，用于会重复的同类事件不要扎堆。</td></tr>
                                <tr><td>倒流重置</td><td>自动</td><td>时间倒流（负年龄效果）第一次触发时，等待进度和冷却一起清零重算。同一个倒流事件只重置一次，避免反复清零让等待永远等不到。</td></tr>
                                <tr><td>set 覆盖</td><td><code>{'{"set":{"INT":15}}'}</code></td><td>整体改写属性而非相加，特殊线才用。</td></tr>
                                <tr><td>NoRandom</td><td>是 / 空</td><td>该事件不进随机池，只能被 branch 强制触发。</td></tr>
                                <tr><td>postEvent</td><td>一段文字</td><td>主事件文字后立刻追加显示。</td></tr>
                                <tr><td>grade</td><td>0白 1蓝 2紫 3橙</td><td>只影响颜色和图鉴，不影响触发概率。</td></tr>
                                <tr><td>hide</td><td>是 / 空</td><td>隐藏成就，解锁前不显示名字。</td></tr>
                                <tr><td>opportunity</td><td>START / TRAJECTORY / SUMMARY / END</td><td>成就判定时机：开局 / 过程中 / 总结 / 重开。</td></tr>
                                <tr><td>weight 权重</td><td>正整数，如 2500</td><td>相对分量，越大越常见。不是概率。</td></tr>
                                <tr><td>屏蔽表</td><td>旗标ID → 被屏蔽ID列表</td><td>拿到旗标后这些事件不再进随机池，但不拦 branch 子事件。</td></tr>
                                <tr><td>max 上限</td><td>整数，如 3</td><td>天赋最多可被抽到几次。</td></tr>
                                <tr><td>replacement 盲盒</td><td><code>{'{"grade":3}'}</code></td><td>抽到该天赋时改为抽指定稀有度或指定列表。</td></tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section>
                    <h3>游戏是怎么跑起来的</h3>
                    <ol className="guide-flow">
                        <li><b>开局</b>：抽天赋（受稀有度、上限、盲盒影响），再把点数分到五项属性。天赋可能附带加成或替换效果。</li>
                        <li><b>每年</b>：引擎查当前年龄的事件池，过滤掉不满足前置、命中排除、或被屏蔽的事件；再过时序闸门（首次命中区间 delay 时掷一个年数存进账本，之后按这个数等；未到年数、cooldown 冷却中的挡下，挡光了就看下一层，不判寿终）；然后 chanceGroup 同组共掷一次骰，其余写了 chance 的事件掷百分比（chanceStep 按历史失败次数累加），最后按权重抽一条。玩家不做选择。</li>
                        <li><b>大事优先</b>：标了 milestone 的人生大事（结婚、生子、父母去世等）条件满足就必定发生一次、优先级高于主线，同类靠自身 EVT 去重。</li>
                        <li><b>结算</b>：显示事件文字（含追加文本），施加属性变化，写入状态账本（flags 增减 / setFlags 覆盖）；命中 branch 则同年强制接上子事件，branch 条件可读已累积的 F_ 变量。若这条事件让时间倒流（年龄减少），时序账本连同掷定的年数一起清空，倒流后重新掷、重新算——但同一倒流事件只清一次。</li>
                        <li><b>风味轨道</b>：每轨按自己的间隔抽一条风味事件（父母 3 年、子女 2 年、兄弟 4 年、收支/健康每年），独立显示一行、不占主线位；每条风味一生只触发一次。父母 / 子女 / 兄弟姐妹三条关系轨：抽到“联系”类就刷新关系值与时间戳，距上次联系超过 6 年按累加概率（20% 起、每年 +10%、封顶 80%）衰减关系值，对象去世后对应轨自动停。<b>收支轨</b>写 F_CASH 账本，每满 30 兑 1 点家境（挣钱与负债都可兑，遗产 30 点＝一辈子的积蓄）；<b>健康轨</b>写 F_HEALTH 账本，每满 6 兑 −1 体质，债高且体质见底才用概率判重病，绝不直接扣寿命。账本只结算上一轮攒下的部分，刚进账的留到下一轮。癌症分三条线：晚发现走主线，年纪大了突然查出晚期；早发现走健康轨，先花钱体检，照出早期阴影后化疗，95% 康复；另有按原版出生男女分流的易治愈癌种线（女：甲状腺/乳腺，男：前列腺/睾丸），治疗花钱、治愈后每年复查费 3 点，体检过的人康复 95%、没体检的 60%。概率是固定百分比，跟你的体质智力无关。原版还有一句「癌症被攻克了」：得过癌的人遇上它会劫后余生，先攻克再得癌则是另一番感慨，都会紧跟事件多说一句。</li>
                        <li><b>成就</b>：在开局 / 过程中 / 总结 / 重开四个时机检查条件，满足就解锁。</li>
                        <li><b>结束</b>：寿命耗尽或触发死亡事件后进入总结，之后可重开、复活、时间倒流。</li>
                    </ol>
                    <p className="guide-tip">
                        核心原则：<b>剧情线为主，天赋为根，随机事件增风味。</b> 线是骨架（入口→属性分叉→跟进→终点）；天赋决定能否上线和从哪起步；随机事件只调味，不改变线的归属。屏蔽表用来防止两条线串戏——电竞夺冠后不再 996、考上大学后不再重复高考、开除党籍后不再升迁。
                    </p>
                    <p>
                        同种子（<code>?seed=xxx</code>）能复现同一局：事件抽签走主随机源，概率骰子走独立的“种子 + :chance”流，时序区间的骰子走独立的“种子 + :timing”流，风味轨道走独立的“种子 + :flavor”流。没写概率 / 时序 / 风味的老词条不消耗这三条流，所以同一颗种子在老词条上的结果保持不变。
                    </p>
                </section>

                <section>
                    <h3>以后想加新机制怎么办</h3>
                    <p>
                        表格能表达的是“内容”——文案、条件、效果、分支、权重、屏蔽。这些你填表就能加。
                    </p>
                    <p>
                        但如果要的是<strong>引擎还没支持的新玩法</strong>，那不是填表能解决的：得先在《机制字典》里登记新字段和写法，再由开发者改程序支持，改完才能在新列填值。<strong>顺序不能反</strong>——先填后改，程序读不懂新列，词条就是哑的。概率化 v1 / v2、状态账本与时序都按这个顺序落地：chance / chanceBy / chanceStep / chanceCap / chanceGroup 现在都能填，年份累计与跨事件记忆也能写进条件串；effect 里的 flags / setFlags 和条件串里的 F_ 前缀已支持；delay / cooldown 也已支持。
                    </p>
                    <p className="guide-tip">
                        两条世界法则是硬规矩。一是原版词条只增不改：原作的文本、数值、名字、前置条件一律不动，只能在原节点上挂自创分支开花；新内容走自创词条，编号从 9001（天赋）、50000（事件）往上排。二是属性不碰运气：个人属性决定你能走哪条路（branch 条件、include），但不能改变命运掷骰的概率（chanceBy 条件串禁止写 INT/STR 这类属性键）；AGE、EVT、TLT、F_、TRIES 这些时间和经历维度不受限。
                    </p>
                </section>

                <section>
                    <h3>表格在哪</h3>
                    <p>
                        工作区的《人生模拟器词条总表.xlsx》共 8 张表：填写说明、事件表、天赋表、成就表、权重表、屏蔽表、机制字典、运行原理。
                        前六张是填内容用的，后两张是本页的纸质版。表里已收录全部自创事件、34 条自创天赋、自创成就、权重与屏蔽分组，可直接照着改或照着加行；具体数量见表格底部统计。
                    </p>
                </section>
            </div>
        </div>
    )
}
