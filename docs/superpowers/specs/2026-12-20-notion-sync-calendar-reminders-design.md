# Schedule × Notion：同步、日历、手机提醒、反馈 — 设计文档

日期：2026-12-20（2026-12-21 更新：同步范围、合拍；2026-12-22 更新：谁做可多选、同一天合拍、Assets 列、环节顺序、Apple 样子、人名从 Notion 来、全部做完才一次上线） · 状态：地基和新样子已在本地做好并试过（2026-12-22）；Notion 同步在写计划。全部还没上线

---

## 1. 为什么做

一个 Social Media Specialist（Yiwen）管两个品牌（Dream Crafter、2990's），每个月十几条内容，还要协调外包设计、外包剪辑和拍摄团队。

现在有两个工具，各管一半：

- **Schedule**（本仓库的网页）：月底排每周发几条，按模板倒推设计 / 拍摄 / 剪辑在哪一周做，并算 Yiwen 每周的工作量。
- **Notion Content Calendar**：每条内容一个 page，做详细的内容规划（brief、hook、参考图等）。

问题：同一条内容要在两边各录一遍，而且两边已经对不上了。2026 年 11 月那批 16 条里，大约 6 条两边的 posting 日期不一样，有几条只在 Notion 有。另外，Yiwen 会忘记"今天该做什么"。

最终要的是三件事：

1. 每条内容准时发出去，不临时赶；
2. Yiwen 的工作量不爆（看得到哪周塞满、哪些该外包）；
3. 同一件事只录一次，把时间花在内容本身。

**原则：每个信息只有一个"家"。** Schedule 管"什么时候做、谁做、做完没有"，Notion 管"做什么、怎么做"。

## 2. 目标、不做的、做了也算失败的

**目标**
- 在 Schedule 排好的内容自动出现在 Notion 日历上，点开就能写详细规划。
- 在 Notion 选"谁做"（设计 / 拍摄 / 剪辑），Schedule 自动知道是自己做还是外包，工作量跟着变。
- Schedule 里多一个日历视图，可以按天看设计、拍摄、剪辑、posting。
- Yiwen 每天早上在手机上收到一条提醒：今天要做的事，加上快来不及的事。
- Schedule 里加一个反馈入口，跟 funnel dashboard 的 Feedback 一样。

**这次不做**
- 发帖后回填链接、成效，以及月底复盘。
- 每个人收到不同内容的提醒（现在团队只有一位 specialist）。
- Telegram、WhatsApp、Claude Duet 提醒。
- 改 Notion page 模板里面的内容。
- 同步其他 Project（例如 "It Starts as a Tree" 所属的第三个项目）。
- 把只在 Notion、不在 Schedule 的 page 自动拉进 Schedule。第一次上线时会例外问一次，见 5.3。
- 跟 Notion 做到像素级一模一样。

**做了也算失败的**
- 同步删除或覆盖了 Notion page 里的详细规划内容。
- Notion 里出现重复的 page。
- 提醒太吵，Yiwen 把它关了。
- Notion 的钥匙出现在公开的网页里。
- 现有流程（Template → Generate a month → By week / Matrix / Capacity）变慢或坏掉。

## 3. 限制条件

- Schedule 是一个放在 GitHub Pages 上的静态网页，地址是 `https://inhousemarketinghub.github.io/social-media-production-schedule/`。数据放在 Supabase（项目 `annzpzubmtrzmejgbqjk`），自己没有服务器。凡是要"定时跑"或"拿着钥匙去连 Notion"的事，都只能放在 Supabase 的云端函数和定时器里。
- 使用者有两位：一位 admin，一位 editor。登录方式是 Google 或邮件链接。
- Notion 数据库：Content Calendar（data source `collection://2737ce8e-74e1-80f1-a798-000b0016d52f`）。品牌和 Project page 的对应关系：
  - 2990's → `29c7ce8e74e1807198d0fb297f821fcd`
  - Dream Crafter → `16a7ce8e74e18000b10ecfddbe7e1655`
- Notion 接口每秒最多处理大约 3 次请求，每月几十条内容不会碰到这个上限。
- Notion 接口的"用户名单"只有工作区成员，**没有访客**。Yiwen（Notion 显示名 `yiwen`）、设计和拍摄的人都是访客。但是某一页的人员栏位里写着谁，接口会给出编号和名字，访客也有。
- iPhone 的网页推送有几个条件：iOS 16.4 以上，用 Safari 加到主屏幕，并且要从主屏幕打开。偶尔会延迟。

## 4. 做法（考虑过的方案）

**同步怎么跑**
- ✅ **Supabase 云端函数加定时器**：每 5 分钟跟 Notion 对一次；在 Schedule 点"同步到 Notion"会马上跑一次。电脑关着也照跑，钥匙只存在云端。
- ✗ 网页直接连 Notion：钥匙会公开在网页上，而且 Notion 不允许网页直接调用它的接口。
- ✗ 每次叫 Claude 手动推：又回到录两遍，也不自动。

**提醒怎么发**（你选的是 B）
- A. Telegram 机器人，同时把网页做成可以装到主屏幕：最稳、最快能做，但要用 Telegram。
- ✅ **B. 网页 app 推送**：Schedule 装到主屏幕后会弹通知，点开直接到"今天"。不用装别的 app。代价是 iPhone 上有上面说的条件，偶尔延迟。
- C. WhatsApp：要申请 Meta 的商业接口，消息模板要审核，按条收费。
- Claude Duet：只会发消息给它自己的订阅者，发送时间不固定，也读不到 Schedule 的数据库，所以不当主力。

**生产任务排到哪一天**（你选的是 C）
- A. 继续只按周；B. 全部按天；✅ **C. 混合**：默认按周，想定日子的就填。

**反馈存在哪**
- ✅ **Schedule 自己的数据库**：样子和用法都照搬 funnel dashboard。
- ✗ 直接存进 funnel dashboard 的反馈列表：两边是不同的数据库、不同的账号体系，要接很多东西，容易坏。

## 5. 已经定下的设计

### 5.1 Schedule 的数据改动

- **环节顺序**：Pre-production → Shooting → Assets（自动，见 5.8）→ Editing → Designing → Posting。
- **"哪天做"（Day，选填）**：拍摄、剪辑、设计可以选填一个具体日子。没填就只属于那一周；填了就搬到那天所在的周。拖到别的周时，保留同一个星期几。Posting 的 Day 就是 posting 日期。
- **谁做（Done by）可以多选**：名单里选。有 Specialist（Yiwen）就是自己做，卡片是实心，天数算进工作量；没有就是外包，卡片是空心虚线，不算天数。还没定给谁，显示 `Not assigned`（原来写 `Outsource (TBD)`，看不懂，改掉）。每张卡只看自己这个环节。Posting 永远是自己做。
- **拍摄的状态只有 To do 和 Shot**。素材交了没有（Assets）是另外一个勾，不影响拍摄算不算完成。勾了素材，等于也拍了；把 Shot 退回 To do，素材的勾也一起退回。
- **Settings 新增**：
  - Specialist：从 Notion 的人里选一个，默认 Yiwen；
  - Assets due：素材提早多久交，默认 1 week before；
  - 每个品牌对应的 Notion Project，已经预先填好 DC 和 2990's。
- **人名从 Notion 来（你定的）**：
  - Done by 的名单 = 在 Content Calendar 任何一页的人员栏位出现过的人，加上 Notion 工作区成员。常用的排前面。Settings 里没有 Team 名单。
  - Done by 可以留空，留空就是 `Not assigned`。
  - 名单最下面有 **Others**，给没有 Notion 账号的人用（你定的）。选了以后可以填名字，也可以不填；填了显示名字，没填显示 `Others`。算外包，不算天数。用过的名字下次直接出现在名单里。
  - 要加新的人：在 Notion 任何一条内容的人员栏位选过这个人一次，下一次同步就会出现在名单里。
  - 存的是 Notion 的人员编号，不是名字，所以在 Notion 改名不会断。只存编号和名字，不存 email。登入时会用 email 认出你是 Notion 的哪一位，比完就丢（见 `2026-12-23-profile-design.md`）。
  - 名字照 Notion 写；整个名字都是小写的，第一个字母显示成大写（`yiwen` → `Yiwen`）。

### 5.2 Notion 字段

| 字段 | 新/旧 | 类型 | 方向 | 说明 |
|---|---|---|---|---|
| Topic | 旧 | 标题 | 两边都能改，以最后改的为准 | 新建时，没取名的用 "Jan - Reels 3" 这类临时名，在 Notion 改名会同步回 Schedule |
| Posting Date | 旧 | 日期 | 两边都能改，以最后改的为准 | 还没定具体日子时，写成那一周（周一到周日）的区间。在 Notion 点开日期选一天，就变成具体日期并带回 Schedule；整条拖走是换周 |
| Project | 旧 | 关联 | 两边都能改 | 品牌。换成不认识的 Project 或清空，会改回来 |
| Status | 旧 | 状态 | 见 5.3 | |
| Format | 旧 | 下拉 | 两边都能改 | 2026-12-24 起。Schedule 里原本叫 Content Type 的，改名叫 Format，选项用 Notion 的：Meta Reels、Static Post - Carousel、Static Post - Single Image。Content Planning、Content Drafting、Other 不是格式，编辑框和 Template 里归到 Kind 的 Task |
| Content Type | 旧 | 下拉 | 完全不碰 | 2026-12-24 起。留给 Notion 分主题用，以前会写 Reels / Post，不再写了 |
| Shoot Date | **新** | 日期 | 两边都能改 | 有具体日子写那天，没有就写那一周的区间 |
| Edit Date | **新** | 日期 | 两边都能改 | 同上 |
| Design Date | **新** | 日期 | 两边都能改 | 同上。Reels 没有这个环节，见 5.3 |
| Shoot by | **新** | 人员，可多选 | 两边都能改 | 名单见 5.1。有 Yiwen 就是自己做，没有就是外包；留空等于 Not assigned |
| Edit by | **新** | 人员，可多选 | 两边都能改 | 同上 |
| Design by | **新** | 人员，可多选 | 两边都能改 | 同上 |
| Others | **新** | 文字 | Schedule → Notion | 没有 Notion 账号的人，写成 `Edit: Ali`、`Design: Others`。人员栏位只收 Notion 账号，所以另外写 |
| Batch | **新** | 下拉，例如 2026-12 | 两边都能改 | 这条内容属于哪一批 |
| Schedule ID | **新** | 文字 | 自动 | 两边配对用，防重复。不要改 |

"两边都能改"都是以最后改的为准。

**现有的 18 个栏位不改名。** 原本要把 Production Date 改名成 Shoot Date，2026-12-22 收回：39 条 Post 里有 25 条填了它，那些看起来是设计日，改名会变成错的拍摄日。

**Production Date 和 Production Team 退役（你定的）**，新的三个日期和三个 "by" 取代它们，同步不读也不写：
1. 上线那天在视图和 page 上藏起来，"All Content" 的卡片改成显示新栏位。
2. 用了两周没问题，你点头才删。删之前把旧的值存一份到你的电脑：144 页里 75 页有日期、92 页有人，其中 46 页是 9 月以前、不在 Schedule 里的。
3. 删之前先检查模板里的按钮（Assign to Production、Posted、Done Design）有没有用到这两个栏位。接口读不到按钮的设定，要你打开看一眼。

**新建 page 时的默认值**
- 套用现成模板："Mth - Reels - Topic" 或 "Mth - Post - Topic"。
- 三个 "by" 字段：Schedule 里有 Specialist 的，就填 Yiwen 的 Notion 账号；选了别人的，也填上；还没定是谁的，留空；Others 写进 Others 栏位。这条内容没有的环节，留空。

**Schedule 永远不写的字段**：Content Pillar、Hook Pattern、Objective / Content、Remark...、referen、Task List、Event & Campaign Management、Project Management、Production Team、Production Date、Campaign、Content Type、Done Design。

### 5.3 同步规则

- **哪些内容会同步（你定的）**：Schedule 是总名单。Schedule 里**每一条有 posting 环节的内容**都对应一个 Notion page，不管哪个批次、发了没有。已经发了的，Status 写 Posted。
  - 截至 2026-12-21，一共 43 条：9 月 10 条、10 月 14 条、11 月 16 条、12 月 3 条，其中 33 条已经发了。Notion 里已经有的会配对，其余新建，所以 Notion 日历上会多出 9、10 月的旧内容。
  - 没有 posting 环节的不进 Notion，例如 Content Planning、Content Drafting，以及单独一张的拍摄卡。同步只记住它们的内容，所以删了以后一样在 `Recently deleted` 里，可以 `Restore`。
- **Notion 里新建的 page（2026-12-24 改）**：填好 Project、Format、Posting Date 以后，自动进 Schedule。只看这个功能开始之后新建的，旧的不动。复制出来的 page 会拿到自己的 Schedule ID。
- **什么时候建 page**：内容一出现在 Schedule 就建，包括用 Generate a month 生成的。
- **不靠猜名字配对（你定的）**：名字常常取得很像（例如 Sofa Process Ep 1–4），按名字猜会配错。所以上线以后，Schedule 新建内容时**一律新建 Notion page**，不去找"像它的" page。两边只靠 Schedule ID 认对方。
  - 只有第一次上线时会按名字和日期找候选，而且每一对都要你逐条确认（见下面第 1 步）。
- **Status（2026-12-24 改）**：两边都用 Notion 的五个名字，Schedule 里也看得到。
  - Planning 是开头。Done Planning 是在 Schedule 按 **Plan**，或在 Notion 改 Status，两边都能改。
  - Producing、Done Production、Posted 跟着 Schedule 的打勾自动变：任何一个生产环节开始打勾 → Producing；全部生产环节做完 → Done Production；posting 打勾 → Posted。忘了按 Plan 也没关系，后面的勾一打就算计划好了。
  - 只有一个生产环节的 content（例如只有 Design 的 Post）：打勾就直接是 Done Production 了，中间不会经过 Producing。所以这一步多一格 Doing，按了 → Producing；不按也可以，直接打勾照样到 Done Production。有两个以上生产环节的，没有这一格。
  - **Content Drafting 打勾（2026-12-24 定）**：Content Drafting 就是整个 batch 的详细 planning。一打勾，同 project、同 batch 还在 Planning 的 content 全部变 Done Planning；已经开工的不动。取消打勾，只退回因为这个勾而变的。算哪个 batch 只看卡片上写的 Batch（2026-12-25 改）；月底最后两个星期新建的 Planning 或 Drafting，Batch 自动先填下个月。同一个 batch 已经有一张 Drafting 打了勾，再勾第二张不会改变什么。Generate 不会再做已经有的 Planning 和 Drafting。这两种卡片可以改名，卡片上用浅色小字写 batch。还没 plan 好的标回 Planning。
  - **Not planned 标记**：batch 的 Drafting 已经打勾、自己却还在 Planning 的 content，在它第一个还没做的步骤的卡片上，圆圈下面有一个小黄点，也列在 Dashboard 的 Needs attention。Drafting 打勾之后才加的 content 也一样，因为没有人 plan 过它。红色留给迟了的事。 鼠标停在黄点上，左边弹出「Not planned yet」，一会儿自己消失；小预览里不加字。
  - 在 Notion 把 Status 改成 Posted，Schedule 的 posting 也会自动打勾；从 Posted 改回别的，勾也拿掉。
  - 勾说得出来的，以勾为准：已经拍好的内容在 Notion 改回 Planning，会自己变回真正的那一格。
- **合拍的内容**：每一条内容的 Notion page 都写上这场拍摄的 Shoot Date 和 Shoot by。
- **删除是联动的（你定的），而且都能拿回来**：
  - **在 Notion 删掉 page** → Schedule 那条内容的全部环节也删掉。打开着的 Schedule 会提示是哪一条，旁边有 `View`，按了打开 Settings 的 `Recently deleted`，停在那一条。清单保留 30 天，两边删的都在里面。每一条都可以先按开看内容（全名、品牌、类型、批次、每个环节的日期、谁做、天数、有没有打勾、备注、`Open in Notion`），再决定要不要按 `Restore`（你定的）。按 Restore，两边一起回来；在 Notion 的垃圾桶按 Restore，Schedule 也会回来。
  - 只有确认那一页真的在 Notion 垃圾桶里，才当成删除。读不到、没权限、被搬到别的数据库，都不算，只在 Settings 写明。
  - **拿回来是整条一起**：已经删掉的内容，只要有一个环节又出现（Restore 到一半断掉、按了 Undo、睡着的分页存了一张卡），其他环节也从保存的那份补回来。全部都在了，才把保存的那份清掉。
  - 一次有超过 5 条在 Notion 被删，先不删，顶部出现一条提示；点 `Review` 打开清单，每一条都可以按开看内容，再选"这里也删""放回 Notion"；直接关掉就是晚点再说。
  - **在 Schedule 删掉整条内容** → Notion 那一页丢进垃圾桶，30 天内可以拿回来；删除的提问里会写明。按 Undo，那一页也回来（你定的）。
  - 只删一个环节，page 留着，只清空那个环节的日期和人。
- **在 Notion 复制 page**：副本会带着同一个 Schedule ID，同步只认原来那一页，不碰副本。
- **Shoot / Edit / Design Date（你定的：两边都能改）**：
  - 在 Notion 填一天 → Schedule 的 Day 变成那天，跟着换周。整周的区间 → 那一周，没有 Day。其他几天的区间 → 用第一天。清空 → 拿掉 Day，留在原来那一周。Posting Date 也是同一套。
  - 改了一条的 Shoot Date，只搬那一条；原来那天和新的那天，合拍的总天数照 5.7 重新填。
  - 内容本来没有这个环节，在 Notion 填了日期或人 → Schedule 加上这个环节。清空不会删掉环节。
  - **Reels 没有 Design（你定的）**：在 Notion 给 Reels 填了 Design Date 或 Design by，Schedule 不加环节，也不动 Notion 上的字。
- **谁能改**：能编辑 Content Calendar 的人（包括外包的访客）在 Notion 的修改，都会进 Schedule。
- **宁可停，不乱写**：读不全资料、栏位被删掉、钥匙失效时，这一次什么都不改，在 Settings 写明原因。
- **Posting 日期被改到生产来不及的位置**：例如剪辑排在 posting 之后，Schedule 里那张卡会标红，第二天的提醒也会提到。
- **第一次上线**（每一步都先列出来给你确认，确认了才动）：
  1. **配对**：把 Schedule 的全部内容（发了和没发的）跟 Notion 现有的 page 配对。先看品牌和 posting 日期，名字只做参考。每一对都并排列出两边的名字和日期，由你逐条确认；拿不准的默认不配，留给你手动选。
  2. **合并拆开的内容**：Schedule 里名字相同、却被拆成两条的内容会问你要不要合并成一条，合并后只对应一个 Notion page。例如 "September - Reels - Ep 1: Sofa Process (RnD)"，拍摄在一条，剪辑和 posting 在另一条。
  3. **单独的合拍卡换成同一天拍**：单独一张、只有拍摄环节的卡，例如 "Shooting - Sofa Process EP 1-4"，会问你它服务哪几条内容。选好后，这些内容各自的拍摄任务填上同一天（见 5.7），那张单独的卡删掉。
  4. **新建和补漏**：
     - 配不上的 Schedule 内容，在 Notion 新建 page。已经发了的，Status 写 Posted。
     - Notion 里配不上、属于 DC 或 2990's、而且还没发的 page（例如 "Nov - Reels - The Foresta Interview"），列出来让你逐条选"加进 Schedule"或"不管"。加进来的会变成一条只有 posting 环节的内容，等你补生产环节。
  5. **覆盖前先比对**：覆盖 Notion 现有的值之前（例如对不上的 posting 日期和名字），先列出两边不同的地方。
  6. **次序**：先上新网页，大家把旧分页关掉重开，才开同步。旧网页一次存整行，会把 Notion 刚改的写回旧的。
  7. **写入前先存副本**：配对的结果一次写进 Schedule，整份成功或整份不动；第一次同步之前可以完全退回去。

### 5.4 Schedule 的日历视图

2026-12-23 你点过设计图、同意的样子。

- 视图的名字改成 **To-do · Board · Calendar · Workload**（以前叫 By week、Matrix、Capacity；本文件其他地方还用旧名字的，指的是同一个）。Template 没有 Calendar，因为模板没有日期。
- 每次打开都是 **Board**，做完的先藏起来（你在 2026-12-22 要求）。工具栏下面有 Done hidden ×，按一下就全部显示；To-do 的 "5/5 done" 照样把藏起来的算进去。
- **电脑上：一行一周**，周一开头，右上角是日期，今天是红圈，周末底色淡一点。
  - 有日子的卡站在那一天；素材的框站在要交的那一天；同一天的拍摄合成一个框。
  - 还没定哪天的，在那一周上面排成一行 `No day yet`。每一行的数量排得一样多：10 张是 5 + 5，不是 6 + 4。
  - 卡片颜色跟 Board 一样。看环节就看左边的图标，鼠标移上去图标变成打勾框。
  - 拖到某一天就定下那天，拖到 `No day yet` 就只剩那一周。Posting 卡改的是整条内容的 posting 日期；Pre-production 没有日子，只换周；放到同一周的某一天会弹回去，并说明原因。点 "+" 在那天新建；那天已经有拍摄的话，天数留空，要填整天一共几天。
  - 现有的筛选、右键菜单、悬停预览、Undo 都一样能用。
- **显示几周**：default 是整个月；可以选 1 到 8 周，从这一周开始数。
- **盖住后面的周**（default 关着）：打开后，这一周以后的每一周都盖着银粉，写着那一周有几件事。
  - 点一下，银粉从手指的位置散开；右键（手机按住）可以再盖上，也可以全部盖上或全部打开。把卡片拖到盖住的那一周，它会自己打开。
  - 银粉没有边：左右和底部到日历的框，往上慢慢化开；几周一起盖就连成一片；日期永远看得见。
  - 系统开了"减少动态效果"就不动、不散；浏览器画不出来时用静止的灰雾代替。
- **手机上**：先看要紧的，顺序是 **Late、Today、Tomorrow、This week**。按 `Show more` 出现整个月的小日历，点一天就看那天。推送点开就到这里。按住卡片再放开只会打开菜单；放在 `This week` 里，已经有日子的卡保留它的日子。

### 5.5 手机提醒（网页 app 推送）

- **可安装**：Schedule 可以"添加到主屏幕"，叫 Schedule，有图标，打开时全屏。
- **开启**：头像菜单里的 `Phone reminders`。在电脑上打开会看到 iPhone 和 Android 各自的步骤和二维码；在手机上打开就是一个按钮。谁开启就谁收到，内容是团队共用的一份。
- **登录**：iPhone 主屏幕的 app 用**验证码**登录。码不是寄 email，而是显示在电脑上：已经登录的人按 `Show my code`，手机上打 email 和这个码，只能用一次。原因是 Supabase 自带的寄信只寄给它自己团队的成员。电脑上原来的两种登录方式保留。
- **时间**：default 是早上 8:00（马来西亚时间）。每个人在 Settings 的 `My view` 选自己的时间，6:00 到 12:00，每半小时一格；说的是今天的事，所以只能选早上。没送到的手机在半小时内每 10 分钟补一次；收到过的不会收第二次。没有要说的就不发。周末只说今天要做的和快来不及的。
- **写什么**：标题是数量（`今天 3 件 · 注意 1 件`）。正文最多四行，**一行只说一种事**：一个小图、两个字、内容的名字。名字太长先缩短，一行绝不换行。
  - ⚠️ 注意：两天内要发，前面的环节还没好；两天内要拍，内容的 Status 还是 Planning（以 Schedule 自己的 Status 为准）。
  - 📞 催交：外包的环节明天要交。
  - 📤 发布、🎬 拍摄、✂️ 剪辑、🎨 设计、📝 前期、📦 素材：今天的。
  - 🔴 迟了：刚过期的第二天早上说一次，之后只在周一和周四再提。
  - 🗓️ 这周：只排到周的，周一说一次，周四还没做完再说一次。
- **星期一多说一段（2026-12-24 定）**：最前面先列还没计划的内容名字（最多三行，要发的日期近的先），再一行说已计划、制作中、等发布各几条，没有的不写；下面照旧最多四行。标题照旧是当天的数量，当天没有事时才写 `还有 5 条没计划`，点进去打开搜索，列出 Status 是 Planning 的内容。
- **新反馈**：有人提交反馈时，admin 的手机也会收到一条。坏掉也不影响反馈存进去。
- **换人和离开**：同一台手机换人登录，提醒跟着新的人；在手机上登出，那台的提醒关掉（先关手机，再改名单，没有网络也有效）；从名单拿掉的人不再收到。
- **在电脑上按 Remove**：那台手机下次打开 Schedule 时自己也关掉，不会又开回来。要再收，就在手机上重新打开。
- **点开时正在写东西**：不会重新载入，写到一半的留着。所以通知一律由 `sw.js` 显示，不用 iPhone 18.4 以上自己显示的那种格式（`web_push: 8030`）：那种点了会重新载入。

### 5.6 Feedback

- 照搬 funnel dashboard 的 Feedback：
  - 顶栏有 "Feedback" 按钮。Admin 看到的按钮上有数字，表示还没处理的反馈有几条。
  - 填写时先选 Bug 或 Idea，再写内容（最多 5000 字），最多附 5 个文件，每个不超过 50 MB。
  - 会自动记下提交时在哪个视图（Template / Schedule、哪个子视图、哪个月）。
  - 下面是反馈列表：admin 看到全部，包括谁提交的，可以改状态（New / In progress / Done / Won't do）；其他人只看到自己提交的和它们的状态。
- 存在 Schedule 自己的 Supabase：一张反馈表，加一个私密的文件夹。

### 5.7 合拍：同一天拍的就是一起拍

**规则只有一条：同一天拍的内容，就是同一场。** 不另外存"合拍组"，Day 一样就在一起。

- 同一天、同一种（自己拍 / 完全外包）的两条以上，在 Shooting 那一格合成一个小框。标题是日子和总天数，下面一条内容一行。只有一条就还是普通卡片。
- **Board 和 To-do 的卡片只有一种画法**：圆圈（点了就完成）在名字前面，日子在名字下面。两条以上共用一天，日子才放到上面当标题。Calendar 照旧：平时是环节图标，鼠标移过去才变成圆圈。
- 同一天有自己拍的，也有完全外包的，分成两个框。同一天有两个品牌，还是一个框，每一行前面多一个品牌标志。
- **Days 是那一天一共几天**，整天只算一次。框里加人或减人，天数就清空，等人重新填，框上出现 `Days?`。例外：剩下的都已经拍完，天数是事实，保留。
- 每一行有自己的勾；标题的勾是"全部拍完"。
- 拖标题，整天一起搬；拖一行，只搬那一条。
- 编辑框里的 **Shot with** 跟 Day 是同一件事：改 Day，Shot with 自动变成那一天的其他内容；在 Shot with 加一条，那一条就改成这一天，谁做也跟着；拿掉一条，那一条的 Day 清空，留在原来那一周。
- 筛选藏起某几行时，框上写 `+N`。标题的勾和拖动仍然是整天一起。
- 每一集的 Notion page 都写上这场的 Shoot Date 和 Shoot by。

### 5.8 Assets 列：交素材的提醒

- 自动出现，不用排，不能拖。排在"拍摄之后最先开始、要用素材的环节"（剪辑或设计）的前一周；提早多久在 Settings 改（Same week / 1 week before / 2 weeks before）。不会早过拍摄那一周。
- 截止日是那一周的最后一个工作天，照 Work days / week 算，周末不算。
- 只有一条要交：画成一张普通卡片，颜色浅一点，名字下面写 `Due Fri 25`。两条以上：一周一个框，日子在上面。只列还没交的。打勾就收起来；在悬停预览里取消勾，就会回来。
- 过了截止日还没交：写 `Late · Was due Fri 25`，单张卡片是名字下面一个红色标签，两条以上是整个框变红。到了要用素材的那一周，那张剪辑或设计卡上也写红色的 `No assets yet`。
- 没有剪辑和设计的内容、以及那个环节已经做完的，不提醒。
- 只在排程里有，Template 没有。

### 5.9 样子：照 Apple 的设计规范

整个 app 用同一套，来源是 Apple Human Interface Guidelines 和 WWDC25 的 Liquid Glass。

1. **字体**：系统字体（Apple 设备上就是 SF）。大标题 28，标题 20，正文 14，说明 12，最小 11。
2. **颜色**：保留现在的品牌色。陶土红只留给主要按钮和可以点的字；红色只留给迟到和删除；类型的颜色（Reels 蓝、Post 粉、General 透明；每个人可以自己换，见第 16 点）只用在卡片。
3. **玻璃**：真的会模糊背景的，只有浮在内容上面的东西：顶部工具条、悬停预览、下拉菜单、弹窗底部的按钮条、拖起来的卡片。卡片是画出来的玻璃，不模糊背景。玻璃不叠玻璃。
4. **控件**：
   - 二选一到五选一：分段控件，白色滑块滑过去；
   - 开关：iOS 开关；数字：加减按钮；勾：圆形；
   - 表单：一组一组的圆角列表，左边是名称，右边是内容，中间细线。
5. **弹窗**：电脑上从中间弹出来，手机上从底部滑上来。标题和关闭在上面，按钮固定在底部，内容自己滚。提问用小的提示框，危险的动作用红字。
6. **圆角同心**：里面的圆角 = 外面的圆角减掉中间的距离。按钮和标签是胶囊形。
7. **动画**：
   - 弹簧，三种力度：平顺、利落、有弹性。0.6 秒内结束，随时可以打断。
   - 只回应人的动作，自己不会动。唯一的例外是日程背后的渐变（你在 2026-12-22 要求）：它像海浪一样往下涌，浪和浪之间的深浅看得出来，从表头到最后一行都有颜色，只用蓝、红、白（深色模式是蓝、红和底色），蓝和红直接融过去，中间没有白边；最深的时候小字仍然清楚（对比度不低于 4.5）；系统开了"减少动态效果"或"增强对比度"就静止。
   - 东西从它来的地方出现，回到它来的地方。
8. **照顾每个人**：文字对比至少 4.5:1；手机上能点的地方至少 44px；键盘可以走完；跟随系统的"减少动态效果""降低透明度""增强对比度"。
9. **大小写**：
   - 默认只有第一个字母大写，"·"后面算新的一段；
   - 单位和句子中间全小写（`1d`、`5 day(s)`）；
   - 全大写只留给缩写（`W3`、`EP`）；
   - 人名、品牌、月份、星期和内容名字照原来的写法。
10. **手机**：
   - 顶部工具条两行：月份一行，四种视图一行。Filter、View、Undo、Redo 在底部的玻璃条，Add task 是右下角的圆按钮。
   - 按住卡片约 0.35 秒，卡片浮起来，就可以拖到别的周；靠近上下边缘时页面自己滚。滑动还是滚页面，点一下还是打开。
   - 按住不移动就放手，打开和电脑右键一样的菜单。
11. **编辑框**：
   - Week 和 Day 分两行。Week 一定有，Day 可以不填。
   - Reels 没有 Design，编辑框不给加；从 Design 那一格按 + 新增的是 Post。还没存的 Design，换成 Reels 时拿掉；已经存了的留着，等人自己删。
   - 编辑框开着时，cmd+z 和 shift+cmd+z 一步一步退回或重做这次的修改，还没存也可以；连续打字算一步。
   - 新的 Reels 从 Shoot 开始，新的 Post 从 Design 开始，Content Planning 和 Content Drafting 从 Pre-prod 开始。
   - 有几个环节的内容，Delete 会问删这一个还是全部；只删一个时编辑框留着。
   - Duplicate 先打开副本，按 Save 才存。副本没有日期，也没打勾。上面写 `Copy, not saved yet`，名字已经选好，可以直接打新的。
   - 在卡片或预览的一行上按右键也有 Duplicate：几个环节的内容可以选复制全部，或只复制这一个。
   - 同一个菜单底部有红色的 `Delete…`，用编辑框同一个提问：几个环节时问删这一个还是全部。删了可以 Undo。
12. **悬停预览写日期，不写第几周**（左边已经看得到是第几周）：
   - 做完的写完成的日期和时间；没做完的写 Day；没有 Day 的写那一周的日期（`4 to 10 Jan`）。
   - Posting 写发布日期，Assets 写哪天前要交，或哪天交了。
   - Monthly template 没有日期，照旧写 `W1` 到 `W4`。
13. **页面顶部**（设计图，等你确认）：照"用的频率"和"管什么"分区，不再一整块放在日程上面。
   - 标题那一行：右边是 `Schedule | Template` 和一个头像按钮。头像里放 Settings、Phone reminders、Feedback、Dark mode、Sign out；右下角小点是同步状态，绿色是正常。只能看或连不上时，头像旁边写字。（2026-12-26 起，菜单的顺序跟 Lead Gen OS 同一套：Profile、People、Settings、Dark mode、Feedback、Sign out；只有 Schedule 才有的 Search contents 排在 Profile 后面，Phone reminders 排在 Settings 后面。谁看得到哪一行没有变。）
   - 工具条（往下滚也一直在）：左边换月份，中间换视图（四种），右边 Undo、Redo、Filter、View、Add task。1040px 以下右边只留图标。
   - `Filter` 按了才打开，选了马上生效，不会自己关。选中的条件变成工具条下面的小标签，按 × 拿掉一个，按 `Clear` 全部拿掉。
   - `View` 收着 Weeks to show 和 Card fields；Workload 时是 Rows by stage 或 by week；Calendar 时多一个 Cover later weeks。
   - Template 的 `Generate a month` 在工具条下面那一行的右边。
   - Template（2026-12-23 批准并做好）只有一种看法，取代以前的 To-do、Board、Workload：
     - 每条内容一行，横向是「上个月 W4、本月 W1 到 W4、下个月 W1 和 W2」。周次一样的 brand 合成一行，最下面一行是正常一个月每周要用的天数。
     - 环节只能在自己那一行里拖。点一下打开那一行的编辑框；右键有 Edit、Duplicate line、Remove、Delete line…。Cmd+Z 可以还原。
     - Posting 可以选固定星期几，默认 Any day。选了，Generate 出来的内容就自动有 Posting date。
     - Generate a month 先说清楚会做出几条内容、第一个工作在哪一周、最后到哪一周；那个月已经有内容会提醒；默认跳到下一个还没有内容的月份。
     - 一条内容跨月也还是一条（以前会被拆开，2 月会变成 26 条而不是 20 条）。
     - 没有模板时可以从一个月建立：没有编号的 Reels 和 Post 会自动编号。
     - 规则在 `js/template-rules.js`，页面在 `js/template.js`。
14. **Settings 的 Notion projects**：写品牌和 Notion 上的 project 名字，`Open in Notion` 直接打开那一页；要换别的 project 才按铅笔，贴上新的 link。
   - 旁边有 ✓ 和 ×。✓（或 Enter）马上存好这一条，不用再按底部的 Save，可以 Undo；×（或 Esc）不改，Settings 留着。没改过的话，按别的地方也会关上。
   - 贴错了写红字 `This is not a link to a Notion page.`，留在那一格。清空再按 ✓ 就是不连，那一行写 `Not linked` 和 `Add link`。
   - 开着没按 ✓ 就按底部的 Save，也一起存。
15. **Matrix 的标题行居中**（Week、Pre-production……），Week 那一列的内容也居中。`Last month · Nov 2026` 那种月份行靠左，因为窗口窄的时候表格要左右滑，放中间会看不到。
16. **My view：每个人自己的样子**。Settings 分成 `My view`（只有自己看到）和 `Everyone`（大家共用的）。（2026-12-26 起，这两组叫 `You` 和 `Team`，跟 Lead Gen OS 同一套。`You`：Profile、Appearance（一页三段：Theme、Background、Cards）、Buddy，再加只有 Schedule 才有的 Open Notion pages in。`Team`：Projects、Planning、Notion；Projects 和 Planning 只有 admin 看得到，Notion 是能改的人看得到，组下面有一行字说明。写法在 `js/settings.js` 开头。）My view 一改马上看到，自动存进账号，换一台电脑也一样；没有网络时先留在这台，之后自动补存。
   - **颜色**：卡片可以照类型或照环节上色。每一个颜色可以从 16 个里选、在色盘上点、打颜色代码，或（Chrome）从屏幕上吸。字的颜色会自己变，深的颜色配白字。default 是 Reels 蓝、Post 粉、General 透明玻璃（跟 Assets 的框一样）。
   - **环节图标**：28 个可以选，也可以上传自己的图片；网页只留重新画过的小图，不留原来的文件。
   - **日历**：显示几周、要不要盖住后面的周。
17. **编辑框的环节是一条进度线**：圆点连成线，做完的打勾，正在看的放大。
18. **Assets 框里的每一条**照类型上色，比卡片浅：Reels 浅蓝，Post 浅粉。

### 5.10 几个人同时用

1. **只存改过的地方**：保存一张已经有的卡，只写改过的栏位。别人刚改的备注、天数不会被盖掉。
2. **Undo 只退自己那一步**：别人后来又改过或删掉的，保持别人的样子，并说一声。按 Restore、在 Review 选"这里也删"也算自己的一步。别人在 Notion 删的不算，用 Restore 拿回来。没有东西可以退时写 `Nothing to undo`。
3. **没存到就退回**：连不上时，画面回到数据库里真正的样子，那一步也不算进 Undo；编辑框和 Settings 留着填过的内容，可以再按 Save。
4. **醒来就更新**：电脑睡醒、网络回来、即时更新重新连上时，自动重新拿一次资料。
5. **别人删掉的**：开着编辑框时内容被别人删了，没改东西就按 Save，不会把它变回来；改了东西才会存回去。
6. **整天都拍完的合拍**：拿走其中一条，剩下的保留总天数，拿走的那条显示 `Days?`，不会算两次。

## 6. 我替你做的决定（请检查）

1. 新建 page 时，三个 "by" 字段照 Schedule 当时的 Done by 填；Not assigned 就留空。
2. Topic、Posting Date、Project、Batch、三个日期和三个 "by" 两边都能改，以最后改的为准。
3. Content Type 只在新建时写一次，以后不覆盖。
4. 内容一出现在 Schedule 就建 Notion page，名字没定的用临时名。
5. Posting 还没定具体日子时，Notion 里写成一周的区间。
6. 同步范围按你说的，以 Schedule 为准。我补了几条：
   - Notion 里有、Schedule 里没有的 page 平时不动。只在第一次上线时，把其中还没发的列出来，问你要不要加进 Schedule。
   - 第一次上线时，名字相同但被拆成两条的内容，会问你要不要合并。
7. 删除是联动的，见 5.3。永远只丢垃圾桶，不永久删除。
8. 提醒每天在各人选的时间发（default 8:00），没事不发，一天最多一条。
9. 谁开启提醒谁就收到，内容是团队共用的一份。
10. 有新反馈时也推送给 admin。
11. 反馈存在 Schedule 自己的数据库，不并进 funnel dashboard。
12. 做的顺序见第 8 节，Feedback 放在最前。
13. 同一天拍的框里，两个品牌混在一起时，每一行前面放品牌标志。
14. 拖卡片换周时，Day 保留同一个星期几（Thu 24 拖到下一周就是 Thu 31）。Posting 卡照旧：换周后清空 posting 日期。
15. 谁做是每条内容各自的。只有用 Shot with 加进来时，才跟着这一场改。
16. 第一次上线时，"Shooting - Sofa Process EP 1-4" 这种单独的拍摄卡会问你它服务哪几条，换好后那张卡删掉。
17. 衬线字体（标题那种）换成 Apple 的系统字体。品牌色保留。
18. 两边在同一次同步之间改了同一个栏位：谁的修改时间比较新就用谁的；分不出先后，用 Schedule 的。被盖掉的旧值会记在同步记录里。
19. 第一次配对的清单是一个只在你电脑上的临时网页，不放进正式的 app，用完就丢。

## 7. 留给开发决定的

- 云端函数的具体写法、定时器的设定方式、推送用的加密钥匙怎么生成和保管。
- "以最后改的为准"怎么判断：建议每条内容记一份"上次同步时的值"，分别跟两边现在的值比，看是哪边改了；两边都改了，就比较两边的修改时间。
  - 已知的限制（2026-12-23 检查后决定不改）：时间是整条内容的，不是每一栏的。同一栏在几分钟内两边都改了，留下的是整条内容里较晚改的那一边；两个值都在 `sm_notion_log` 里，查得回来。
  - 找不到的 page（永久删除，或同步看不到它）后来又出现在 Notion 的垃圾桶：先问人，不会自己删 Schedule 的内容。
  - 刚加、还没同步过一次的内容（最多 5 分钟）被删，只能用 Undo 拿回来，不会出现在 Recently deleted。
- 第一次上线时找配对候选的算法（只用来排出候选，最后由人确认）。
- 日历的具体样式细节，在照 Notion 的前提下，用 5.9 的样子。
- 新增数据表或数据列的命名。每个人的 My view 存在 `sm_user_settings`，一个人一行，只读得到、改得到自己那一行；没有网络时改的先留在这台机器，之后跟账号里的比时间，晚选的那个留下；从名单拿掉就一起删。所有改动都只加不删，旧数据不动。

## 8. 做的顺序

每一步在本地做完、你试过，就接着做下一步。**第 2 到第 5 步全部做完，才一次上线（你定的）**；上线前要你明确说可以。

1. **Feedback**：最小、不依赖其他部分，已经上线。Yiwen 遇到问题可以直接在 app 里报。
2. **地基和新样子**：Day、谁做可多选、同一天合拍、Assets 列、新的编辑框和悬停预览、整个 app 换成 Apple 的样子。
3. **Notion 同步**：改 Notion 字段、第一次配对和确认、日常的双向同步。
4. **日历视图**。
5. **网页 app 和手机提醒**：可安装、验证码登录、每天早上推送。

---

## 附录：给开发看的细节（可以跳过）

- 现有表：`sm_tasks`（每个环节一行，`content_id` 把同一条内容的各环节串起来）、`sm_meta`（settings、template 两个 key）、`sm_allowed_users`（email、role：admin / editor / viewer）。网页通过 Supabase realtime 实时更新。
- 现有代码在 `index.html`：
  - `renderWeekCards`（工作量只算 `owner==='personal' && stage!=='post'`）
  - 生成月份在 `#aGo`
  - 日期都按周一为一周开头（`weekStarts`、`mondayOf`）
- 合拍不存组 id。拍摄行的 `work_date` 和 `owner` 一样就是同一场，`days` 在同场每一行都存同一个总数，算工作量时同一场只算一次。`people` 存 Specialist 以外的人的 Notion 编号，`owner` 仍然是 personal / outsource，所以旧的算法和 Notion 同步都看得懂。`done` 在拍摄行上仍然表示素材交了。
- 现有数据：截至 2026-12-21，`sm_tasks` 里有 43 条带 posting 环节的内容，按批次是 2026-09 有 10 条、2026-10 有 14 条、2026-11 有 16 条、2026-12 有 3 条，其中 33 条的 posting 已经打勾。另外有两条只有拍摄环节、类型是 Reels 的内容：一条是 9 月拆出来的 Ep 1 拍摄，一条是 12 月的 "Shooting - Sofa Process EP 1-4"。
- Notion 接口新建 page 时可以指定 data source 模板。Status 属性的选项不能通过接口修改，所以本设计不新增 Status 选项。
- Notion 新增字段通过接口完成。现有的四个视图不改；想在卡片上看到新字段，要在视图的 Properties 打开。
- 网页推送需要：manifest、service worker（GitHub Pages 的子路径 `/social-media-production-schedule/`，注意 scope）、VAPID 钥匙对（私钥放在 Supabase secrets）、每台设备的推送订阅存一张表，并跟登录的 email 绑定。
- 定时：pg_cron 加 pg_net 调用云端函数。同步每 5 分钟一次；提醒的定时器从马来西亚时间 6:00 到 12:50 每 10 分钟跑一次，看谁的时间到了。`sm_push_phones.said_on` 记着每台手机哪天收到过。
