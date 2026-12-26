# 多人版：每个人只看和改自己的 Project

用户 2026-12-26 说：以后会有多位 Social Media Specialist，各有各的 Project，有些 Project 两个人一起负责，有些人是 Senior 和 Junior 的关系。这份文档记下讨论后定下来的做法。**还没开始做，等用户说「做」。**

## 为什么要改

现在整个 Schedule 只认一位 Specialist（Settings 里选的那一位）：

- 每一步只记「自己做」或「别人做」，「自己」是谁没有写名字。Posting 自动算这一位的。
- Workload 那一页只算这一位。
- 每天的提醒，所有人收到同一份，讲全部 Project。
- 权限只有 Admin、可以改、只能看。可以改的人什么 Project 都能改，所有登入的人什么都读得到。

第二位 Specialist 一加入，旧记录里的「自己做」就分不清是谁，之后要做的「每一步花多久」也算不准。

## 目标

- 每个人打开 Schedule，只看到、只能改自己权限内的东西。
- 每条 content 都写着一位负责人的名字，不用手填。
- 提醒、Workload、Dashboard 都按人分。

## 不做

- 审核流程（Junior 做完要 Senior 按通过）。用户说暂时不用。
- 另外一套上下级关系。Senior 和 Junior 用 Project 的成员来表达。
- 替 Notion 上锁。Schedule 管不到 Notion（见「Notion」一节）。

## 不能发生

- 画面上藏起来了，但懂技术的人还是能从数据库读到别人的 Project。锁必须在数据库那一层。
- 有人被挡在外面，而 Admin 没办法帮他进来。
- 旧记录的名字被填错，或者完成了的步骤因为交接而换了名字。
- 一条 content 有两位负责人。
- 规则一打开，同事才发现自己进不来或什么都看不到。打开之前 Admin 要先看得到「谁会受影响」。

## 定下来的做法（用户决定的）

### 1. 进入 Schedule：系统要认得你是 Notion 里的哪一位

- 用和 Notion 相同的 email 登入的人，系统自动认出来（现在已经这样）。email 不同的人在 Profile 按 Link Notion。
- 认不出来的人，登入后只看到一个「Link Notion」的画面和登出，其他都打不开。每个人自己的 Claude 也一样。
- 所以每个用 Schedule 的人都必须在 Notion 里（成员或 guest）。不在 Notion 里的人用不了。

### 2. 每条 content 有一位负责人，自动写上

- 在 Schedule 建的：谁的 account 建的，负责人就是谁，同时写进 Notion。
- 在 Notion 建的：读 Notion 记下的「这一页是谁建的」，自动填上负责人。
- 只是默认值，之后可以改。用 Generate 一次生成整个月，负责人是按下 Generate 的那一位。
- Notion 加一个同名的人名栏位，两边都能改。

### 3. 按 Project 分权限

| 谁 | 能看 | 能改 |
|---|---|---|
| Admin | 全部 Project | 全部。也只有 Admin 能把人分到 Project |
| Project 的负责人（一位或几位） | 这个 Project | 这个 Project |
| Project 的成员：可以改 | 这个 Project | 这个 Project |
| Project 的成员：只能看 | 这个 Project | 不能改 |
| 一条 content 的负责人（Owner） | 这条 content | 这条 content |
| 帮忙的人（见第 4 点） | 写着自己名字的卡片 | 只能勾自己那一步 |
| 其他人 | 看不到 | 不能改 |

Senior 和 Junior：Senior 是 Project 的负责人，把 Junior 加进 Senior 的 Project 当成员，选「可以改」或「只能看」。

两个人共管一个 Project：Project 可以有两位负责人，但每条 content 只写一位。

### 4. 摄影、剪辑、设计这些跨 Project 帮忙的人

只看到 Shoot by、Edit by、Design by 写着自己名字的卡片，来自哪个 Project 都看得到。只能勾自己那一步。

### 5. 其余五项全部要做

- **提醒按人分**：每人只收到和自己有关的。
- **Workload 每人一份**：主管能看到谁满了、谁有空。
- **撞期提醒**：同一天约了同一位，马上提醒。
- **交接**：有人请假或离职，把这个人的东西一次转给另一位。
- **Dashboard 按人看**：除了按 Project，多一个按人的进度。

## 细节（我的决定，用户可以改）

**负责人和 Posting**
- 做法：每张卡片上记一个 `lead`，意思是「这张卡片上的『自己做』指的是谁」。content 的负责人就是它还没做完的卡片上的 lead。做完的卡片保留自己的 lead，所以换负责人时，做完的步骤名字不变。
- Posting 这一步归这条 content 的负责人（不再是「那一位 Specialist」）。
- 「自己做 / 别人做」不再用，改成直接记名字。
- 旧记录补名字，只做一次，而且要在第二位 Specialist 加入之前做：现有的每条 content，负责人填现在 Settings 里的那位 Specialist；标着「自己做」的步骤也填这一位。
- Settings 里的 Specialist 选项留到第 3 次（Workload 每人一份）才拿掉。在那之前 Workload 还是算这一位。
- 由某人的 Claude 建的 content，负责人是这个人。
- 负责人一定看得到、改得了自己那条 content，就算不是这个 Project 的成员。
- 在 Schedule 里改负责人时，只能选这个 Project 的负责人、可以改的成员，或 Admin。
- 在 Notion 里把负责人填成 Project 以外的人：照收，这个人就能看和改这一条。People 里会标出来给 Admin 看。

**不属于单一 Project 的卡片**
- 「All projects」的卡片（例如一张 Content Drafting 管全部 Project）：以后的意思是「它的负责人的全部 Project」。看得到的人是它的负责人、写着名字的人和 Admin。勾它的时候，只会把负责人改得了的 Project 里那一批 content 标成计划好了，不会碰别人的 Project。Template 里「All projects」的那几行也一样。
- 「General」的卡片：看得到的人是它的负责人、写着名字的人和 Admin。

**每一步的天数**
- 现在天数只算那位 Specialist 的时间，别人做的步骤天数是 0。以后天数算在写着名字的每一个人身上；一步写了两个人，两个人各算一份。
- 从第 3 次发布（Workload 每人一份）起，别人做的步骤也照常记天数。之前别人做的步骤没有记，保持 0，所以帮忙的人的 Workload 只对那之后的步骤准确。

**负责人和「可以改的成员」差在哪里**
- 两种都能改整个 Project。差别只在提醒：负责人还会收到这个 Project 里别人迟了的内容。

**帮忙的人看到什么**
- 画面上只有自己的卡片。打开卡片时，能看到这条 content 的其他步骤（只能看），因为剪辑要知道拍了没、Assets 交了没。
- 只能勾和取消勾自己那一步。日期、人、备注由负责人改。

**锁打开之后，这些地方都跟着只显示权限内的**
- 画面、月历、搜索（⌘K）、Dashboard、Workload、鼠标停留的小卡片、Template 和 Generate、Batch 窗口、手机提醒、Google Calendar 的事件、每个人的 Claude、buddies 的食物。
- Project 的名字和标志也算：看不到的 Project，名字也读不到。
- Notion 的人名单所有人都看得到（选 Shoot by 这些要用）。

**原来的三种权限**
- Admin 保留。「可以改」和「只能看」改成按 Project 给。被 Admin 关掉的人还是进不来。
- 一个 Project 都没有、也没有卡片写着自己名字的人，看到空的画面和一句话：还没有 Project，请找 Admin。

**两个开关，都由 Admin 打开**
- 「必须认得 Notion 身份」和「按 Project 上锁」各是一个开关，在 People 里。
- 只有自己已经被认出来的 Admin 才能打开「必须认得 Notion 身份」。
- 认不出来的 Admin 还是进得去 People（只有这一页），可以把开关关掉。这样不会所有人都被锁在外面。
- Admin 不能替别人指定「你是 Notion 里的哪一位」，身份只能由本人 Link。
- Link Notion 成功就算认得，就算这个人的名字还没出现在任何一页上（现在 Notion 的 guest 要先在某一页被写上名字才认得出来，这一点要改）。
- 打开之前，People 里看得到：谁还没 Link；每个人上锁之后会看到哪些 Project。
- 第一次上锁时的默认分配：现在的 Specialist 是所有现有 Project 的负责人，其他人都是「帮忙的人」。Admin 可以先改再打开。

**提醒按人分**
- content 的负责人：自己的 content 今天要做的、迟了的、还没计划的。
- 帮忙的人：自己那几步。
- Project 的负责人：再加上这个 Project 里别人迟了的。
- Admin：和现在一样，全部。

**Workload 每人一份**
- 每个人有自己的「一周几天」，默认是现在的数字。
- 自己看自己的。Project 的负责人能看成员的。Admin 看全部。
- 一个人的工作可能来自你看不到的 Project：这部分只算进总数，不显示是哪个 Project。

**撞期提醒**
- 只管拍摄：同一个人、同一天已经有另一场拍摄时，提醒一句（不挡住，还是可以存）。其他步骤一天可以做好几样，交给 Workload 看。
- 什么算「同一场」：同一天、同一位负责人、写着同一批人的拍摄，和现在一样合并成一场，天数合起来算。负责人不同或人不同，就是另一场。
- 另一场拍摄如果是你看不到的 Project，只说「这一位那天已经有别的拍摄」，不说是哪个。
- 提醒要有 buddies 的话。

**交接**
- Admin 可以转任何人的；Project 的负责人可以转自己 Project 里的。
- 选「从谁、给谁、哪个 Project 或全部」。转的是：还没 Posted 的 content 的负责人，和这个人还没勾的步骤。已经勾了的步骤保留原来的名字。
- 可以一次撤销。改动同步到 Notion。
- Admin 要把一个人从 People 关掉时，如果这个人还有没做完的，先问要不要交接。

**Dashboard 按人看**
- 多一个切换：按 Project / 按人。按人的每一行是这个人负责的 content 这个月各个 Status 有几条。
- 能看到谁，跟 Workload 的规则一样。

## Notion

- 要在 Notion 加一个人名栏位，名字我建议叫 `Owner`（Schedule 里也叫 Owner）。用户在 Notion 是 guest，这一步要发一段话给 Notion 的 owner 去做。
- 在 Notion 建的页面：Owner 是空的，就用「谁建的」填上；已经填了，就照填的。
- 由 Schedule 建进 Notion 的页面，Notion 显示的「谁建的」是同步程序，所以 Owner 由 Schedule 填。
- **Schedule 的锁管不到 Notion。** 能打开 Notion 数据库的人，在 Notion 里看得到全部 Project，也能改，改动会照常同步进 Schedule。
- Notion 自己可以按人名栏位上锁（一个人只看到 Owner 是自己的页面），但只有 Business 和 Enterprise 方案有。来源：<https://www.notion.com/help/sharing-and-permissions>。用户 2026-12-26 说他们两个方案都不是，所以 Notion 那边不能按人上锁。用户知道这一点，照样做。

## 比较过的做法

| 问题 | 选了 | 没选，和为什么 |
|---|---|---|
| 锁在哪里 | 数据库那一层 | 只在画面上藏：做起来快，但数据还是读得到 |
| 要不要锁 | 要（用户决定） | 不锁、只记谁改了什么：我原本的建议，用户要每个人只在自己权限内 |
| Senior 和 Junior | 用 Project 的成员表达 | 另外做上下级关系：多一套东西要维护，而且结果一样 |
| 负责人写在哪里 | 每条 content 一位 | 只写在 Project：两人共管时，提醒发给两个人，容易都以为对方会做 |
| 帮忙的人 | 只看写着自己名字的卡片 | 整个 Project 都看得到：要 Admin 每个 Project 手动加人。不让他们用：他们现在在用 |

## 分四次做，每次各自发布

1. **地基**：必须认得 Notion 身份（开关）、Owner 和自动填、Notion 的新栏位、旧记录补名字。
2. **上锁**：Project 的成员、数据库的锁（开关），所有地方跟着只显示权限内的。
3. **按人分**：提醒、Workload、Dashboard。
4. **撞期提醒和交接**。

第 1 次要在第二位 Specialist 加入之前做完。每一次都要用户说「发布」。

## 留给做的人决定

数据库的表和规则怎么写、Settings 里的 Project 名单怎么拆开才读不到、函数和文件的名字、测试怎么写、画面上的摆法（先出图给用户看）。
