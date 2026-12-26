# Profile

用户 2026-12-23 看过可以点的设计图后说"照这个装"。

## 做什么

- 右上角的圆形按钮，登入后是你的头像。菜单第一行是头像、名字、email，点进去是 Profile。Sign out 在菜单和 Profile 里都有。
- **2026-12-26 起，Profile 是 Settings 里的一页，不再是自己一个窗口**（跟 Lead Gen OS 同一套）：Settings 清单 `You` 组的第一行。菜单第一行、从 Notion 或 Google 连接回来，都是打开 Settings 并停在这一页。里面的东西一样没少（头像、名字、生日、Notion、Google Calendar、Claude、权限、Sign out），改了照旧马上存。改 Profile 的地方只有这一个：`index.html` 里的 `#proBody` 搬进了 Settings，`js/profile.js` 照旧填它。没登入的人没有这一行。
- Profile 里只有：头像、名字、生日（日和月，不问年份）、你在 Notion 是哪一位、Only my work、权限（Can edit / View only）、Sign out。改了马上存，没有 Save。
- 头像三选一：自己的照片、名字的字母、十二只 buddy。照片切成正方形，缩成 184 x 184，原图不留。
- 名字一开始用 Google 账号的名字。Google 账号的名字太长（例如部门名），buddies 就不拿来叫人。

## 不做什么

- 不改成用 Notion 登入。继续用 Google：不必人人有 Notion 账号，Notion 出问题时 Schedule 照样进得去。
- Profile 不给别人看，也没有同事名单。

## 你在 Notion 是哪一位

- 登入后，网页问同步程序一次"这个登入是谁"。同步程序拿登入的 email 跟 Notion 成员的 email 比，只回答那个人的 Notion 编号。Guest 不在 Notion 的成员名单里（Yiwen 就是），所以再一个一个问日历上写过的人。从来没有写在任何一页人员栏位的 Guest，认不出来。email 不存，也不传到网页。
- 名单上的每个人都可以问，只能看的人也可以。定时器不可以。
- **每个人自己按 Link Notion（用户 2026-12-23 定的，已经做好，只在本地）。** 原因：登入用的 email 跟 Notion 注册的不是同一个。按了去 Notion 自己的页面按 Allow，回来就认得，证明是本人，所以还是不能选别人。用 Supabase 的 `linkIdentity`（Notion），同步程序从登入资料里读 Notion 的编号，没有编号对得上再比那个 email。email 刚好一样的人照旧自动认出，不必按。可以 Unlink。设计图里不放"账号还没写在日历上"的按钮（用户看不明白）。真的遇到时写 `Your Notion is linked. Your name is not on any content yet.`，写上以后自动认出。
  - 要先设：一个 Notion 的 OAuth integration（用户在自己当 owner 的 workspace 建），它的 ID 和 secret 由用户贴进 Supabase；Supabase 打开 Manual linking。
  - 要用真账号确认：只是 Guest 的人能不能按 Allow；在另一个 workspace 按 Allow，编号是不是同一个。
- **换 Notion 账号**（用户 2026-12-23 问到）：自己按 Link 接的，先 Unlink Notion，再 Link Notion 接另一个；凭登入的 email 自动认出的，直接按 Use another Notion account。还不知道是哪一种时不放按钮，先问同步程序。
- 不能自己选，也不能换成别人（用户 2026-12-23 定的）：一个人一个账号，登入的 email 说了算。窗口里只显示名字。
- 对不到时显示 Not found，请对方用跟 Notion 一样的 email 登入，Only my work 不出现。
- 每台设备一天问一次，Notion 的答案变了就跟着变。没认出的人打开 Profile 时马上再问。Notion 没有回答时，什么都不改。
- 前提：Notion 的钥匙要选"including email addresses"。没有选的话谁都认不出，Only my work 就用不了，其他照常。

## Only my work

- 只留下有你份的卡片。Specialist 的：自己做的每一步，加上所有 Posting。其他人的：写了自己名字的。
- Filter 第一行、工具条下面的标签、Profile 的开关，是同一个设定，跟着账号走。Clear 会一起关掉。
- Dashboard 和 Template 不受影响。

## Buddies

- 打招呼和全部做完时会叫名字，其他时候不叫。
- 生日当天整天戴纸帽，第一次打开时庆祝一次。当天没打开，三天内补祝一次。2 月 29 日在平年算 28 日。
- 刚填好生日，关掉窗口时回一句。（2026-12-26 起是关掉 Settings 时；只是退回清单不算。）

## 存在哪里

- 是 My view 的一部分（`sm_user_settings`，一个人一行，只有本人读得到），没有新的数据表。
- 从这次起，My view 存的时候先看账号里现在有什么，只把这台设备改过的放上去。两台设备改不同的东西，两边都留；改同一样，后选的留下。新设备第一次读不到账号时，不会拿空的盖掉原有的。

## 文件

规则 `js/profile-rules.js`，画面 `js/profile.js`（由 `js/settings.js` 叫出来），认人 `supabase/functions/notion-sync/door.js`（action `me`）和 `memberOf`，生日帽 `js/buddy-bodies.js`，句子 `js/buddy-lines.js`。
