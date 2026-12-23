# Notion 同步施工计划（第 3 份，共 5 份）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Schedule 的每一条内容自动对应 Content Calendar 的一页，双向同步；Done by 的人从 Notion 选。全部在本地做完、在 Notion 的测试副本上跑过，等第 4、5 份计划做完才一起上线。

**Architecture:**
- 规则（该写什么、听谁的）是纯函数 `sync-rules.js`，不碰网络，用 Node 测。它和网页共用同一份 `schedule-rules.js`。
- 云端函数 `notion-sync` 每 5 分钟跑一次，按钮可以马上跑：读 Schedule 和 Notion → 交给规则算 → 两边写回 → 记下"上次同步时的值"。
- 网页只读同步的结果（人名、链接、状态），不接触 Notion 的钥匙。

**Tech Stack:** 原生 JS；Supabase Edge Function（Deno）、pg_cron、pg_net、Vault；Notion API `2026-12-01`；测试用 `node:test`、Deno 和 PGlite（在本地跑的小型 Postgres，只装在测试资料夹）。

**Spec:** `docs/superpowers/specs/2026-12-20-notion-sync-calendar-reminders-design.md` 的 3、5.1、5.2、5.3、6、7。

## Global Constraints

- 不上线、不 push、不部署、不动正式数据库、不动正式的 Content Calendar，直到用户说可以。
- Notion 的钥匙只由用户自己放；不出现在仓库、网页、日志、对话里。仓库是公开的。
- 绝不永久删除 Notion page，只丢垃圾桶；绝不写 page 的正文。现有的 18 个栏位不改名、不删。永远不写的字段：Content Pillar、Hook Pattern、Objective / Content、Remark...、referen、Task List、Event & Campaign Management、Project Management、Production Team、Production Date、Campaign、Format、Done Design。
- 数据库只加不删。Notion 的人只存编号和名字，不存 email。
- 新画面先给可以点的设计图，用户同意才做。界面英文照 spec 5.9 第 9 条的大小写。
- 每个测试脚本一分钟内跑完，互不相关的同时跑。测试命令 `node --test`。

## Review Focus

1. 刚建的 page，Notion 还在后台套模板，日期或 Status 暂时是空的：不能当成"用户在 Notion 清空了"。（Task 4、5）
2. 只读到一部分资料（分页断掉、超过 1000 行、栏位被删）：不能把读不到的内容当成被删掉。（Task 4、5、7）
3. 按钮和定时器同时跑，或跑到一半断掉：不能建出两页。（Task 5、6）
4. 用户在 Notion 复制一页，副本带着同一个 Schedule ID：副本不能抢走配对。（Task 4）
5. 有人正在 Schedule 改同一张卡时同步写回来：不能盖掉那个人的修改。（Task 5）
6. Notion 那边突然少了很多页（没权限、数据库被搬走、有人批量删）：不能跟着把 Schedule 清空。（Task 4、5）

---

### Task 1: 设计图

**Files:** Create `.superpowers/brainstorm/2026-12-22-notion-sync/index.html`（不进仓库）

- [ ] 画出六处新画面，用真实的内容名字和人名，照现在的 Apple 样子：
  1. Done by 菜单：Specialist 在最上，常用的人排前面，最下面是 `Others`，选了以后出现一格 `Name (optional)`；空的时候显示 `Not assigned`。
  2. Settings：Specialist 改成从名单选；Team 那一组拿掉；新增 **Notion** 一组：`Last synced 8:05 pm`、`Sync now`、有问题时的清单（`Not synced`）、`Recently deleted` 清单（两边删的都在，`Restore`，保留 30 天）。
  3. `Open in Notion`：在悬停预览、编辑框和右键菜单。
  4. 同步停掉时顶部的提示：`Notion sync stopped · Last synced 3 h ago`。
  5. Posting 早过前面环节时的红字：`⚠️ Posting is before Editing`，卡片上是 `⚠️ Before Editing`。
  6. 删除的提问多一句 `Also moves its Notion page to Trash. You can restore it for 30 days.`；在 Notion 被删时的提示（按钮是 `View`）；一次超过 5 条时的清单。`Recently deleted` 和这张清单的每一条都可以先按开看内容。
  7. 页面顶部照 spec 5.9 第 13 条重新排；Notion projects 照第 14 条。
- [ ] 用户点过、同意，才做 Task 2 和 Task 7 的画面。改动逐条用中文列出来。

### Task 2: 人从 Notion 来

**Files:** Modify `js/schedule-rules.js`、`js/app.js`、`js/editor.js`、`index.html`、`tests/schedule-rules.test.js`

**Interfaces（Produces）：**
- `sm_tasks.people` 存 Notion 的人员编号；Others 存 `other:` 加名字（可以是空的，最多 50 字）。`TBD` 常量改名 `UNASSIGNED = 'Not assigned'`。Specialist 是 `settings.specialistId`；没设时用字 `'Yiwen'`。
- `SR.personName(people, key) -> string`，`people = [{id, name, uses}]`。
- `SR.teamOptions(people, tasks, specialistKey) -> [{id, name}]`；`SR.whoLabel(t, specialistKey, nameOf)`。
- `SR.applyWho(row, keys, specialistKey, {mates}) -> row`：编辑框 `setWho` 里关于 `owner`、`people`、`days` 的规则搬进来，网页和同步共用。
- `schedule-rules.js` 最后一行的 `this` 改成 `globalThis`，Deno 才能载入（已试过可行）。

- [ ] 先写测试，看它们失败：
  - `personName`：`yiwen` → `Yiwen`；全大写的名字不变；前后的空格去掉；不认识的编号 → `Unknown person`；不是编号的旧字照原样；`other:Ali` → `Ali`；`other:` → `Others`。
  - `teamOptions`：Specialist 第一，其余按 `uses` 多到少，再按名字；任务里有、名单里没有的人（包括用过的 Others 名字）排最后。
  - `applyWho`：拿掉 Specialist → `outsource`、`days` 0；加回来 → `personal`、拿回该环节默认天数；合拍行的天数照 `settleDays`。
  - `withDefaults`：没有 `specialistId` 时不出错；不再产生 `team`。
- [ ] 实现，直到 `node --test` 全过。换掉 Settings 的 Team、`#addName` 和 Specialist 输入框。
- [ ] 本地预览的示范数据换成编号加名单，重跑触屏测试 a–f 和编辑框测试，提交。

### Task 3: 数据库

**Files:** Create `supabase/migrations/20261223_sm_notion.sql`、`supabase/tests/sm_notion.sql`、`supabase/tests/base.sql`、`tests/sql.test.mjs`

**Interfaces（Produces）：**
- `sm_notion_people(id text pk, name text, uses int, updated_at)`
- `sm_notion_links(content_id text pk, page_id text unique, url text, state text in ('new','ok','trashed','lost'), base jsonb, saved_rows jsonb, trashed_by text in ('notion','schedule'), trashed_at, error text, synced_at)`。`saved_rows` 是删掉的那几行任务，Restore 用，30 天后清掉
- `sm_notion_state(id int pk check (id = 1), enabled boolean default false, data_source_id text, props jsonb, templates jsonb, running_since timestamptz, last_ok_at timestamptz, last_error text, summary jsonb)`
- `sm_notion_gone(id text pk, content_id, row jsonb, gone_at)`：每张被删的卡片的最后一版，由 `sm_tasks` 的触发器写，留 30 天，只有同步读得到。上次同步以后才改的东西，Restore 也找得回来。
- `sm_notion_log(id bigint identity, at, content_id, field, side text in ('notion','schedule'), was, now)`，只留 90 天。
- 函数 `sm_notion_lock() -> boolean`（没人在跑，或上一次已超过 3 分钟，才拿得到）、`sm_notion_unlock()`、`sm_notion_cron_ok(key text) -> boolean`；三个都只有 service_role 能叫。
- 定时器另外放在 `supabase/ops/notion-cron.sql`，上线那天才跑。它自己生成一个随机暗号放进 Vault，不用人打。

- [ ] `base.sql` 照正式库现有的三张表和权限写（只读地看过结构）。`tests/sql.test.mjs` 用 PGlite 依序跑 base → feedback → foundation → notion 四份，每份跑两次都不出错。
- [ ] 测试：T1 名单上的人看得到四张表；T2 名单外和没登录的看不到；T3 editor 和 admin 也不能直接写；T4 连叫两次 lock，第二次是 false，过了 3 分钟是 true；T5 `enabled` 预设 false；T6 暗号错的是 false；T7 旧的 `sm_tasks` 行一行都没变。
- [ ] 把 `sm_feedback_rls.sql` 和 `sm_tasks_foundation.sql` 也接进来一起跑，提交。

### Task 4: 同步的规则

**Files:** Create `supabase/functions/notion-sync/sync-rules.js`、`supabase/functions/notion-sync/schedule-rules.js`（跟 `js/` 那份一字不差）、`tests/sync-rules.test.mjs`

**Interfaces（Produces）：**
- `scheduleSide(rows, settings) -> fields`：`{title, post, batch, project, type, shootDate, editDate, designDate, shootBy, editBy, designBy, status}`。日期是 `'2027-01-04'` 或整周 `'2027-01-04/2027-01-10'`；`by` 是排好序的编号数组，没有这个环节是 `null`。
- `notionSide(page, props) -> fields & {pageId, url, scheduleId, removed, edited}`。
- `mergeContent({s, n, base, sEdited, nEdited, fresh}) -> {notion, schedule, base, log}`。
- `applyToSchedule(change, rows, allRows, settings) -> writes`。
- `planRun({rows, pages, links, settings, state, now}) -> {creates, updates, writes, links, people, log}`；资料不完整就丢 `SyncStop(reason)`。

**规则表（每一行都有测试）：**

| 情况 | 结果 |
|---|---|
| 两边一样 | 只更新 base |
| 只有一边跟 base 不同（Topic、Posting Date、Project、Batch、三个日期、三个 by） | 写到另一边 |
| 两边都不同 | 比较新的赢；一样新用 Schedule；旧值进 log |
| 日期是 `start = end` | 当成那一天 |
| 是 7 天或以上的区间 | 当成中间那天所在的一整周：没有 Day，换到那一周，写回整齐的周一到周日 |
| 是 2 到 6 天的区间 | 用第一天，Notion 上的写法不动 |
| 带时间 | 只取日期，不改掉时间 |
| 被清空 | Schedule 清掉 Day，周不变，写回整周区间 |
| Shoot Date 被改 | 只搬那一条；两天的合拍都照 `settleDays` 重算 |
| 没取名 | 写 `Jan - Reels 3`，记在 base；Notion 改了名才带回来 |
| Project 是不认识的或空的；Batch 不是 `YYYY-MM` | 写回 Schedule 的值 |
| Others | 只从 Schedule 写到 Notion；比较三个 by 时不算 Others |
| Content Type | 只在新建时写 |
| Status | 有一个生产环节打勾 → Producing；全部 → Done Production；posting → Posted。Schedule 的勾没变就不写；只往前 |
| 在 Schedule 取消勾 | Status 还等于 base 才退，最低 Done Planning |
| Notion 改成 Posted，或从 Posted 改走 | posting 打勾，或拿掉 |
| 同一环节有两行 | 日期取最早到最晚，by 取合集；Notion 改日期或人时两行都改 |
| 没有那个环节，Notion 填了日期或人 | 加上那个环节，天数用默认；没填人就是 Specialist |
| 是 Reels，Notion 填了 Design Date 或 Design by | 不加环节，不改 Notion；本来就存着 Design 的旧内容照常同步 |
| 清空一个环节的日期和人 | 环节还在 |
| 整条内容在 Schedule 删掉 | page 丢垃圾桶，link 变 `trashed`；回来了就从垃圾桶拿回来 |
| 只删掉其中一个环节（包括 posting） | page 留着，清空那个环节的栏位 |
| page 不见了，单独去问是 `in_trash: true` | 任务存进 `saved_rows` 后删掉，照 `planDelete` 重算合拍 |
| page 不见了，单独去问是 404，或上层换了数据库 | link 变 `lost`，写明原因，不动 Schedule，不重建 |
| 一次超过 5 条在 Notion 被删 | 全部先不删，等有人选：删（`confirm-deletes`）、放回 Notion（`restore`）、晚点再说（不变） |
| 从 Notion 垃圾桶拿回来，或按 Restore | `saved_rows` 放回去，page 也拿回来 |
| Notion 丢垃圾桶的同时，Schedule 刚改过那一条 | 照样删，Restore 拿回来的是改过的版本 |
| 两页有同一个 Schedule ID | 只认 link 里的 page_id |
| 没有 link，但有一页带着这个 Schedule ID | 接上那一页，不新建 |
| `fresh` 的 page，栏位是空的或等于模板的值 | 用 Schedule 的值；不是空的就当成用户改的 |
| 0 行任务、栏位缺了或类型变了 | `SyncStop` |

- [ ] 照表写测试，每行一个，用上面查到的真实样本形状（含 `start = end`、人名后面带空格、`people` 空数组、没有标题的 page）。另加：同步两次，第二次什么都不写；`schedule-rules.js` 两份相同。
- [ ] 看它们失败，写规则，直到全过，提交。

### Task 5: 接 Notion 和跑一次同步

**Files:** Create `supabase/functions/notion-sync/notion.js`、`supabase/functions/notion-sync/run.js`、`tests/notion-client.test.mjs`、`tests/sync-run.test.mjs`、`tests/fake-notion.mjs`

**Interfaces（Produces）：**
- `makeNotion({key, fetch, sleep, now}) -> {schema, queryAll, members, createPage, updatePage, getPage, trashPage, restorePage, templateReady}`。固定 `Notion-Version: 2026-12-01`，`queryAll` 用 `filter_properties` 只拿需要的栏位，读完所有分页。
- `runSync({db, notion, now, dry, budgetMs = 100000}) -> {created, updated, pulled, problems, plan}`；`db = {lock, unlock, tasks, settings, links, state, saveTasks, saveLinks, savePeople, saveState, addLog}`。

- [ ] 假的 Notion（`fake-notion.mjs`）会：分页、每秒超过 3 次就回 429 加 `Retry-After`、延迟套模板并把空栏位盖上去、人员只回编号和名字。先写测试：
  - 429 和 529 照 `Retry-After` 等；5xx 最多再试 3 次；401 / 403 马上停并写明原因。
  - 分页第二页失败 → 整次停，什么都没写。
  - 建 16 页：每页只有一页；模板晚到，最后的值仍然是 Schedule 的。
  - 建到一半断掉 → 下一次接着做，没有重复。
  - 时间到了就停，下一次做完剩下的。
  - 一条失败不影响其他条，错误写在那条 link 上。
  - 写回 Schedule 前那一行的 `updated_at` 变了 → 跳过，下次再算。只写改过的栏位。
  - 任务 1,200 行 → 全部读到。
  - 数据库整个没权限（每页都 404）→ 一条都不删，写明原因。
  - 删到一半断掉 → `saved_rows` 已经存好，下一次接着做，不会丢。
  - `dry` → 两边都没有写入，回传清单。
  - 钥匙不会出现在错误信息里。
- [ ] 看它们失败，实现，直到全过，提交。

### Task 6: 云端函数的门口

**Files:** Create `supabase/functions/notion-sync/index.ts`、`supabase/functions/notion-sync/deno.json`、`supabase/ops/notion-cron.sql`、`tests/function-door.test.mjs`

**Interfaces（Produces）：** `POST /functions/v1/notion-sync`，body `{action: 'run' | 'dry' | 'restore' | 'confirm-deletes', contentIds?}` → `{ok, busy?, created, updated, pulled, problems}`。`verify_jwt` 关掉，函数自己查：定时器带暗号；网页带登录凭证，再对 `sm_allowed_users`。钥匙名 `NOTION_KEY`，放在 Supabase Secrets。

- [ ] 测试（本地 Deno 起函数，接假的 Notion 和假的数据库）：没登录 401；viewer 403；editor 能 `run`、不能 `dry`；暗号错 401；正在跑回 `busy`；`enabled` 是 false 时定时器什么都不做；只接受正式网址和本地网址的跨站请求。
- [ ] 实现，直到全过，提交。

### Task 7: 网页的画面

**Files:** Modify `js/app.js`、`js/editor.js`、`js/schedule-rules.js`、`css/app.css`、`index.html`、`tests/page-wiring.test.js`、`tests/schedule-rules.test.js`

**Interfaces:** Consumes Task 2、3、6。Produces `SR.postTooEarly(rows) -> stage | ''`、`loadAll(table)`。

- [ ] 测试：`postTooEarly` 只看还没完成的环节；两边都有 Day 就比日子，不然比周，同一周不算；`loadAll` 每次拿 1000 行直到拿完（现在的 `select('*')` 超过 1000 行会无声地少拿）。
- [ ] 先做新的顶部（spec 5.9 第 13 条），`tests/page-wiring.test.js` 加：Settings、Feedback、Dark mode、Sign out、选周、Card fields、Generate a month 都还打得开；Feedback 的未读数字留在头像上。提交。
- [ ] 照同意了的设计图做：Notion 一组、`Sync now`、`Open in Notion`、停掉的提示（最后成功超过 30 分钟才出现）、红字、`Others`、删除的提问、先看内容再 `Restore`、批量删除的清单、Notion projects 的 link（名字由同步带回来，还没有就写 `Notion page`）。改 link 的 ✓ 走 `commitMeta`，只改那个品牌的 link，不带上 Settings 里其他还没存的。Restore 和"这里也删"走 `commit`，可以 Undo。viewer 看得到状态，没有按钮。
- [ ] 没装同步的时候（表不存在）网页照常用，Notion 一组写 `Not connected yet`。
- [ ] 预览里用假的同步跑一遍：桌面、375px、键盘、`busy`、失败。提交。

### Task 8: 第一次配对的清单

**Files:** Create `.superpowers/sdd/2026-12-22-notion-sync/pairing/`（只在本机，不进仓库）

- [ ] 只读地拿现在的 Schedule 和 Notion 资料，算出候选：同品牌，posting 日期越近越前，名字只做参考。拿不准的预设"不配"。
- [ ] 做成一个本地网页，五步：配对 → 合并拆开的内容 → 单独的拍摄卡服务哪几条 → 只在 Notion 而且还没发的，加进来还是不管 → 会被盖掉的旧值。每条都能改，选好存成一个文件。**这时什么都还没写到两边。**
- [ ] 用户先看一遍，熟悉画面、挑出规则没想到的情况。真正的选择在上线那天用最新资料做；已经选过、两边都没变的自动带过去。

### Task 9: 在 Notion 的测试副本上跑

需要用户做三件事（到时一步一步写清楚）：
1. 在 Notion 把 Content Calendar 复制一份，名字叫 `Content Calendar (test)`。
2. 建一个 Notion connection，能力选 Read、Update、Insert content，用户资料选"including email addresses"（Profile 只靠它认出登入的人，没有手选；email 不存）。
3. 只把它加到测试副本和 Projects，**先不加到真的 Content Calendar**。钥匙复制后，按一个按钮存进这台 Mac 的私人资料夹（仓库以外），不贴进对话。

- [x] 在测试副本新增 9 个栏位：Shoot Date、Edit Date、Design Date、Shoot by、Edit by、Design by、Others、Batch、Schedule ID。现有的不动。先列清单，用户说可以才做。
- [x] （人名的部分除外，等关掉通知）本地函数加 PGlite 加测试副本，跑：新建 16 条、套模板、访客写进 by 栏位、改名、两边改四种日期、把整周的长条拖到别天、改人、Others、Posted、两边各删一条再拿回来、复制 page、模板套用期间改栏位、连跑两次没有多余写入。
- [ ] 看清楚：同步写进人员栏位时，Notion 会不会给每个人发"被指派"的通知。2026-12-23 改用 Notion 的安静模式（`notifications.mode: silent`），不必关栏位的通知；真的 Notion 收这个选项，还要请用户看收件匣确认真的没有通知。
- [ ] 请用户打开模板里的 Assign to Production 按钮，看它用到哪些栏位；用到旧栏位就一起改成新的。
- [x] 量一量新建一页以后，模板多久才套好。慢过 5 分钟的话，模板自己的标题（`Mth - Reels - Topic`）可能盖掉真的名字，要先修。
- [x] 把下面上线清单的 6–11 在测试副本上排练一次，包括 `start.sql`、`dry`、`undo.sql` 和关掉同步。
- [x] 看 Notion 有没有给 Guest 的 email（`/users/编号`），Yiwen 和用户都是 Guest，Profile 靠它认人。
- [x] 跟假的 Notion 行为不同的地方，先补测试再修。（没有发现）

**2026-12-23 在副本上的结果：**
- 第一次同步：43 条内容，36 条配上现有的 page、7 条新建，33 秒写完，跟 `dry` 的清单一样；第二次什么都没写。前后比对全部 page：不属于同步的栏位没有变。`undo.sql` 之后 Schedule 跟写入前完全一样。
- 模板不到 1 秒就套好，人在这时改的名字和日期都留住。日期里的钟点，Schedule 换天以后还在。
- 从 Notion 的垃圾桶拿回来，要等满一分钟后的下一次同步才回到 Schedule（刻意的）。一次丢 7 页会先问，一张卡都不删。
- Guest 的 email 拿得到。但是现在两个 Schedule 登入用的 email 都不是 Notion 上的那个，Profile 会写 Not found：改成自己按 Link Notion（见 Profile 的 spec）。
- 加了 Project，也会看到 project 里面的 page 和数据库，包括四个 project 里的 `Acc & Pass`。同步不读它们，但是钥匙看得到。用户 2026-12-23 决定照这样用，不找 owner 挡；真的 Content Calendar 也用同一个 connection。
- 平常写进人名时，Notion 真的会发通知（用户在 Inbox 看到了）。安静模式有没有真的安静，还要写一次人名才知道。
- 还没试：`notion-cron.sql`（要真的 Supabase）、by 栏位写两个人以上、安静模式写人名。

### Task 10: 总检查

- [x] 全部测试；一位新的审阅者看整个分支（spec、本计划、Review Focus），重要的问题修好再测。
- [x] 更新 spec 和下面的上线清单，提交。
- [ ] 用户在本地试，按改动清单一条一条看。

## 上线那天才做（跟第 2、4、5 份一起，要用户明确说可以）

次序不能换。旧网页一次存整行，睡着的旧分页会把 Notion 刚改的内容写回旧的，所以**新网页先上、大家重新打开，才开同步**。工具在 `.superpowers/sdd/2026-12-22-notion-sync/pairing/`（只在这台 Mac，上线前不删）。Task 9 先在测试副本上把 6–12 整套排练一次。

**做到哪里了（2026-12-23）：** 用户说"OK，上线"，傍晚看过试算的清单，说"可以，开始"。1–3、5–12 做完，21 提前做了。
- 正式的 Content Calendar 有 9 个新栏位，原有的 16 个没变。配上 38 页；第一次同步（安静模式）改了 38 页 Notion、17 条 Schedule 的内容，没有错误；第二次什么都没写。111 张卡变 110 张（EP 1–4 的拍摄合成同一天）。
- **用户说不理的 5 条旧内容**：`sm_notion_links` 里有它们，但没有 `page_id`，`synced_at` 写 2099 年。同步以为刚刚才要求建页，所以永远不建（`tests/sync-rules.test.mjs` 有一条守着）。哪天要给它们建页：删掉那一行就好。
- 同步前的样子：Schedule 在 `sm_backup.tasks`，Notion 在 `.superpowers/backup-before-launch/`（只在这台 Mac），改过的每一项在 `sm_notion_log`（90 天）。
- 还没做：4（用户说做了）、13–20、22–25。

**函数怎样部署：** Supabase 上只有一个 `index.ts`，它从 GitHub 的一个固定 commit 载入 `supabase/functions/<名字>/door.js`，所以跑的跟测过的一字不差。改了函数的代码：先推上 GitHub，再用新的 commit 编号重新部署，不然跑的还是旧的。

**A. 数据库和网页**
1. 记下上线前每周的天数和完成数。照次序套用 `20261222`、`20261223`、`20261224`、`20261225`、`20261226` 五份 migrations，跑 `supabase/tests/` 的 SQL 测试（`base.sql` 不要跑），每份 Expected：`ALL PASS`；`get_advisors` 没有新警告（`sm_notion_gone` 会有一条 "RLS enabled, no policy" 的提示，是故意的：谁都不能读，只有同步可以）。同步是关的。从这一步起，任何一张被删的卡片，数据库都自己留最后一版 30 天。
2. 部署函数 `reminders`，**JWT 检查要关**（`verify_jwt: false`，函数自己检查是谁）。没登录地问一次，Expected：401，内容是 `Sign in first`。接着跑 `supabase/ops/reminders-cron.sql`：网页一上线，手机就可以打开提醒，闹钟要先在。没有手机打开时它什么都不做。
3. 推新网页（`main`）。这时 Settings 的 Notion 一组写 `Not connected yet`，其他照常用。跟第 1 步的数字对一遍。换一个颜色，重新打开，颜色还在。
4. 两位使用者把开着的 Schedule 分页（电脑和手机）全部关掉重开。看到新的样子才算。

**B. 接上 Notion**

5. connection 已经看得到真的 Content Calendar 和 Projects，不必再加。用户把钥匙贴进 Supabase 的 Secrets 页，名字叫 `NOTION_KEY`。
6. 用户同意后，在真的 Content Calendar 新增 9 个栏位。Shoot by、Edit by、Design by 是人员栏位，**人数选"没有上限"**。通知不用关：第一次同步用安静模式。
7. 部署函数 `notion-sync`，**JWT 检查要关**（`verify_jwt: false`，定时器没有登录；函数自己检查是谁）。没登录地问一次，Expected：401，内容是 `Sign in first`。

**C. 配对和第一次同步（大约半小时，这段时间谁都不改 Schedule 和 Content Calendar）**

8. 重新读两边：`read.sql` 的答案存成 `schedule.json`，Notion 的全部 page 存成 `notion.json`，`node data.mjs`。打开配对页，上次选过、两边都没变的已经带过来；用户选完剩下的，按"存成文件"。
9. `node start.mjs <存出来的文件>`，得到 `start.sql` 和 `undo.sql`。用户看过总结、说可以，才跑 `start.sql`。它先存一份全部任务的副本，再写合并、拍摄卡、加进来的 page 和配对，也写好要同步哪个 Content Calendar。整份成功或整份不动；读资料以后有人改过，它会拒绝，回到第 8 步。同步还是关的。
10. 跑 `dry`，把"会建几页、会改什么"列给用户看。不对就跑 `undo.sql`，回到第 8 步。
11. 用户同意后，把 `enabled` 改成 true，用 admin 的登入手动跑第一次，带 `{"action":"run","quiet":true}`（安静模式：被写进 by 栏位的人不会收到通知），`left` 不是 0 就再跑，再跑第二次。Expected：第二次什么都没写。用户在 Notion 和 Schedule 各看几条。
12. 跑 `supabase/ops/notion-cron.sql`，看两次自动同步都没有问题。告诉大家可以改了。之后的同步照平常，写进谁的名字，Notion 就通知谁。

**D. 之后**

13. 用户同意后，把 Production Date 和 Production Team 从视图和 page 上藏起来。两周后没问题、用户点头，先存一份旧的值，再删。第 9 步的副本（`sm_backup`）那时也一起问。

**E. 手机提醒（跟 B、C 无关，A 之后随时可以做）**

14. 登录，按 `Show my code`，用另一个浏览器真的登录一次。不行的话，用 Google 登录的 Android 不受影响，iPhone 要先修好。
15. 在一台真的 iPhone 上照 app 里的 5 步做，按 `Send one now`。写到一半时点通知，写的东西要还在。
16. 在 Settings 选一个快到的时间，看有没有准时收到，10 分钟后不会再来一次。
17. 交一条测试反馈，看 admin 的手机有没有响。测试反馈要删，先问用户。

**F. Link Notion、People、Link Claude（A 之后，请 Yiwen 用之前）**

设定都由用户在网页上按，钥匙由用户自己贴，我不经手。

18. Supabase → Authentication → URL Configuration：Redirect URLs 里要有 Schedule 的网址和同一个网址加 `claude.html`。少了后面那个，在 Allow 那一页登入 Google 以后会回到首页。
19. Link Notion：用户在自己当 owner 的 workspace 建一个 Notion 的 OAuth integration（要能读用户资料和 email，callback 填 `https://annzpzubmtrzmejgbqjk.supabase.co/auth/v1/callback`），把 ID 和 secret 贴进 Supabase → Sign In / Providers → Notion，再打开 Manual linking。
20. 用户在 Profile 按 Link Notion。Expected：回来写 `Notion is linked.`，还是用 Google 的 email 登入。看清楚三件事：登入资料里 Notion 的编号跟名单上的编号是不是同一个；Yiwen 只是 Guest，能不能按 Allow；在 Notion 按 Cancel 回来，没有被登出。编号对不上就改 `whoLinked`，不要叫人自己选。
21. 部署函数 `mcp`，**JWT 检查要关**（`verify_jwt: false`，函数自己检查是谁）。没登录地问一次，Expected：401，带着 `resource_metadata` 的网址；打开那个网址，Expected：200，`resource` 跟函数的网址一字不差。
22. Supabase → Authentication → OAuth Server：打开，authorization path 指向 `claude.html`（看清楚组出来的完整网址对不对，Site URL 本身已经带着一段路径），打开 Allow dynamic registration。
23. 用户（admin）在 Profile 按 Link Claude → Add → Connect → Allow。Expected：回到 Claude，Profile 写 Connected。先问"这个星期有什么"，跟网页对一遍；再试加一条、改一条、打勾、取消打勾，每一样都到网页和 Notion 上看。试的那条要删，先问用户。
24. 同一个 Claude 不要断线，用户在 Profile 按 Unlink Claude，再按 Link Claude 重新接。Expected：接好后能用；数据库的 `sm_current_role()` 认得新的登入（它看 `auth.sessions` 里那次登入的时间，要晚过 `asked_at`）。如果刚接好就一直说没有权限，先看 Claude 的登入里有没有 `session_id`，再看那一行的 `created_at`。
24. 用另一个账号申请。Expected：批准前 Claude 只回答还在等批准；admin 有红点；批准后不用重接就能用；Turn off 以后马上不能用。接着在 Claude Duet 里问同一个问题。
25. 等登入过期一次（大约一小时）再问，Claude 应该自己续上，不用重按 Allow。

**退回去的办法：** Claude 出问题，在 People 把那个人的 Claude 关掉，或在 Supabase 关掉 OAuth Server，Schedule 照常用。

**同步退回去的办法：** 把 `enabled` 改成 false，同步马上停，两边的资料都留在原地。第一次同步之前还可以跑 `undo.sql`，Schedule 完全回到写入前；有人改过以后它会拒绝，免得盖掉别人的工作。
