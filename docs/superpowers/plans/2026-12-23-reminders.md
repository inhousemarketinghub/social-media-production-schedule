# 手机提醒施工计划（第 5 份，共 5 份）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 手机每天早上 8:00 收到一条通知，说今天要做什么、什么过期了、什么快来不及；点开就是今天的清单。

**Architecture:** 说什么是纯函数 `supabase/functions/reminders/rules.js`，跟网页用同一份排程规则。云端函数 `reminders` 负责看是谁在问、记住哪些手机开了、加密和发送（`push.js`，只用内置的 WebCrypto）。网页多一个 `js/reminders.js`（开关、步骤、验证码登录），手机上多一个 `sw.js` 显示通知。

**Tech Stack:** Web Push（RFC 8291、RFC 8292，iPhone 18.4 以上是 Declarative Web Push）、Supabase Edge Function、pg_cron、pg_net、Vault、`node:test`、PGlite。

**Spec:** `docs/superpowers/specs/2026-12-20-notion-sync-calendar-reminders-design.md` 的 5.5。

## Global Constraints

- 不上线、不 push、不部署、不动正式数据库，等 ChatGPT 查过 bug、用户说可以，才跟其他几份一次上线。
- 设计图用户点过、同意，才做 Task 4。看得见的改动逐条用中文列出来。
- 通知只有一种语言，用户在设计图里选（`door.js` 的 `LANG`，现在是 `zh`）；选完把另一种删掉。
- 手机的地址、私钥、谁开了提醒，网页都读不到；函数的回答里也没有。
- 没有东西要说就不发。

## 跟 spec 不一样的地方（要讲给用户听）

1. **验证码显示在电脑上，不寄 email。** Supabase 自带的寄信只寄给它自己团队的成员，Yiwen 收不到。电脑上已经登录的人按 Show my code，手机上打 email 和这个码。只能拿到自己的码。
2. **过期的不会天天念。** 刚过期的第二天早上说一次，之后只在周一和周四再提。
3. **周末只说今天要做的和快来不及的。**
4. 素材到期（当天、过期）也会说。
5. 在电脑上登出，不会再把手机也登出；在手机上登出，那台的提醒会关掉。

## Review Focus

1. 手机把通知关了或删了 app：那个地址会失效，要从名单拿掉，不能每天发失败。（Task 2）
2. 同一台手机换人登录：提醒跟着新的人走，旧的人不再从那台收到。（Task 2）
3. 被拿掉权限的人：手机还开着也不能再收到。（Task 2）
4. 反馈提醒坏掉：反馈照样要存得进去。（Task 3）
5. 点通知时编辑框开着：不能重新载入，写到一半的不能丢。（Task 1、4）

---

### Task 1: 说什么，怎么发到一台手机

**Files:** Create `supabase/functions/reminders/{rules,push,schedule-rules,calendar-rules}.js`、`sw.js`、`manifest.webmanifest`、`icon-192.png`、`icon-512.png`、`icon-full-512.png`；Test `tests/reminder-rules.test.mjs`、`tests/push.test.mjs`、`tests/phone-app.test.mjs`

**Interfaces（Produces）：** `morning({ tasks, today, people, settings, status, lang }) -> { title, body } | null`；`feedbackNote(f, lang)`；`quietNote(lang)`；`todayIn(ms)`；`newKeys()`；`isPhone({ endpoint, p256dh, auth })`；`send(phone, { title, body, open }, { keys, subject, fetch, now, sleep }) -> { ok } | { gone } | { error }`。`sw.js` 点开时：没开着就开 `?open=today`，开着就叫到前面并传 `{ open: 'today' }`。

- [x] 测试先写；加密用官方文件（RFC 8291 第 5 节）的例子，一个字节都不能差。
- [x] 在真的 Chrome 里走完整条路：订阅、加密、Google 转送、`sw.js` 显示；钥匙不对是 403，关掉以后是 gone。

### Task 2: 云端函数

**Files:** Create `supabase/functions/reminders/{door,rest,index}`；Modify `supabase/functions/notion-sync/{door,db}.js`（身份检查搬到两边一样的 `rest.js`）、`supabase/config.toml`；Test `tests/reminders-door.test.mjs`

**Interfaces（Produces）：** 登录的人：`key`、`phones`、`save { subscription, label }`、`remove { id }`、`code`、`test { id }`；定时器：`daily`、`feedback { id }`。全部回 `{ ok, … }`。

- [x] 测试先写，再写函数；Notion 同步原来的测试一个不改、照样通过；在 Deno 里真的跑起来。

### Task 3: 数据库和定时器

**Files:** Create `supabase/migrations/20261224_sm_reminders.sql`、`supabase/ops/reminders-cron.sql`、`supabase/tests/sm_reminders.sql`；Test `tests/sql.test.mjs`

- [x] 在本地的小 Postgres 上测；把三道保护一道一道拿掉，确认测试会发现。

### Task 4: 放进网页

**Files:** Create `js/reminders.js`、`qr.svg`；Modify `js/app.js`、`js/top.js`、`css/app.css`、`index.html`；Test `tests/page-wiring.test.js`、`tests/phone-app.test.mjs`

代码在 `.superpowers/brainstorm/2026-12-23-reminders/`（不进仓库）：`reminders.js`、`reminders.css` 是真的代码，`make-mock.js` 的 `PATCH` 和 `HTML` 是真的文件要改的每一行。要等第 4 份的 Calendar 放进去以后才做，点通知会去那里。

- [x] 设计图：6 步，每个画面可以真的点。
- [ ] 用户同意样子，选通知的语言。
- [ ] 测试先写：`index.html` 载入 `reminders.js`（在 `app.js` 之后）、连到 `manifest.webmanifest`；`reminders.js` 注册的是 `sw.js`。
- [ ] 照 `PATCH` 和 `HTML` 改真的文件（"only for the mockup"那几行以外）；没选的语言从 `rules.js` 删掉。
- [ ] 用同一批 Chrome 脚本再跑一次；`?open=today` 在编辑框开着时不会关掉它。
- [ ] `node --test` 全部通过，commit。

### Task 5: 收尾

- [ ] spec 5.5 改成实际做的样子；上线清单并进第 3 份的那一张。
- [ ] 重新做本地预览给用户试。

---

## 上线那天才做（并进第 3 份的清单，用户明确说可以才动）

1. 跟另外两份 migrations 一起套用 `20261224_sm_reminders.sql`，跑 `supabase/tests/sm_reminders.sql`，Expected：`ALL PASS`。
2. 部署函数 `reminders`，**JWT 检查要关**。没登录地问一次，Expected：401，`Sign in first`。
3. 推新网页之后：登录，拿一个验证码，用另一个浏览器真的登录一次。**这一步本地测不到**，不行的话用 Google 登录的 Android 不受影响，iPhone 要先修好。
4. 在一台真的 iPhone 上照 app 里的 5 步做，按 Send one now。**iPhone 也只有这时候测得到。**
5. 跑 `supabase/ops/reminders-cron.sql`。第二天 8:00 看有没有收到。
6. 交一条测试反馈，看 admin 的手机有没有响；测试反馈要删，先问用户。

**关掉：** `select cron.unschedule('reminders');`
