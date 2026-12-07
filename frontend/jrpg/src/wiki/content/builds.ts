import {article,p,list,table,formula,notice,link,section as s} from "./helpers.ts";

export const jobProfiles=[
  {id:"warrior",name:"剑士",weapons:"剑／枪／弓",elements:"无固定元素",pp:"通透世界",role:"高伤物理、弱点利用、嘲讽承伤护卫与防御指令改造。",operation:"选择六武器之一转换合格已学攻击，SP0，BP仍按该指令规则支付；不再使用旧阴之力三招。"},
  {id:"dancer",name:"舞娘",weapons:"扇",elements:"火",pp:"完美交响",role:"速度与行动轮、攻击强化、增益维持、PP利用。",operation:"按BP锁定次轮前3／4／5／6个现存行动节点顺序；不恢复KO或Break已删除节点，不再承担旧PP全体化。"},
  {id:"merchant",name:"商人",weapons:"枪",elements:"雷",pp:"干劲",role:"BP操纵、预支回合、高风险收益与资源流转集中。",operation:"获得5点临时BP分配额度，分给当前存活角色含自己，然后正常行动；接收仍受BP5容量限制，未分额度舍弃。分配菜单不是额外行动。"},
  {id:"scholar",name:"学者",weapons:"杖",elements:"火／水／雷",pp:"魔法收敛化",role:"元素输出、特定元素赋予、输出强化及元素构造与弱点利用。",operation:"将白名单内的全体攻击魔法集中为单体，每段伤害×2，保留术式及SP／BP费用。不把随机属性、单体法术或治疗直接收敛。"},
  {id:"thief",name:"盗贼",weapons:"剑／扇",elements:"风／土",pp:"残影",role:"状态窃取、SP获取、回避、借用复制观察与行动反应。",operation:"获得连续两次独立行动。第一项结算后再选择第二项，每项独立检查并支付资源；不是付一次费用把同一技能无条件复制。"},
  {id:"cleric",name:"神官",weapons:"杖",elements:"水／风",pp:"弱点启示",role:"恢复与额外生命、复活献祭、防御强化及全体化集中化。",operation:"使队友武器攻击按目标首个武器弱点结算，持续1／2／3／4轮；不是无条件每Hit额外削盾。"},
  {id:"hunter",name:"猎人",weapons:"弓／斧",elements:"木",pp:"连令",role:"多段与条件狙击、陷阱反击、技能改造，并以确定性会心为主要职务之一。",operation:"执行2／3／4／5次独立指令，各自支付资源，不嵌套PP；不恢复旧兽之力。"},
  {id:"apothecary",name:"药师",weapons:"斧",elements:"木／土",pp:"节约",role:"异常净化抵御、道具利用、异常赋予利用与敌我状态增减。",operation:"使用一件真实持有的合格战斗药品，本次不扣库存且占用行动。不是凭空生成药品，也不恢复旧版战斗调合机制；材料、分解道具与PP回复不在资格内。"},
];

export const builds=[
  article({id:"jobs",title:"八职业总览",category:"builds",topic:"职业",summary:"主职业决定角色身份与唯一PP；副职业扩展职业层，不复制他人的角色层。",sourceSections:["§1.4","§7","§8.2"],related:[...jobProfiles.map(j=>j.id),"subjobs","learning"],sections:[
    s("roles","从武器与角色层看八职业",table(["职业","武器","固定元素","PP"],jobProfiles.map(j=>[j.name,j.weapons,j.elements,j.pp])),{kind:"list",items:jobProfiles.map(j=>[link(j.id,j.name),`：${j.role}`])}),
    s("layers","职业层和角色层",p("每职业12项常规主动（4普通／4进阶／4高级）、1项奥义、4项辅助；角色另有PP与EX1／EX2。主副职分别七个常规主动槽、各算残响负荷，不复制他人的PP或EX。"),notice("完整技能候选尚未全部采用","V15为最新640条主方案／三个备选候选，尚未全量实装；Demo以已确定技能切片与注册执行器为准。新学习与负荷结构已确认，但当前职业学习代码仍是旧结构。")),
  ]}),
  ...jobProfiles.map(j=>article({id:j.id,title:j.name,category:"builds",topic:"八职业",portrait:`/jrpg/assets/portraits/${j.id}.webp`,summary:`${j.weapons}；${j.elements}。${j.role}`,ruleStatus:"mixed",sourceSections:["§1.4",j.id==="merchant"?"§7.1":"§7.2—7.3","§8.2—8.3"],related:["jobs","subjobs","learning","pp"],sections:[
    s("identity","职业身份",p(`可用武器：${j.weapons}。固定元素：${j.elements}。${j.role}这只是构筑方向，不限制你用副职业组合其他路线。`)),
    s("pp","专属PP指令",p(`${j.pp}：${j.operation}`),p("达到自身PP容量后确认合法命令才支付，基础容量100，明确被动例外按条文。取消选择不扣，副职业或乔装不能复制此角色层能力。")),
    s("growth","如何扩展构筑",p("设计为前四普通免费自动装配，常规主动负荷1／2／4，主副职各七槽、各自负荷上限等于当前已学常规主动数4—12。辅助／奥义／EX按学习数量免费赠送，EX与PP主职专属；当前Demo学习结构尚待迁移，不再以旧忆EX节点作为新规则。"),j.id==="merchant"?p("早期商人技能参照（不是十二主动新版完整目录，也不代表全部实装）：幸运枪刺、稍作休息、雷光、传递BP、风险投资、紧急回避、倾力出手、绅商伯比菲尔根的心眼。风险投资不接受BP增幅；倾力出手消耗当前SP的50%向下取整，SP0／1也可使用。奥义攻击后当前队伍存活者含自身各回1BP。周转有方按一次行动中每名实际收到BP的其他队友回复10SP。"):
      notice("候选边界","本职业全套技能参数按总书已确认项与V15候选分别核对；百战不殆已确认额外物攻=floor(max(0,HP上限−当前HP)÷10)，当前代码仍用比例三档，属于待修复。这里不将旧元素、旧概率异常或未确认备选列为正式技能。")),
  ]})),
  article({id:"subjobs",title:"副职业与资格证",category:"builds",topic:"职业",summary:"按角色分别解锁；每人同时一个副职，同一副职可由多位已获资格者装备。",sourceSections:["§1.4","§4.3","§5.1"],related:["jobs","shop","memory","equipment"],sections:[
    s("unlock","资格与装备分开",list("神秘商店出售八类资格证，每张5000古币，每职业每周目7张。","消耗对应1张证，只为所选一名非本职角色解锁该副职。","换下不退证，之后可免费换回已解锁副职；每人同时只能装备1个，不能主副同职。")),
    s("grants","副职提供与不提供的内容",p("提供对应职业技能菜单、辅助学习资格、新武器栏及相应固有武器。不会复制防具、角色属性系数、PP或EX。多名已解锁角色可同时装备同一副职，不恢复职业唯一名额限制。")),
  ]}),
  article({id:"learning",title:"残响学习、辅助技能与EX",category:"builds",topic:"职业",summary:"八人各自拥有JP；十二常规主动、主副独立七槽与残响负荷，免费赠送随当前学习数动态收回。",sourceSections:["§5.5","§7.3"],related:["subjobs","memory","reset-items","pp"],sections:[
    s("cost","残响负荷与赠送门槛",table(["项目","当前已确认规则"],[["普通／进阶／高级常规主动","各4项，负荷1／2／4"],["初始四普通","免费并自动装配，不可忘却"],["主／副职业","各七个常规主动槽，各自负荷上限n＝当前已学常规主动数（4—12）"],["已学6／7／8／9／10／11／12项","辅助1／奥义／辅助2／EX1／辅助3／EX2／辅助4，自动免费获得"],["奥义／EX","不占常规槽或负荷；奥义可副修且使用需3BP；EX主职专属"],["新学习费用","尚未正式核定，不恢复旧30／100／500／1000／3000＋5000表"]]),notice("设计与实装分开","当前Demo仍使用旧七主动学习结构和旧前置；本页按已确认设计解释，不把生成V15候选当作学习代码已迁移。")),
    s("slots","学会与装配",p("旧忆册版 Demo 开放四个辅助装配栏，辅助须先学会，单一角色不能重复装配同一辅助。七主动 Demo 按本职已学5／7个常规主动判断 EX Ⅰ／Ⅱ，旧档已解锁者保留资格。")),
    s("unlearn","撤销按真实前置，不按购买早晚",p("忘却花每撤销一项付费常规主动耗1朵，退实际JP；按真实显式前置连带，不按购买先后。当前已学数量下降即降低负荷上限，免费收回不足门槛的辅助／奥义／EX并卸下失格配置，不另耗花或退JP；初始四普通不可忘却。")),
  ]}),
  article({id:"memory",title:"旧忆册",aliases:["旧忆成长网","旧忆网"],category:"builds",topic:"旧忆路线",summary:"八人共享的基础属性成长。八页各八阶，每阶独立选择侧重。",sourceSections:["§5.3.1"],related:["memory-protection","stats","shop","gems"],facts:{pages:memoryPages.length,ranksPerPage:memoryRanks.length,totalCost:memoryPages.length*memoryRanks.reduce((total,rank)=>total+rank.cost,0)},sections:[
    s("layout","八页路线",table(["篇名","可选侧重"],memoryPages.map(page=>[page.name,page.stats.map(stat=>memoryStats[stat]).join("／")]))),
    s("functions","八阶费用与加成",table(["阶","旧忆","主侧重","副侧重"],memoryRanks.map((rank,index)=>[String(index+1),String(rank.cost),`＋${rank.major}%`,`＋${rank.minor}%`]))),
    s("no-level","属性与恢复",p("各页同时开放、可交叉研习。对同一项属性的历次增幅相加，按各角色的基础数值结算；提高HP／SP容量时，当前值保持原值。")),
  ]}),
  article({id:"memory-protection",title:"旧忆研习与撤回",aliases:["节点保护","撤点"],category:"builds",topic:"旧忆路线",summary:"溯流卷可撤回所选页最后一阶研习，退回该阶实付旧忆。",sourceSections:["§5.3.1","§4.3"],related:["memory","reset-items"],sections:[
    s("refund","使用溯流卷",p("在猎场选定旧忆册页面，使用1张溯流卷并确认，即可撤回本页最后一阶，退该阶实付旧忆。降低容量时，当前HP／SP夹取至新上限。")),
    s("migration","旧档迁移",p("旧网实付旧忆一次性返还。进行中的战斗返回营地后迁移。")),
  ]}),
  article({id:"equipment",title:"固有装备与生效范围",category:"builds",topic:"装备",summary:"固有装备不靠掉落替换，尘玉提供额外效果；武器权限来自主副职业。",sourceSections:["§5.1—5.2","§9.1"],related:["subjobs","gems","stats"],sections:[
    s("fixed","固有装备",p("角色固有装备始终保留，不建立刷取更换装备的掉落线。角色只能使用主／副职提供的武器栏；具体物理技能仍按明示武器要求，不能因为有权限就任意换技能武器。")),
    s("global","如何理解全局与本武器",p("尘玉效果未写“使用当前武器时”则默认全局生效。具有该前缀时，仅使用对应武器结算合格行动才生效。防具和饰品的攻击加成不因切换武器失效。")),
  ]}),
  article({id:"gems",title:"九族尘玉",aliases:["炼玉","火灼玉","水澜玉","木华玉","雷鸣玉","风凌玉","土砂玉","冷玉","暖玉","彩玉"],category:"builds",topic:"尘玉",summary:"三种基础玉衍生九个家族；直接奖励只给Ⅰ阶基础玉，高阶靠合成。",sourceSections:["§4.2","§9.1—9.4"],related:["gem-value","equipment","reset-items","sweeping"],ruleStatus:"mixed",sections:[
    s("families","家族与配方",table(["同阶投入各1颗","同阶产出1颗"],[["火灼＋水澜","雷鸣"],["火灼＋木华","土砂"],["水澜＋木华","风凌"],["火灼＋水澜＋木华","冷"],["风凌＋土砂＋雷鸣","暖"],["冷＋暖","彩"]]),p("直接奖励每颗独立各1/3获得火灼玉Ⅰ、水澜玉Ⅰ或木华玉Ⅰ。稀有度只决定颗数，不决定阶级或家族。")),
    s("tiers","升阶与装备",p("3颗同族同阶合成1颗下一阶，普通范围Ⅰ→Ⅱ→Ⅲ→Ⅳ，不混阶。可配置六武器、盾、头盔、盔甲和双饰品；双饰品共用效果定义，允许分别装备叠加。"),notice("效果矩阵仍需正式设计","完整逐栏位效果、九族逆向细则与八尺琼勾玉去留尚未确定。本页不恢复旧396格矩阵、Ⅴ阶或旧战斗元素。")),
  ]}),
  article({id:"gem-value",title:"尘玉缩略价值与排序",category:"builds",topic:"尘玉",summary:"以基础玉投入当量排序，价值不是售价，也不是战斗强度。",sourceSections:["§9.4","§11.7.5"],related:["gems","sharing"],sections:[
    s("value","基础玉投入当量",formula("V(家族,阶级) = 家族Ⅰ阶当量 × 3^(阶级 − 1)"),table(["家族","Ⅰ","Ⅱ","Ⅲ","Ⅳ"],[["火／水／木","1","3","9","27"],["风／土／雷","2","6","18","54"],["冷","3","9","27","81"],["暖","6","18","54","162"],["彩","9","27","81","243"]])),
    s("ties","同价值：高阶优先于高级",p("先价值降序，同价值先比较Ⅰ—Ⅳ阶级，再比较家族层级；剩余同阶同值按火＞水＞木、风＞土＞雷。重复尘玉按真实装备数量重复展示，不用个人实例ID打破平局。"),p("例如价值9：火Ⅲ＞水Ⅲ＞木Ⅲ＞冷Ⅱ＞彩Ⅰ。历史上传条目保持原排序版本，不按新规则重算。")),
  ]}),
];
import { memoryPages, memoryRanks, memoryStats } from "../../game/camp/memoryBook.ts";
