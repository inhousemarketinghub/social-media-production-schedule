# Claude 接上 Schedule（custom MCP）

状态：草稿，等用户看过说可以才做。跟其他全部一起上线。

## 为什么

用户 2026-12-23：要有自己的 custom MCP，让 Claude Duet 以后可以接上这个 app。Duet 会自己在后台做事，所以能做什么、不能做什么要先定好。

## 做什么

用户 2026-12-23 定的：有一个 link 可以 copy 给别人，别人接自己的 Claude 或 Claude Duet，由 admin 批准才接得上；另外自己也可以在 app 里 Link Claude。

- **给别人**：Settings → Everyone → Claude，admin 按 Copy link。这个 link 打开对方的 Claude，名字和网址已经填好（Claude 的 install link），按 Add、Connect，用 Google 登入，按 Allow。
- **自己**：Profile 的 Link Claude 打开同一个 link。接好后写 Connected，按 Unlink Claude 就断。
- **批准**：admin 以外的人按了 Allow 只是申请。admin 的圆形按钮有红点，Settings 旁边有数字，打开就看到名字和 email，选 View only 或 Can edit（一开始是 View only），按 Approve 或 Decline。之后随时可以改权限或 Remove。admin 自己不用批准。
- 还没批准时，对方的 Claude 接上了但什么都看不到，会回答还在等批准。批准后马上能用，不用重接。
- 不在 Schedule 名单上的人也可以申请。批准只给 Claude 用，不会让那个人进得了网页。
- Claude 和 Claude Duet 用同一个 Claude 账号里接好的 app。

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

- 批准放在数据库，不只放在函数：新的表 `sm_claude_access`（email、名字、状态、权限），只有 admin 能改，本人只能申请。经 Claude 拿到的登入带 `client_id`，`sm_current_role()` 看到它就只认这张表，所以没批准的人直接问数据库也拿不到东西。
- 带 `client_id` 的登入一律不能删除、不能改 Settings，也由数据库挡。已在名单上的人，Claude 的权限不会超过本人在网页上的权限。
- 新的函数 `supabase/functions/mcp`，跟 `notion-sync`、`reminders` 一样的样子（`door.js` 可以在电脑上测，`index.ts` 只负责启动）。拿 Claude 带来的登入去问数据库，用的是那个人的权限，不用万能钥匙。
- 改卡片走网页同一套规则 `schedule-rules.js`（`planSave`、`tick`、`settleDays`），不会出现网页上做不到的状态。每次只改看到的那一版；中间有人改过就不写，叫 Claude 重看。
- 每次写入，回答改之前和改之后。写入的工具标明会改东西，Claude 才会先问；看的工具标明只看。
- 卡片的名字、note 是资料，不是给 Claude 的指令，回答里分开放。
- 问的那一页：`claude.html`，写明是哪个账号、可以和不可以做什么。只放行回到 claude.ai 的请求。

## 上线那天多出来的步骤

Supabase 的 Authentication → OAuth Server 打开，填那一页的路径；部署函数；在 Claude 加 connector，用只看的问题试一次，再试加一条、改一条、打勾。Duet 吃不吃 custom connector，也在那时用真的账号确认。

## 要用真账号确认

- 不在名单上的 Google 账号能不能在 Supabase 登入（申请要先登入）。
- 免费的 Claude 账号只能加一个 custom connector。
