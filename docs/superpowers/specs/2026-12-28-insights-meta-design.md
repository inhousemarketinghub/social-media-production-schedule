# Insights：看到每个 Project 的贴文数据（第 1 次：Meta）

用户 2026-12-28 说：想把 Business Suite 的内容数据放进 Schedule，每个 Project 可以加自己的平台（FB、IG、TikTok、小红书、抖音），看到账号和每条贴文的数据，卡片可以连上贴文。之后说「先做 Meta」，还有「如果是这样，要 state 出来分成 organic 和 paid」。

**只做到本地预览。上线要等用户说「发布」。**

## 平台能给什么（2026-12-28 查过官方文件）

- **IG**：每条贴文的 `views` 只算自然观看，`total_views` 连广告一起算。广告观看 = 两个相减。
- **FB**：`post_media_view` 加上 `breakdown=is_from_ads`，直接分成来自广告和不是来自广告。文件没写这个分法的值叫什么，所以程序两种常见写法都认，认不出来就只显示总数，不猜。
- 触及人数不能这样相减（同一个人可能两边都看到），所以**只有观看分 Organic 和 Paid**，触及只显示一个数字，写清楚是哪一种。
- 自己管理的账号不用送审。数据最多慢两天，保留两年。限时动态只有 24 小时，不收。
- 小红书没有官方通道，抖音主要收中国内地公司，TikTok 要先申请。这三个以后做，这次的表和画面先留好位置。

## 决定（我定的，用户可以改）

**名字和位置**
- 叫 **Insights**（中文「数据洞察」），是顶部 Schedule、Template 旁边的第三个。它看的是已经发出去的，跟排程是两件事，所以不放进 Board 那一排。
- Board 的卡片上不加数字。打开卡片，在 Post 那一步看。
- 连接账号放在 Settings 的 Project 里，因为账号属于一个 Project。只有 Admin 能加和拿掉。

**连接账号**
- 按 Connect Meta，去 Facebook 按同意，回来后列出这个人管理的专页和 IG，勾选哪些属于这个 Project，再按 Connect 才算数。不会自动全部加进来。
- 只要「看」的权限，不要发文和广告的权限。
- 进门的钥匙只放在数据库里网页读不到的表。拿掉账号时，钥匙马上删掉；已经读到的数字留着，画面写明停在哪一天。
- 一个账号只属于一个 Project。
- Facebook 改密码或收回同意时钥匙会失效：画面写「Meta 不让 Schedule 进去了，请再连一次」，旧数字照样看得到。

**什么时候读**
- 每 6 小时读一次，不会一打开页面就去问 Meta。画面写最后更新的时间。Admin 可以按 Refresh，10 分钟内只跑一次。
- 每次读最近 90 天的贴文。第一次连上时读一年内的。更旧的保留最后一次的数字。

**数字怎么写**
- Views 是主角：一个总数，下面一条分成两色的细条，写 Organic 和 Paid。没投过广告的就写 Organic，不显示 0 的 Paid。
- FB 和 IG 的算法不同，分开显示，不加成一个总数。
- 拿不到的数字写「—」，不写 0。Meta 说还没有数据时也是「—」。

**卡片连贴文**
- 一张卡片可以连几条贴文（同一个内容发去 FB 和 IG）。一条贴文只连一张卡片。
- Schedule 自己找最可能的：同一个 Project、同一种格式、发布时间和 Posting Date 差 4 天以内；日期越近、名字越像越前面。**只是建议，按 Link 才连上。**
- 按 Not this 之后，不再建议同一对。
- 没有卡片的贴文照样列出来，写 No card。
- 连错了可以 Unlink，也可以自己从清单选。
- 已连上的贴文，列表用卡片的 Topic 做名字，按一下打开卡片。
- 不会自动帮 Posting 打勾，也不改 Posting Date。

**谁看得到**
- 登入的人都看得到 Insights。能改的人可以连贴文。第 2 次的 Project 权限做好后，这里也跟着只显示自己的 Project。

## 会出错的地方和处理

| 情况 | 处理 |
|---|---|
| 贴文在 Meta 删掉了 | 留着最后的数字，写 Deleted on Instagram，不再更新 |
| 卡片删掉了 | 贴文变回没有卡片 |
| 卡片换了 Project | 连接保留，不自动断开 |
| Meta 读到一半断线 | 已读到的先存，没读到的保留旧数字，下次再读 |
| 两次读取撞在一起 | 同一时间只跑一次 |
| 只读到一部分贴文 | 不会把没读到的当成已删除：要单独问过 Meta 说没有了才算 |
| 专页没有 100 个赞 | 账号的数字写「—」并说明原因，贴文的数字不受影响 |
| 图片地址会过期 | 每次读都更新；过期了显示格式图标 |
| 旧网页还开着 | 不认识新表，不受影响 |
| 数据库还没更新 | Insights 不出现，其他照常 |

## 要用户做的

在 Meta 开一个应用（Business 类型），把 App ID 和 App Secret 放进 Supabase 的 Secrets。我一步步带，但不能替用户按同意，也不能碰 Secret。

## 留给做的人

表：`sm_social_accounts`（网页可读）、`sm_social_keys`（只有云端）、`sm_social_posts`、`sm_social_days`。云端程序 `supabase/functions/social`。规则 `js/insights-rules.js`，画面 `js/insights.js`。照 Google Calendar 的连接做法。

**独立检查后的补充（同一天）**
- 定时器每 30 分钟来一次，只读「到时间」的账号：上次读完超过 5.5 小时，或上次没读完。这样一次读不完的大账号会很快接着读，账号之间轮流，不会互相卡住。
- 第一次读 65 天的每日数字，所以一连上就看得到完整的上个月和比较。
- 比较只用 Meta 已经算完的日子（最近两天不算），满 7 天才比，缺太多天就不比。
- 一个月只读到一部分，会写「30 天里读到了 8 天」。只有每一天都知道广告的部分，才写整个月的广告数字。
- 项目还连着账号就不能移除。每个账号自己写明问题和最后读取时间。
- 还不能确认，要等真的连上：Meta 实际回的错误代码、`is_from_ads` 的写法、Facebook 每日数字的换日时间（可能按美国太平洋时间，月头月尾会差一点）。上线那天拿一天的数字跟 Business Suite 对照。

**第二版（2026-12-28，对照 Business Suite 之后）**
- 起因：真实账号的观看 90% 以上来自广告。总数和双色横条会把自然观看压到看不见，而内容团队要看的正是它。
- 一次看一个账号：上面是每个账号的小卡（自然观看、全部观看，各自的变化），按哪个就看哪个。FB 和 IG 不相加。
- 日子：7 天、28 天、90 天、月份，左右翻到前一段。预设 28 天，到昨天为止，跟 Business Suite 一样。
- Meta 的一天是美国加州的一天（在 Business Suite 的数据里确认过，FB 和 IG 都是），所以每日数字按那个日子存和显示。贴文的发布日仍用马来西亚时间。
- 走势图一次一条线：全部、自然、广告各有自己的刻度，虚线是前一段时间，圆点是有发贴文的日子。另外可看 Viewers、Interactions、Watch time（只有 FB 有总数）、Followers。
- Viewers 不能逐日相加，只用 Meta 给的 7 天和 28 天人数。
- 表现最好的贴文：预设按自然观看，因为全部观看只反映花了多少广告费。
- 「平常的几倍」：跟同账号同格式的贴文中位数比自然观看。发布三天内不比，少于五条不比。
- 按格式比较一条贴文的中位数，不比总和，发得多的不会自动赢。
- 点贴文看全部数字、配卡片、看另一个平台的同一条。清单可筛没有卡片的，可导出。
- 不做：限时动态（IG 的数字只保留 24 小时，要另外做）、3 秒观看、直播、受众资料。
- 独立检查后：每一天读到结束三天后为止，之后不再重读；月份长短不同就比每天的平均；最近两天若是 0 当作「还没算好」。比较仍包括最近两天，跟 Business Suite 一样，这样两边的百分比对得上。

**第三版（2026-12-28，使用者看过第二版之后）**
- 项目多也好用：左上角一个按钮选项目，超过 6 个可以打字找。「全部项目」是一张表，一行一个项目，按栏位标题可以排序。以前的小卡片和一排按钮拿掉。
- 选了项目，先看「历史累计」：粉丝、贴文数、观看、互动，每个平台各多少。用账号每天的数字相加，所以一定不小于下面任何一段日子。Meta 只给两年，之后由我们自己一直累加。
- 一个项目有几个账号时，预设看「全部账号」。Meta 的说明写明：Instagram 的 views 只算 Instagram 上的，所以两个平台可以相加。人数（Viewers）和平均时长不能相加。同一条内容发到几个平台算一条，点进去可以看合计或分开看。
- 修正一个会算错的地方：Instagram 的 total_views 除了广告，还包括同步到 Facebook 的播放。贴文用 facebook_views 减掉；账号每天的用 media_product_type 的 AD 分出广告，Meta 不给时用总数，并在页面写明广告可能偏高。
- 日子：现成的（7、28、90 天、这个月、上个月、今年）加上自己选头尾任何一天。前后箭头按同样的天数翻。
- 格式用卡片的名字：Meta Reels、Static Post - Single Image、Static Post - Carousel。配卡片时，图文之间对不上只扣一点分，因为计划的 Carousel 有时最后只发一张图。
- 深色模式：每一块底色调亮，跟背景分得开，小字也调亮。
- 第一次会读两年的每日数字和全部贴文；旧贴文每月再看一次。每日数字很多，只在打开这一页时才读。
- 日期选择器跟 Lead Gen OS 同一套（使用者要求统一）：Current period / Compare period、左边快捷选项、两个月并排、Apply 才生效；对比的那段可以自己选。只有两处不同：一周从星期一开始（Schedule 全部日历都是），多了 Last 28 days（跟 Business Suite 对照用）和 Last 12 months 等较长的选项。前后箭头拿掉。卡片用的单日小日历不变。
- 第三次独立检查后：网络断了半分钟后才再试，页面上写明；一个账号超过一千条也读得完整；历史还没读完时写明并继续读；一个平台没有数字不会盖掉另一个；连到不同卡片的贴文不会并成一条；之后每次只读有变的部分。
- 使用者定的快捷选项（2026-12-29）：This week、Last week、This month、Last month、Last 6 months、This year、Last year、Last 30 days、Last 90 days。默认 Last 30 days。还没有数字的（例如星期一的 This week）留在原位但不能按。Viewers 在一个月或 30 天时显示最后 28 天，并写明。
- 「Without a card」是筛选，跟格式按钮放同一排；排序和导出在上面一排。进了项目，左上角有「‹ All projects」回去。

## 29 December 2026: the first real reading, and inactive projects

- **Instagram days were two days each.** Meta counts the whole day that `until` falls into. Held against Business Suite: 30 Nov (3,703) + 1 Dec (2,775) = the 6,478 kept for 30 Nov. `until` is now the last second of the day (`lastOf`). Days kept before that have to be read again. The numbers of single posts were right from the start.
- **Pages were refused (#10, `pages_read_user_content`).** Asking for the number of comments counts as reading what visitors wrote. That permission could also delete comments, so it is not asked for: the posts are asked for with less (`LESS`), and comments and reactions come from `post_activity_by_action_type` and `post_reactions_by_type_total`. If Meta keeps the list of posts shut all the same, the days of the Page are read and the account says so.
- **Inactive projects**, as in Lead Gen OS: `off` (day) and `offBy` on the project in the settings. Asked first, saved at once, with Undo. Shown, counted, reminded of and offered for new work: only active ones (`SR.activeBrands`, `SR.inUse`). Saved: all. No new tasks in Notion, accounts not read, not seen by Claude. The last active project cannot be put away.
- **Held against Business Suite, 30 Nov to 27 Dec, all alike:** Instagram 81,905 (organic 15,703) and 550,451 (51,270), Facebook 103,244 (13,357), viewers 25,945. The comment-free reading of Pages works.
- **Interactions of a Page** were `page_post_engagements`, which has every click in it (3,228 against 136). Now the reactions of each day (`page_actions_post_reactions_total`); Meta tells no comments or shares by day, and the page says so. **The number of posts of a Page** is counted from its list: Meta's own total said 25 for 180.
- Meta asking for a break keeps what was read of a Page's days, and its code is noted in `last_error`.
