# Claude 接上 Schedule（custom MCP）

状态：用户 2026-12-23 说可以，已经做好，只在本地。跟其他全部一起上线，步骤在 `docs/superpowers/plans/2026-12-22-notion-sync.md` 的 F。

## 为什么

用户 2026-12-23：要有自己的 custom MCP，让 Claude Duet 以后可以接上这个 app。Duet 会自己在后台做事，所以能做什么、不能做什么要先定好。

## 做什么

用户 2026-12-23 定的：每个人在 app 里按 Link Claude 接自己的 Claude，由 admin 批准。没有 Copy link（先前想要，后来拿掉）。

- **接**：Profile 的 Link Claude 打开那个人的 Claude，名字和网址已经填好（Claude 的 install link），按 Add、Connect，再在 Schedule 的一页按 Allow。接好后 Profile 写 Connected，按 Unlink Claude 就断。
- **批准**：admin 以外的人按了 Allow 只是申请，Profile 写 Waiting for approval。admin 的圆形按钮有红点，People 旁边有数字。admin 自己不用批准。
- 还没批准时，对方的 Claude 接上了但什么都看不到，会回答还在等批准。批准后马上能用，不用重接。
- 只有 Schedule 名单上的人能接。不在名单上的人看到 This account cannot open Schedule。
- Claude 和 Claude Duet 用同一个 Claude 账号里接好的 app。

## People：一个地方管两种权限

圆形按钮的菜单里，Settings 上面一行是 People，只有 admin 看得到（2026-12-26 起排在 Settings 上面，跟 Lead Gen OS 的菜单同一个顺序；之前在 Settings 下面）。不放在 Settings：Settings 改的是 Schedule 长什么样，要按 Save；权限管的是人，改了马上算数，也只有 admin 能动。两种权限放在同一行，一眼看得出一个人自己能做什么、他的 Claude 能做什么。

- 最上面是 Waiting for you（有人申请才出现）：Decline、Approve。批准后 Claude 的权限跟本人一样，可以再调低。
- 每人一行：名字、email、Schedule（Admin、Can edit、View only、Remove）、Claude（Can edit、View only、Turn off；没接写 Not linked）。
- Claude 的权限不会超过本人：本人改成 View only，Claude 跟着降。
- Remove 和 Turn off 马上生效，下面有 Undo。Remove 也会断掉那个人的 Claude。
- Remove 不真的删那一行：删了会连那个人的 My view 和 Profile 一起删掉（`sm_user_settings` 跟着名单走），Undo 就救不回来。改成多一种 role `off`：`sm_current_role()` 和登入检查都当作不在名单上，People 里不显示；再加同一个 email 就全部回来。
- 自己那一行不能改，不会把自己锁在外面。
- Add a person：email 加权限。不会自动寄信。名字等对方第一次登入，从 Google 账号来；之前写 Has not signed in yet。
- 现在加人要直接改数据库；`sm_allowed_users` 本来就只有 admin 能写，不用新的权限规则，只要多一个读名字的函数。

## Claude 能做什么

| Claude 可以 | 例子 |
|---|---|
| 看 | 这个星期有什么、谁做、哪些迟了、这个月的进度、一条内容的全部环节和 Notion link |
| 加 | 加一条 Reels 或 Post，日期、谁做、batch |
| 改 | 换日期、换人、改名字、写 note |
| 打勾 | 拍好了、剪好了、Posted，也可以取消 |

## 不做什么

- 不能删除，不能改 Settings、名单、Notion 的连接，也不能动别人的 My view。
- 不经过 Notion：Claude 改 Schedule，Notion 由原来的同步带过去。
- 不给没有登入、没有批准的人用。

## 考虑过的做法

1. **Supabase 自己的登入（选这个）。** Supabase 可以当"让别的 app 登入"的门，数据库原本的权限照样有效，没有新的钥匙要保管。代价：这个功能还是 beta，要在 Supabase 打开。
2. 一把固定的钥匙。做起来最快，但是谁拿到就能改，也分不出是谁。
3. 让 Claude 直接连 Supabase。什么都碰得到，包括删除，不适合。

## 怎么做

- 批准放在数据库，不只放在函数：新的表 `sm_claude_access`（email 指向 `sm_allowed_users`，人被移除就一起消失；状态、权限），只有 admin 能批准和改，本人只能申请和断开。经 Claude 拿到的登入带 `client_id`，`sm_current_role()` 看到它就只认这张表，所以没批准的人直接问数据库也拿不到东西。
- 带 `client_id` 的登入一律不能删除、不能改 Settings，也由数据库挡。已在名单上的人，Claude 的权限不会超过本人在网页上的权限。
- 新的函数 `supabase/functions/mcp`，跟 `notion-sync`、`reminders` 一样的样子（`door.js` 可以在电脑上测，`index.ts` 只负责启动）。拿 Claude 带来的登入去问数据库，用的是那个人的权限，不用万能钥匙。
- 改卡片走网页同一套规则 `schedule-rules.js`（`planSave`、`tick`、`settleDays`），不会出现网页上做不到的状态。每次只改看到的那一版；中间有人改过就不写，叫 Claude 重看。
- 每次写入，回答改之前和改之后。写入的工具标明会改东西，Claude 才会先问；看的工具标明只看。
- 卡片的名字、note 是资料，不是给 Claude 的指令，回答里分开放。
- 做的时候定的：一个星期的天数会超过上限时，Claude 要先问人；同一天已经有别的拍摄，要问清楚那天一共几天；一条内容有两张同样环节的卡，请人到网页上改；改之前要先看过，别人刚改过就不写。
- 问的那一页：`claude.html`，写明是哪个账号、可以和不可以做什么。只放行回到 claude.ai 的请求。

## 上线那天多出来的步骤

在 `docs/superpowers/plans/2026-12-22-notion-sync.md` 的 F。Duet 吃不吃 custom connector，也在那时用真的账号确认。

## 要用真账号确认

- 免费的 Claude 账号只能加一个 custom connector。
