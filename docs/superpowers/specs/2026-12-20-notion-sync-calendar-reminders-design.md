# Schedule × Notion：同步、日历、手机提醒、反馈 — 设计文档

日期：2026-12-20（2026-12-21 更新：同步范围、合拍） · 状态：草稿，等批准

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

- **"哪天做"（选填）**：设计、拍摄、剪辑任务可以选填一个具体日子。没填就只属于那一周；填了，就按那天显示和提醒。Posting 继续用现有的 posting 日期。如果填的日子不在原来那周，任务会跟着搬到那天所在的周。
- **拍摄也可以外包**：现在拍摄和 posting 被强制算成 Yiwen 自己做。改成拍摄可以选外包，外包的拍摄不算进 Yiwen 的工作量。Posting 仍然永远是自己做。
- **"谁做"记下名字**：除了"自己 / 外包"，还记下是谁（Yiwen、外包的人名）。卡片上显示名字。
- **一场拍摄可以拍好几条内容**（合拍）：几条内容的拍摄任务可以并成一组。界面和规则见 5.7。
- **Settings 新增两项**：
  - Specialist 名字，默认 Yiwen。Notion 里选这个名字，就代表自己做。
  - 每个品牌对应的 Notion Project，已经预先填好 DC 和 2990's。

### 5.2 Notion 字段

| 字段 | 新/旧 | 类型 | 方向 | 说明 |
|---|---|---|---|---|
| Topic | 旧 | 标题 | 两边都能改，以最后改的为准 | 新建时，没取名的用 "Jan - Reels 3" 这类临时名，在 Notion 改名会同步回 Schedule |
| Posting Date | 旧 | 日期 | 两边都能改，以最后改的为准 | 还没定具体日子时，写成那一周（周一到周日）的区间。在 Notion 日历上拖到某一天，就变成具体日期并带回 Schedule |
| Batch | **新** | 下拉，例如 2026-12 | Schedule → Notion | 这条内容属于哪一批 |
| Project | 旧 | 关联 | Schedule → Notion | 品牌 |
| Content Type | 旧 | 下拉 | 只在新建 page 时写一次 Reels / Post，以后不覆盖 | 因为你会把它改成 Journal 等更细的分类 |
| Status | 旧 | 状态 | 见 5.3 | |
| Design Date | **新** | 日期 | Schedule → Notion | 有具体日子写那天，没有就写那一周的区间 |
| Shoot Date | 由 Production Date **改名** | 日期 | Schedule → Notion | 同上，旧数据保留 |
| Edit Date | **新** | 日期 | Schedule → Notion | 同上 |
| Design by | **新** | 下拉 | 两边都能改，以最后改的为准 | 选项：Yiwen、外包人名、Outsource (TBD)。选的不是 Yiwen 就算外包 |
| Shoot by | **新** | 下拉 | 同上 | 同上 |
| Edit by | **新** | 下拉 | 同上 | 同上 |
| Schedule ID | **新** | 文字 | 自动 | 两边配对用，防重复 |
| Removed from schedule | **新** | 勾选 | Schedule → Notion | 内容在 Schedule 删掉时打勾，Notion page 本身不删 |

**新建 page 时的默认值**
- 套用现成模板："Mth - Reels - Topic" 或 "Mth - Post - Topic"。
- 三个 "by" 字段：Schedule 里是自己做的，就填 Yiwen；模板里本来就标了外包的，填 Outsource (TBD)。这条内容没有的环节，留空。

**Schedule 永远不写的字段**：Content Pillar、Hook Pattern、Objective / Content、Remark...、referen、Task List、Event & Campaign Management、Production Team、Campaign、Format、Done Design。

### 5.3 同步规则

- **哪些内容会同步（你定的）**：Schedule 是总名单。Schedule 里**每一条有 posting 环节的内容**都对应一个 Notion page，不管哪个批次、发了没有。已经发了的，Status 写 Posted。
  - 截至 2026-12-21，一共 43 条：9 月 10 条、10 月 14 条、11 月 16 条、12 月 3 条，其中 33 条已经发了。Notion 里已经有的会配对，其余新建，所以 Notion 日历上会多出 9、10 月的旧内容。
  - 没有 posting 环节的不进 Notion，例如 Content Planning、Content Drafting，以及单独一张的拍摄卡。
- **Notion 里有、Schedule 里没有的 page**：不动，也不会自动拉进 Schedule。第一次上线时例外，见下面第 4 步。
- **什么时候建 page**：内容一出现在 Schedule 就建，包括用 Generate a month 生成的。
- **不靠猜名字配对（你定的）**：名字常常取得很像（例如 Sofa Process Ep 1–4），按名字猜会配错。所以上线以后，Schedule 新建内容时**一律新建 Notion page**，不去找"像它的" page。两边只靠 Schedule ID 认对方。
  - 只有第一次上线时会按名字和日期找候选，而且每一对都要你逐条确认（见下面第 1 步）。
  - 使用习惯：新内容在 Schedule 建，不要先在 Notion 建。如果先在 Notion 建了，Schedule 不会知道，之后在 Schedule 再建一次就会多出一页，要手动删掉多的那页。
- **Status**：
  - Planning 和 Done Planning 由你在 Notion 改。
  - Producing、Done Production、Posted 跟着 Schedule 的打勾自动变：任何一个生产环节开始打勾 → Producing；全部生产环节做完 → Done Production；posting 打勾 → Posted。
  - 状态只往前走，不会把你设好的 Done Planning 退回 Planning。
  - 在 Notion 把 Status 改成 Posted，Schedule 的 posting 也会自动打勾。
- **合拍的内容**：每一条内容的 Notion page 都写上这场拍摄的 Shoot Date 和 Shoot by。
- **在 Schedule 删除内容**：Notion page 保留，只勾上 Removed from schedule。
- **Posting 日期被改到生产来不及的位置**：例如剪辑排在 posting 之后，Schedule 里那张卡会标红，第二天的提醒也会提到。
- **第一次上线**（每一步都先列出来给你确认，确认了才动）：
  1. **配对**：把 Schedule 的全部内容（发了和没发的）跟 Notion 现有的 page 配对。先看品牌和 posting 日期，名字只做参考。每一对都并排列出两边的名字和日期，由你逐条确认；拿不准的默认不配，留给你手动选。
  2. **合并拆开的内容**：Schedule 里名字相同、却被拆成两条的内容会问你要不要合并成一条，合并后只对应一个 Notion page。例如 "September - Reels - Ep 1: Sofa Process (RnD)"，拍摄在一条，剪辑和 posting 在另一条。
  3. **合拍卡换成合拍组**：单独一张、只有拍摄环节的卡，例如 "Shooting - Sofa Process EP 1-4"，会问你它服务哪几条内容。选好后，这些内容各自的拍摄任务并成一组（见 5.7），那张单独的卡删掉。
  4. **新建和补漏**：
     - 配不上的 Schedule 内容，在 Notion 新建 page。已经发了的，Status 写 Posted。
     - Notion 里配不上、属于 DC 或 2990's、而且还没发的 page（例如 "Nov - Reels - The Foresta Interview"），列出来让你逐条选"加进 Schedule"或"不管"。加进来的会变成一条只有 posting 环节的内容，等你补生产环节。
  5. **覆盖前先比对**：覆盖 Notion 现有的值之前（例如旧的 Production Date、对不上的 posting 日期），先列出两边不同的地方。

### 5.4 Schedule 的日历视图

- Schedule 页多一个 **Calendar**，跟 By week、Matrix、Capacity 并列。
- 外观照 Notion 的日历：
  - 月格子，周一开头，右上角是日期数字，今天用红圈标出。
  - 顶部有月份标题、Today 按钮和 ‹ › 翻页。
  - 鼠标移到格子上会出现 "+"。
  - 卡片上显示内容名和你选的属性，用现有的 Fields 按钮选。
- 显示什么：
  - 有具体日子的生产任务和 posting，放在那天的格子里。
  - 只排到周的生产任务，像 Notion 的多日事件那样，在那一周画成横条。
  - 卡片颜色按环节，外包的用现有的虚线样式。
  - 现有的筛选（Production / Brand / Month / Type / Status）照样有效。
- 操作：
  - 点卡片打开现有的编辑框。
  - 鼠标移上去出现打勾框，可以直接标完成。
  - 把卡片拖到某一天，就定下那天。Posting 卡改的是 posting 日期；生产卡改的是"哪天做"，跨周时任务跟着换周。
  - 点 "+" 会在那天新建任务。
  - 卡片上有"在 Notion 打开"。
- 手机上：月格子太挤，改成按天往下排的列表，今天在最上面。推送点开就到这里。

### 5.5 手机提醒（网页 app 推送）

- **可安装**：Schedule 可以"添加到主屏幕"，有图标，打开时全屏。
- **开启提醒**：app 里有"开启手机提醒"按钮。在某台手机上点了并允许后，那台手机每天早上就会收到提醒。谁开启就谁收到，内容是整个团队共用的一份。
- **登录**：新增"输入 6 位验证码"的登录方式。原因是在 iPhone 主屏幕 app 里点邮件链接会跳去 Safari，登录状态带不回 app；Google 登录在 iPhone 主屏幕 app 里也不一定能回来。电脑上原来的两种登录方式保留。
- **时间**：每天早上 8:00（马来西亚时间）发。没有要提醒的事就不发。
- **一条通知里写什么**：标题例如"今天 3 件事 · 1 件快来不及"，正文列出最多 4 件，点开到"今天"页看完整列表。内容包括：
  - 今天定了日子、还没完成的任务；
  - 今天要发的 posting；
  - 只排到周的任务：周一列出"本周要做"，周四起如果还没完成再提一次；
  - 过期没完成的任务；
  - 快来不及的：
    - 两天内要发，但前面的环节还没完成；
    - 两天内要拍，但 Notion 的 Status 还是 Planning（brief 没写完）；
    - 外包的环节明天到期，提醒"记得催 xxx"。
- **新反馈**：有人提交新反馈时，admin 的手机也会收到一条提醒。
- **iPhone 设置步骤**（会写成 app 里的说明）：
  1. 用 Safari 打开 Schedule；
  2. 点"分享"→"添加到主屏幕"；
  3. 从主屏幕打开；
  4. 用验证码登录；
  5. 点"开启手机提醒"→"允许"。

### 5.6 Feedback

- 照搬 funnel dashboard 的 Feedback：
  - 顶栏有 "Feedback" 按钮。Admin 看到的按钮上有数字，表示还没处理的反馈有几条。
  - 填写时先选 Bug 或 Idea，再写内容（最多 5000 字），最多附 5 个文件，每个不超过 50 MB。
  - 会自动记下提交时在哪个视图（Template / Schedule、哪个子视图、哪个月）。
  - 下面是反馈列表：admin 看到全部，包括谁提交的，可以改状态（New / In progress / Done / Won't do）；其他人只看到自己提交的和它们的状态。
- 存在 Schedule 自己的 Supabase：一张反馈表，加一个私密的文件夹。

### 5.7 合拍：一场拍摄拍好几条内容（你选的是 A）

**为什么**：同一天常常一次拍好几集，但拍完后每一集的素材是分开整理的，要的时间也不一样。所以"拍"这件事只记一次、一起打勾，"素材通过"按每一集分开打勾。拍摄日期会自动写进每一集的 Notion page。

**界面原则（你定的）**：要干净整齐，不能看起来复杂，不能多出一堆按钮和文字。具体做法：
- 整个功能只多**一个字段**。不加新按钮，不加说明文字，不加新弹窗。
- 卡片上只多一个小小的 "+3"。

**编辑框**：只有 Stage 选 Shooting 时，"This stage" 里多一行 **Shot with**，外观跟其他下拉框一样：

```
This stage
  Stage       Shooting
  Done by     [ Self ] [ Outsource ]
  Shot with   Ep 1, Ep 3, Ep 4          ▾    ← 新增的只有这一行
  Week        Dec · W3 (14–20 Dec)
  Est. days   1
  Status      [ To do ] [ Shot ] [ Asset passed ]
```

- 没有合拍时，这一行显示浅灰色的 "—"。
- 点开是一个可以勾选的清单，列出拍摄还没完成的内容，同品牌的排在前面，每行只写名字和 posting 日期：

```
  ☑ Ep 1: Sofa Process (RnD)     5 Jan
  ☑ Ep 3: Sofa Process           19 Jan
  ☑ Ep 4: Sofa Process           26 Jan
  ☐ Pulaunge EP.2                 2 Jan
```

- 勾上就并进这场拍摄，取消勾选就拆出去。

**卡片**：在 By week、Matrix 和 Calendar 里分两个阶段显示。

1. **还没拍**：同一场拍摄只显示**一张卡**，名字是第一条内容加上 "+3"，天数是几集加起来的。鼠标移上去的预览里列出全部几集。在这张卡上打勾 = 这场拍完了，几集一起变成 Shot。

```
┌────────────────────────────┐
│ Ep 2: Sofa Process     +3  │
│ Shooting · Yiwen · 2 days  │
└────────────────────────────┘
```

2. **拍完以后**：这张卡自动拆回每一集一张，每张带着现有的 "Shot · asset pending" 标签。哪一集的素材整理好了，就在那一集的卡上打勾，变成 Asset passed。用的都是现在就有的样子和打勾方式，不加任何新东西。

```
┌──────────────────────────────┐  ┌──────────────────────────────┐
│ Ep 1: Sofa Process (RnD)     │  │ Ep 2: Sofa Process           │
│ Shot · asset pending         │  │ Asset passed ✓               │
└──────────────────────────────┘  └──────────────────────────────┘
```

**规则**：
- 整组共用：周、哪天、Done by，以及"拍完没有"（Shot）。在任何一集里改，整组跟着变。
- 每一集各自的：Asset passed、Est. days、Note。
- Est. days 填的是这一集自己的工作量，包括整理它的素材。工作量照常每集加起来算，不另设"只算一次"的规则。
- 把 Shot 退回"还没拍"，整组一起退回。
- 每一集的 Notion page 都写上这场的 Shoot Date 和 Shoot by。Notion 的 Status 按每一集自己的进度走。
- 删除其中一集，它只是退出这一组，其他几集不受影响。组里只剩一集时，就变回普通的拍摄任务。

## 6. 我替你做的决定（请检查）

1. 新建 page 时，模板里本来标外包的环节填 Outsource (TBD)，其余填 Yiwen。
2. Topic、Posting Date、三个 "by" 字段两边都能改，以最后改的为准。几个日期字段和 Batch 只从 Schedule 写到 Notion。
3. Content Type 只在新建时写一次，以后不覆盖。
4. 内容一出现在 Schedule 就建 Notion page，名字没定的用临时名。
5. Posting 还没定具体日子时，Notion 里写成一周的区间。
6. 同步范围按你说的，以 Schedule 为准。我补了几条：
   - Notion 里有、Schedule 里没有的 page 平时不动。只在第一次上线时，把其中还没发的列出来，问你要不要加进 Schedule。
   - 第一次上线时，名字相同但被拆成两条的内容，会问你要不要合并。
7. 删除内容时 Notion page 不删，只打勾 Removed from schedule。
8. 提醒每天 8:00 发，没事不发，一天最多一条。
9. 谁开启提醒谁就收到，内容是团队共用的一份。
10. 有新反馈时也推送给 admin。
11. 反馈存在 Schedule 自己的数据库，不并进 funnel dashboard。
12. 做的顺序见第 8 节，Feedback 放在最前。
13. 合拍的界面：
    - 只加一个 Shot with 字段；
    - 合拍卡的名字是第一条内容加 "+N"；
    - 勾选清单里同品牌的排前面，也可以选别的品牌。
14. 合拍组共用周、哪天、Done by 和 Shot。Asset passed、Est. days、Note 每集各自的。还没拍时整组显示成一张卡；拍完后拆回每集一张，用来分别打勾素材。
15. 第一次上线时，"Shooting - Sofa Process EP 1-4" 这种单独的拍摄卡会问你换成合拍组，换好后那张卡删掉。

## 7. 留给开发决定的

- 云端函数的具体写法、定时器的设定方式、推送用的加密钥匙怎么生成和保管。
- "以最后改的为准"怎么判断：建议每条内容记一份"上次同步时的值"，分别跟两边现在的值比，看是哪边改了；两边都改了，就比较两边的修改时间。
- 第一次上线时找配对候选的算法（只用来排出候选，最后由人确认）。
- 日历的具体样式细节，在照 Notion 的前提下，用 Schedule 现有的配色和字体。
- 新增数据表或数据列的命名。所有改动都只加不删，旧数据不动。

## 8. 做的顺序

每一步做完都可以单独上线、单独试用。

1. **Feedback**：最小、不依赖其他部分。先做好，后面几步上线时 Yiwen 遇到问题就可以直接在 app 里报。
2. **地基**：生产任务的"哪天做"、拍摄可以外包、记下"谁做"的名字、合拍、Settings 新增两项。
3. **Notion 同步**：改 Notion 字段、第一次配对和确认、日常的双向同步。
4. **日历视图**。
5. **网页 app 和手机提醒**：可安装、验证码登录、每天 8:00 推送。

---

## 附录：给开发看的细节（可以跳过）

- 现有表：`sm_tasks`（每个环节一行，`content_id` 把同一条内容的各环节串起来）、`sm_meta`（settings、template 两个 key）、`sm_allowed_users`（email、role：admin / editor / viewer）。网页通过 Supabase realtime 实时更新。
- 现有代码在 `index.html`：
  - `STAGES`、`refreshRows`（拍摄和 posting 被强制成 `personal`，在两处 `t.owner='personal'`）
  - `renderWeekCards`（工作量只算 `owner==='personal' && stage!=='post'`）
  - 生成月份在 `#aGo`
  - 日期都按周一为一周开头（`weekStarts`、`mondayOf`）
- 合拍建议的做法：在 `sm_tasks` 加一列"合拍组 id"，每集的拍摄任务仍然各占一行，同组的几行共用一个 id。同组而且还没 Shot 的几行，在视图里画成一张卡；Shot 以后各画各的。改共用字段（周、哪天、Done by、Shot）时，同组的其他行一起改；`done`（Asset passed）、`days`、`note` 只改自己那一行。工作量的算法不变。这样每条内容仍然有自己的拍摄行，同步到 Notion 时不用特别处理。
- 现有数据：截至 2026-12-21，`sm_tasks` 里有 43 条带 posting 环节的内容，按批次是 2026-09 有 10 条、2026-10 有 14 条、2026-11 有 16 条、2026-12 有 3 条，其中 33 条的 posting 已经打勾。另外有两条只有拍摄环节、类型是 Reels 的内容：一条是 9 月拆出来的 Ep 1 拍摄，一条是 12 月的 "Shooting - Sofa Process EP 1-4"。
- Notion 接口新建 page 时可以指定 data source 模板。Status 属性的选项不能通过接口修改，所以本设计不新增 Status 选项。
- Notion 改名 Production Date → Shoot Date，以及新增字段，通过 Notion 接口或 MCP 完成。现有视图会跟着字段改名。
- 网页推送需要：manifest、service worker（GitHub Pages 的子路径 `/social-media-production-schedule/`，注意 scope）、VAPID 钥匙对（私钥放在 Supabase secrets）、每台设备的推送订阅存一张表，并跟登录的 email 绑定。
- 定时：pg_cron 加 pg_net 调用云端函数。同步每 5 分钟一次；提醒在 UTC 00:00 发，也就是马来西亚时间 08:00。
