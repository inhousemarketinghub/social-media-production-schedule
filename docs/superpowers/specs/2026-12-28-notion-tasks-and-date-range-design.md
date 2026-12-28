# 自动发 Notion task，日期可以选范围

用户 2026-12-28 提出，做法当天口头同意。**只在本地预览里，还没发布。**

- 用户的话：「当我标好这个 task 是 edit by 谁，或者说 shoot by 谁，或者 design by 谁的时候，就直接发 Notion task 就好了」「PIC 照发」。
- 另一件：「这个日期是可以选范围的，有 start date 跟 end date，就跟 Notion 的一样」。

## 一、自动发 task

### 什么时候发

- 每个 Shoot、Edit、Design 步骤，有人做，就在 Notion 的 Task List 有一个 task。PIC 自己做的也有。没有按钮，不用确认。
- 内容还是 Planning 时不发。Status 到了 Done Planning 或更后面，task 自己出去。用 Template 生成一个月，因此一个也不会发。
- 已经计划好的内容，存了名字以后几秒内就发。
- 步骤已经打勾、或内容已经 Posted，不补发。

### 发出去的样子

| Task List 的栏位 | 写什么 |
|---|---|
| Task | `Topic · Shoot`、`Topic · Edit`、`Topic · Design` |
| Assignee | 这一步的人。两个人就写两个人，还是同一个 task |
| Due Date | 这一步的日期，有范围就写范围。只排到周的，写那一周的周一到周日，跟 Content Calendar 的写法一样 |
| Design Task | Design 步骤打勾 |
| Posting Calendar | 连到这条内容的 page |
| 里面的内容 | 旧按钮用的同一个模板：Post 用 SMP Design Task，Reels 用 SMP Reels Task |

### 之后怎么跟

- 换人：同一个 task 换 Assignee。换日期：换 Due Date。改题目：换名字，后面的 ✅ 留着。
- 在 Schedule 打勾：task 变 Done。取消打勾：task 回到之前的 Status；之前就是 Done 的，变 In progress，因为等于要再做。
- 拿掉人、删掉步骤、删掉内容、内容退回 Planning：task 变 Archive。回来了，同一个 task 回到之前的 Status。
- 内容 Posted 了但有一步没打勾：task 变 Done。东西已经发出去，不该留在别人的清单里。
- 绝不删 task，同一步绝不发第二个。

### 有人在 Notion 里改

- 有人在 Notion 把 task 改成 Done：Schedule **不会**自己打勾。那一步写「Marked done in Notion」，卡片上有一个安静的小标签，PIC 看过再打勾。
- 有人在 Notion 改了 task 的人、日期或名字：不改回去，那是故意改的。等 Schedule 这边那一格又变了，才写新的。画面上写的是 Notion 现在的人，不会骗人。
- 有人在 Notion 把 task 改成 Archive 或丢进垃圾桶：尊重，不再发。这一步换了另一个人，才把同一个 task 拿回来给他；永久删除了的才会新建。
- 已经 Done 的 task 换给另一个人：回到 Not started，不然新的人看不到。

### 每一步看得到什么

编辑框里，Shoot by 那一组最下面多一行 **Notion task**：

- 还没发：为什么。例如 `Sent once the content is planned`、`Sent after you save`、`Nobody here is in Notion`。
- 发了：给谁、什么时候，旁边 `Open in Notion`。
- 在 Notion 标了 Done：绿色字，写哪一天。
- 出错：红字写原因。

卡片上只多一种标签：`Done in Notion`，只在「Notion 说做完了、这里还没打勾」时出现。

### 旧按钮发的 task

旧的是一条内容一个 task，新的是一步一个。

- 内容已经有旧 task 时，由**一步**接手：先看 Assignee 是谁，对得上的那一步；对不上就给主要的一步（Post 是 Design，Reels 是 Edit）。名字换成 `Topic · Edit` 这种写法，里面的内容不动。其他步骤各有自己的 task。
- 已经 Done 或 Archive 的旧 task，只有同一个人才接手，不会把别人做完的改成另一个人的。
- 发布前就有的旧 task 都算；发布后连上来的，只有名字跟 Topic 一样的才算（有人误按了旧按钮）。自己手写的 task 不会被拿走。

### 第一次开

发布那一刻，已经计划好、还没做的步骤会一起符合条件。规则：

- 只发还没打勾、日期还没过的。日期已经过的不发，画面写明原因；之后换了人或日期就会发。
- 第一次这一批，Notion 不通知任何人。
- 2026-12-28 用真实资料数过（只读）：**1 个**。

### 出问题时

- Task List 被改名、栏位不见、连接没权限：内容照样同步，只停 task，原因写在 Settings → Notion。栏位改名认得出来，因为记的是编号。
- 只有 Others（打字写的名字）：Notion 没有这个人，不发，写明原因。有 Others 也有 Notion 的人，发给 Notion 的人。
- 同步跑到一半断掉：发之前先记「正在发」。下一次先去找有没有发成，找不到才再发。两次同步不会同时跑，这个锁本来就有。
- 一次计划很多条：一个一个发，时间不够的下一轮接着发。画面在发出去以前都写「还没发」。
- 内容还没有 Notion page（例如没有 Posting 步骤）：task 照发，只是没有连结，有了 page 再补。
- 不是 Reels 也不是 Post、也没有 Posting 的单独工作（Kind 选 Task）：没有 Status，说不出「计划好了没」，所以不发。画面写明。

### 为什么这样存

新表 `sm_notion_tasks`，一步一行：对应哪个 Notion task、现在的人和 Status、什么时候发。只有同步程序能写，名单上的人能读。

## 二、日期范围

### 怎么选

- Shoot Date、Edit Date、Design Date 的小月历，多一个开关 **End date**，跟 Notion 一样。没开就是一天，跟现在完全相同，点一下就好。
- 开了：先点开始，再点结束，中间连成一条。选好按 Done。点的比开始还早，就当成新的开始，所以结束不可能早过开始。
- 关掉开关，只剩开始那一天。
- **Posting Date 仍然是一天**：一条内容只有一个发出去的日子。Assets Date、打勾的日子也是一天。

### 每个地方怎么显示

| 地方 | 规则 |
|---|---|
| Board、To-do | 只有一张卡，放在开始的那一周，写 `Fri 26 – Mon 29` |
| Calendar | 一条横着跨过那几天。跨到下一周，下一周接着画，标明是接着的 |
| 手机的日历 | 每件事只出现一次；小月历每一天都有点 |
| 延迟 | 最后一天过了才算 |
| 快到期 | 看最后一天。拍摄在每一天都写 Today |
| 早上的提醒 | 剪辑和设计：第一天说一次「到哪天」，最后一天说一次。拍摄：每天都说，写第几天。中间不吵 |
| 外包催交 | 剪辑和设计看最后一天的前一天；拍摄看开始的前一天 |
| 工作量 | Days 是要花几天功夫，跟日期范围是两件事，仍然自己填，算在开始的那一周 |
| 素材几时交 | 不会早过拍摄的最后一天 |
| Google Calendar | 一个活动跨几天，算全天。几天的拍摄写 10:00 到 13:00 会变成一条 50 小时的活动，所以不问时间 |
| 同一天的拍摄 | 开始和结束都一样，才算同一场 |

### 移动

- 拖到另一周、另一天：长度不变，放下的那天是新的开始。
- 拖到 No day yet，或清掉日期：范围也没了。
- 复制内容、生成一个月：没有日期，也就没有范围。

### 跟 Notion 来回

- 周一到周日刚好一整周 = 只排到周，跟现在一样。真实资料里现有的区间（47 个）全部是这一种，所以没有东西会变。
- 其他区间 = 真的范围，原样来回。以前比一周短的区间只取第一天，现在整个留下。
- 在 Notion 把整周那一条拖歪了几天（还是 7 天长，原本是整周）：照旧当成换周。
- 反过来，在 Schedule 选了周一到周日整 7 天的范围：Notion 里看起来跟整周一样，Schedule 这边仍然记得是范围。
- 同一步有两张卡、在 Notion 移动区间：两张一起移同样的天数。

### 为什么存「多几天」，不存结束日

新栏位 `work_span`：开始之后还有几天，0 是一天。旧页面还开着的人、旧的 Claude 连接，都不知道有结束日；他们移动卡片只改开始日，长度自己跟着，不会被洗掉，也不会变成结束早过开始。

## 三、发布的次序

1. 资料库：`20270103_sm_notion_tasks.sql`（只加，不改旧的）。
2. 云端程序：notion-sync、reminders、mcp、calendar。
3. 页面。没有第 1 步时页面照常能用，只是看不到 task 那一行，也没有 End date。
4. 照 Release Standard 核对：每个文件跟测过的一样，程序和资料库的版本，还有什么没上线。

发布后不要再按 Notion 里的旧按钮 Assign，会多出一个重复的。
