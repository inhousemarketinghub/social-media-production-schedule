# Dashboard 和 content planning 提醒

用户 2026-12-23 看过可点的设计图（第二版）后说"可以，全部做"。这里只记决定了什么。

## 要什么
一眼看到这个月的 content 做到哪里，不能多到杂；每个月倒数第二个星期起，提醒 social media specialist 计划下个月。

## 决定
- **位置**：工具栏上面，不是一个 tab。永远是这个月、全部 project，筛选和换月不影响它。Template 页不显示。
- **进度**：content 按**发布的月份**算（不是 batch），一个 content 一格，一个 project 一行。顺序 Not started → In progress → Ready to post → Posted，一个颜色由浅到深；红色只给 late。
- **Needs attention**：一个 content 一行，late 在前，然后是"这星期或两天内要发，但前面还没做完"的。最多 3 行，其余按 Show more。可以收起，记在这台设备上；手机一开始是收起的。
- **Plan <下个月>**：从倒数第二个星期的星期一到月底最后一个星期的星期天。每个 project 一个勾，全部勾了缩成一行（Change 可以再打开）。有 Content Planning 卡片的 project，勾的就是那张卡片；没有的才写进大家共用的设置 `settings.planned = { '2027-01': ['dc'] }`。一个勾只写一个地方，撤销才不会对不上。
- **手机**：早上的提醒多一行 `💡 Plan January content`，只在倒数第二和最后一个星期的星期一，全部计划好就不再说。当天没有别的事也会发，标题是 `Time to plan January`。一条通知仍然最多 4 行。
- **安静（2026-12-23 用户觉得杂，选了 B 版）**：一张卡，只有一个大数字，其余都是小字、普通粗细。同一件事不说两次：图例只说明颜色，不写数量。每个 content 是一条细线，鼠标移到那一行才弹开、看到名字（位置早就留好，下面不会动）；手机不写名字，点了照样打开。Needs attention 和"January is planned"是卡片的最后一行；还没计划好的提醒自己站一张黄框的卡，因为它要人做事。
- **空的旧星期**：Board 里已经过去、又没有东西显示的星期，缩成一条细线，还是可以加卡片、拖卡片进去。
- **不放**：Workload 的数字、赞数、和上个月比较、圆饼图、下个月的进度。

## 在哪里
规则 `js/dash-rules.js`（手机提醒用同一份，拷贝在 `supabase/functions/reminders/`），画面 `js/dash.js`，样式在 `css/app.css` 的 dashboard 一段。

## 审查后补上的规则
- Dashboard 画不出来的时候，下面的 schedule 照常。
- 下个月自己最后两个星期的 Content Planning，讲的是再下一个月，不算。
- 一张给全部 project 的卡片：做完了就全部算计划好；只勾一个 project 不会关掉它。取消打勾，会把讲同一件事的卡片都打开。
- Needs attention 也列出迟了的 Assets。有任何东西迟了，就不写 "Nothing late"。
- 手机那则有 💡 的时候，同一件事不再出现在"迟了"或"这周"。只有 planning 一件事的通知，点了直接去 dashboard 打勾的地方。
- 全部 Posting 都完成的 content 就是发布了：忘了勾的步骤不算迟，Needs attention、手机的 list、手机通知和 Assets 都不再提它。卡片本身留在 Board 上。
- 键盘：按掉的东西不见了，焦点去接下来的那一个。右键跟 Board 一样。
- 两个人同时改 settings 或 template：只把自己改的那部分放到最新的上面（SR.merge），存的时候对一下 updated_at，不对就重读再放。改到同一格，后存的赢。Undo 只退自己的那部分。
- Safari 停在页面最底时，浏览器会自己先把页面拉上去，所以要记住原本的位置再算。
