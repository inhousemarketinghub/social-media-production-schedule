# Claude 接上 Schedule（custom MCP）

状态：草稿，等用户看过说可以才做。跟其他全部一起上线。

## 为什么

用户 2026-12-23：要有自己的 custom MCP，让 Claude Duet 以后可以接上这个 app。Duet 会自己在后台做事，所以能做什么、不能做什么要先定好。

## 做什么

- 一个网址，在 Claude 的 Add custom connector 贴一次。Claude 和 Claude Duet 用同一个 Claude 账号里接好的 app。
- 第一次连接时打开 Schedule 自己的一页，用平常的登入，按 Allow。不用复制钥匙，每个人用自己的账号，权限跟在网页上一样：View only 的人，Claude 也只能看。
- Profile 里看得到 Claude 接着没有，按 Disconnect 就断。

| Claude 可以 | 例子 |
|---|---|
| 看 | 这个星期有什么、谁做、哪些迟了、这个月的进度、一条内容的全部环节和 Notion link |
| 加 | 加一条 Reels 或 Post，日期、谁做、batch |
| 改 | 换日期、换人、改名字、写 note |
| 打勾 | 拍好了、剪好了、Posted，也可以取消 |

## 不做什么

- 不能删除，不能改 Settings、名单、Notion 的连接，也不能动别人的 My view。
- 不经过 Notion：Claude 改 Schedule，Notion 由原来的同步带过去。
- 不给没有登入的人用。

## 考虑过的做法

1. **Supabase 自己的登入（选这个）。** Supabase 可以当"让别的 app 登入"的门，数据库原本的权限照样有效，没有新的钥匙要保管。代价：这个功能还是 beta，要在 Supabase 打开。
2. 一把固定的钥匙。做起来最快，但是谁拿到就能改，也分不出是谁。
3. 让 Claude 直接连 Supabase。什么都碰得到，包括删除，不适合。

## 怎么做

- 新的函数 `supabase/functions/mcp`，跟 `notion-sync`、`reminders` 一样的样子（`door.js` 可以在电脑上测，`index.ts` 只负责启动）。拿 Claude 带来的登入去问数据库，用的是那个人的权限，不用万能钥匙。
- 改卡片走网页同一套规则 `schedule-rules.js`（`planSave`、`tick`、`settleDays`），不会出现网页上做不到的状态。每次只改看到的那一版；中间有人改过就不写，叫 Claude 重看。
- 每次写入，回答改之前和改之后。写入的工具标明会改东西，Claude 才会先问；看的工具标明只看。
- 卡片的名字、note 是资料，不是给 Claude 的指令，回答里分开放。
- 问的那一页：`claude.html`，写明是哪个账号、可以和不可以做什么。只放行回到 claude.ai 的请求。

## 上线那天多出来的步骤

Supabase 的 Authentication → OAuth Server 打开，填那一页的路径；部署函数；在 Claude 加 connector，用只看的问题试一次，再试加一条、改一条、打勾。Duet 吃不吃 custom connector，也在那时用真的账号确认。

## 要用户定的

- 第一版 Claude 只能看，还是可以加、改、打勾（建议后者，不能删）。
