# 地基施工计划（共 5 份计划中的第 2 份）

> **2026-12-22 更新：** 合拍组（`shoot_group`）和单一外包名字（`assignee`）已经被 `2026-12-22-redesign.md` 取代。这份只剩 Task 6 的上线步骤还有用。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给 Schedule 打好后面 Notion 同步、日历和提醒要用的地基：
- 设计 / 拍摄 / 剪辑可以选填"哪天做"；
- 拍摄可以外包；
- 外包时记下是谁；
- 几条内容可以并成一场合拍；
- Settings 多两项：Specialist 名字，以及每个品牌对应的 Notion Project。

**Architecture:**
- 数据库：`sm_tasks` 只加三列，分别存"哪天做"、外包的人名和合拍组 id。
- 纯规则放进新文件 `js/schedule-rules.js`（在页面里是 `window.ScheduleRules`，主脚本里简称 `SR`），用 Node 测：
  - 数据行和任务之间怎么转换；
  - 合拍组怎么共用字段、怎么拆、怎么并成一张卡。
- `index.html` 只做接线：
  - 编辑框多三处（Day、外包名字、Shot with）；
  - 卡片多两种小标签和 "+N"；
  - Settings 多两项；
  - 所有会改到合拍组的写入（打勾、拖动、保存、删除），都先经过同一个 `groupWrites` 再写。

**Tech Stack:**
- 原生 JS，不需要构建；
- supabase-js（页面已经载入）；
- Supabase Postgres；
- Node 25 自带的 `node:test`。

**Spec:** `docs/superpowers/specs/2026-12-20-notion-sync-calendar-reminders-design.md`，主要是这几节：
- §5.1（Schedule 的数据改动）
- §5.7（合拍）
- §5.2 第一张表的 "by" 字段说明
- §8 第 2 步
- 附录里合拍的建议做法

## Global Constraints

- 只加不删：`sm_tasks` 只新增 `work_date date`、`assignee text not null default ''`（不超过 100 字）、`shoot_group text` 三列。旧列、旧数据、权限规则都不动。
- Supabase 项目 `annzpzubmtrzmejgbqjk`。
- 能填"哪天做"的环节只有 `design`、`shoot`、`edit`。Pre-production 和 Posting 没有这一栏。
- Posting 永远是 Self。Shooting 现在可以选 Outsource。
- 工作量算法不变：每周把 `owner==='personal'`、而且不是 posting 的任务的 `days` 加起来。外包的不算，合拍也照常每集相加。
- Specialist 默认 `Yiwen`。Notion Project 的默认值：
  - `dc` → `16a7ce8e74e18000b10ecfddbe7e1655`
  - `2990` → `29c7ce8e74e1807198d0fb297f821fcd`
- 合拍组里大家共用的：`month`、`week`、`workDate`、`owner`、`assignee`，以及"拍完没有"（`shot`、`shotAt`）。每集各自的：`done`（Asset passed）、`doneAt`、`days`、`note`。
- 合拍的界面只多两样：编辑框里一行 "Shot with"，和卡片上的 "+N"。不加新按钮，不加说明文字，不加新弹窗。没有合拍时，这一行显示浅灰色的 "—"。
- 界面文字用英文，以下几处一字不差：
  - `Day`
  - `Shot with`
  - `Who? (optional)`
  - `Specialist`
  - `Notion`
  - `Notion Project link`
  - `Outsource`
  - `Work day`
  - `Outsourced to (name)`
- 这份计划不连接 Notion。"posting 来不及时卡片标红"放到第 3 份计划。
- 测试命令是 `node --test`，不带路径，也不安装任何依赖。
- 不改 `js/feedback.js` 和 `js/feedback-rules.js`。

## Review Focus

1. **同一组几集的状态对不上。** 旧网页只改了自己那一行，或者两个人同时在改。期望：页面不报错，也不把卡藏起来。只有在同一个格子里、而且都还没拍的成员才并成一张卡，其余照常一张一张画。Task 3 的 `collapse` 测试会覆盖。
2. **撤销一次合拍操作。** 在合拍卡上打勾（整组变成 Shot）后按 Undo，期望整组一起回到还没拍。Task 5 浏览器检查第 f 项。
3. **筛选只显示组里的一部分。** 例如组里有两个品牌，筛选只看 DC。期望：合拍卡只并起显示出来的那几集，"+N" 也按显示的算，不报错。Task 5 浏览器检查第 h 项。
4. **"哪天做"选在跨月的周。** 例如 2027-01-01 属于 Dec W4（28 Dec–3 Jan）。期望：任务搬到 Dec W4，Batch 不变。Task 4 浏览器检查第 b 项。
5. **各种样子的 Notion 链接。** 带横线的、带 `?pvs=` 的、带 `?v=` 视图 id 的。期望：取出的是 page id，不是视图 id。Task 2 的 `notionId` 测试会覆盖。

## 计划里新定的细节（请检查）

1. 外包时可以填对方的名字，也可以不填；自己做的不用填，名字就是 Settings 里的 Specialist。
2. 卡片上只有外包的卡显示名字（例如 "Ali"）。自己做的卡不写 "Yiwen"：只有一位 specialist，每张都写会很乱。名字标签可以在 Fields 里关掉。
3. 虚线规则改成：
   - Shooting 卡：只看这一环自己是不是外包；
   - Posting 卡：设计、拍摄、剪辑任何一个外包，就画虚线。

   现在的规则是"设计或剪辑外包，拍摄卡也画虚线"。所以上线后，外包剪辑但自己拍的内容，拍摄卡会从虚线变成实线。
4. "哪天做"在编辑框里叫 **Day**，放在 Week 下面，只在 Design / Shoot / Edit 出现。卡片上显示成 "Wed 16 Dec"。
5. 改了 Week 而 Day 不在那一周，Day 会自动清空。拖动卡片换周也会清空 Day，跟现在拖动 posting 卡会清空 posting 日期一样。
6. 拍完以后，单集卡的打勾只在 "Shot · asset pending" 和 "Asset passed" 之间切换，不会一下子把整组退回"还没拍"。要整组退回，就在编辑框把 Status 改成 To do。
7. 一条内容原本在别的合拍组里，被勾进这一组时，它就离开原来那组。原来那组如果只剩一集，那一集变回普通的拍摄。
8. Copy month：
   - 合拍组照样复制成新的一组；
   - Day 清空，因为换了月份，原来的日子已经对不上。

   Duplicate 出来的拷贝不在任何合拍组里。
9. Settings 的 Notion 栏可以直接贴整条 Notion 链接，系统会自动取出 page id。
10. 还没拍的时候，组里其他几集藏在同一张卡里。要单独改某一集的 Est. days 或 Note，先从那一集的其他卡（例如它的 Posting 卡）打开编辑框，再点 Stages 里 Shoot 那一行。

## File Structure

| 文件 | 新/改 | 负责什么 |
|---|---|---|
| `supabase/migrations/20261222_sm_tasks_foundation.sql` | 新 | 加三列、一条长度限制、一个索引。可以重复执行 |
| `supabase/tests/sm_tasks_foundation.sql` | 新 | 一整段 DO 块，检查新列和权限，最后 `raise exception 'ALL PASS'`，所以测试写的东西都会撤回 |
| `js/schedule-rules.js` | 新 | 纯函数：数据行转换、整理任务、名字、日子、Notion id、Settings 默认值、合拍组规则 |
| `tests/schedule-rules.test.js` | 新 | 上面这些纯函数的测试 |
| `tests/page-wiring.test.js` | 改 | 加两条：脚本载入顺序、Settings 读入时一定补默认值 |
| `index.html` | 改 | 载入脚本、编辑框、卡片、合拍卡、Settings、各处写入 |

---

### Task 1: 数据库加三列

**Files:**
- Create: `supabase/migrations/20261222_sm_tasks_foundation.sql`
- Create: `supabase/tests/sm_tasks_foundation.sql`

**Interfaces:**
- Produces（给后面所有 Task 用）：`sm_tasks.work_date`（date，可空）、`sm_tasks.assignee`（text，不可空，默认 `''`，不超过 100 字）、`sm_tasks.shoot_group`（text，可空）。

- [ ] **Step 1: 写测试 `supabase/tests/sm_tasks_foundation.sql`**

写法照 `supabase/tests/sm_feedback_rls.sql`：
- 在块里临时把用户加进 `sm_allowed_users`：
  - `fdt-editor@example.test`（editor）
  - `fdt-viewer@example.test`（viewer）
- 用 `set_config('request.jwt.claims', …, true)` 加上 `set local role authenticated` 扮演他们，每段之后 `reset role`。
- 每项检查失败就 `raise exception 'FAIL Tn: …'`，最后 `raise exception 'ALL PASS'`。

检查项：
- T1：三列存在。
  - `work_date` 的类型是 date，可空；
  - `assignee` 是 text，不可空，默认值包含 `''`；
  - `shoot_group` 是 text，可空。
- T2：editor 插入一行 `id='fdt-1'`，带 `work_date='2026-12-23'`、`assignee='Ali'`、`shoot_group='g_test'`。读回来三个值都一样。
- T3：editor 把 `assignee` 改成 101 个字，期望报 check_violation（`23514`）。
- T4：viewer 更新 `fdt-1` 的 `work_date`，影响 0 行；读回来仍是 `2026-12-23`。
- T5：不在名单里的 `fdt-stranger@example.test` 读 `fdt-1`，得到 0 行。

- [ ] **Step 2: 用 Supabase MCP 的 `execute_sql` 跑测试，确认失败**

Expected：报错里有 `column "work_date" … does not exist`（`42703`）。

- [ ] **Step 3: 写 `supabase/migrations/20261222_sm_tasks_foundation.sql`**

```sql
alter table public.sm_tasks add column if not exists work_date date;
alter table public.sm_tasks add column if not exists assignee text not null default '';
alter table public.sm_tasks add column if not exists shoot_group text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'sm_tasks_assignee_len') then
    alter table public.sm_tasks add constraint sm_tasks_assignee_len check (char_length(assignee) <= 100);
  end if;
end $$;
create index if not exists sm_tasks_shoot_group on public.sm_tasks (shoot_group) where shoot_group is not null;
```

- [ ] **Step 4: 用 `apply_migration`（name `sm_tasks_foundation`）把这份改动套用到正式数据库**

这一步会直接改正式数据库，但只是新增，旧的网页不会读到这三列，照常运作。

- [ ] **Step 5: 再跑测试**

Expected：`P0001: ALL PASS`。

再跑一次 `select count(*) from sm_tasks where id like 'fdt-%'`，Expected：`0`。

`get_advisors`（security）的结果跟加列之前一样，没有多出新的警告。

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261222_sm_tasks_foundation.sql supabase/tests/sm_tasks_foundation.sql
git commit -m "Foundation: work day, outsourced name and shoot group columns"
```

---

### Task 2: 规则（上）：数据行、名字、日子、Notion、Settings

**Files:**
- Create: `js/schedule-rules.js`
- Create: `tests/schedule-rules.test.js`

**Interfaces:**
- Consumes：Task 1 的三列。
- Produces：下面这些函数，在页面里通过 `window.ScheduleRules` 使用。文件外壳照 `js/feedback-rules.js` 的 UMD 写法：Node 里是 `module.exports`，浏览器里是 `root.ScheduleRules`。
  - 常量：
    - `WORK_DAY_STAGES = ['design','shoot','edit']`
    - `SHARED_GROUP_FIELDS = ['month','week','workDate','owner','assignee']`
    - `DEFAULT_SPECIALIST = 'Yiwen'`
    - `DEFAULT_NOTION = { dc: '16a7ce8e74e18000b10ecfddbe7e1655', '2990': '29c7ce8e74e1807198d0fb297f821fcd' }`
    - `MAX_NAME = 100`
  - 任务对象在现有字段（`id,cid,month,week,stage,brand,item,title,owner,days,cycle,date,note,done,shot,doneAt,shotAt`）之外，新增三个字段：`workDate`（`''` 或 `YYYY-MM-DD`）、`assignee`（字符串）、`shootGroup`（`''` 或 id）。
  - `rowToTask(r) -> Task`：照搬 `index.html` 里现在的 `rowToTask`，再加上 `workDate: r.work_date||''`、`assignee: r.assignee||''`、`shootGroup: r.shoot_group||''`。
  - `taskToRow(t, {shotCols, now}) -> Row`：照搬现在的 `taskToRow`。`shotCols` 代替原来的全局 `hasShotCol`；`updated_at` 用 `now`，没传就用当下时间。再加上 `work_date: t.workDate||null`、`assignee: t.assignee||''`、`shoot_group: t.shootGroup||null`。
  - `normTask(t) -> Task`：返回整理过的拷贝，不改原对象。
  - `whoLabel(t, specialist) -> string`
  - `knownNames(tasks) -> string[]`
  - `workDayLabel(ds) -> string`
  - `notionId(s) -> string`
  - `withDefaults(settings) -> settings`

- [ ] **Step 1: 写测试 `tests/schedule-rules.test.js`（这一 Task 的部分）**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/schedule-rules.js');

const row = { id: 't1', content_id: 'c1', month: '2026-12', week: 3, stage: 'shoot', brand: 'dc', item: 'Reels 1', title: 'Ep 1',
  owner: 'outsource', days: 0, cycle: '2026-12', post_date: '2027-01-05', note: '', done: false, shot: true,
  shot_at: '2026-12-22T01:00:00Z', done_at: null, work_date: '2026-12-23', assignee: 'Ali', shoot_group: 'g1' };
const task = o => ({ ...R.rowToTask(row), ...o });

test('a row becomes a task with its day, name and shoot group', () => {
  const t = R.rowToTask(row);
  assert.equal(t.workDate, '2026-12-23'); assert.equal(t.assignee, 'Ali'); assert.equal(t.shootGroup, 'g1');
  assert.equal(t.cid, 'c1'); assert.equal(t.date, '2027-01-05'); assert.equal(t.shot, true); assert.equal(t.shotAt, '2026-12-22T01:00:00Z');
});
test('a row from before the new columns reads them as empty', () => {
  const t = R.rowToTask({ ...row, work_date: null, assignee: undefined, shoot_group: null });
  assert.equal(t.workDate, ''); assert.equal(t.assignee, ''); assert.equal(t.shootGroup, '');
});
test('a task becomes a row with the new columns; empty ones are null', () => {
  const r = R.taskToRow(R.rowToTask(row), { shotCols: true, now: 'N' });
  assert.equal(r.work_date, '2026-12-23'); assert.equal(r.assignee, 'Ali'); assert.equal(r.shoot_group, 'g1');
  assert.equal(r.updated_at, 'N'); assert.equal(r.shot_at, '2026-12-22T01:00:00Z'); assert.equal(r.post_date, '2027-01-05');
  const e = R.taskToRow(task({ workDate: '', assignee: '', shootGroup: '' }), { shotCols: false, now: 'N' });
  assert.equal(e.work_date, null); assert.equal(e.assignee, ''); assert.equal(e.shoot_group, null); assert.equal('shot' in e, false);
});
test('Posting is always Self, with no day and no name', () => {
  const t = R.normTask(task({ stage: 'post', owner: 'outsource', assignee: 'Ali', workDate: '2026-12-23', shootGroup: 'g1' }));
  assert.deepEqual([t.owner, t.assignee, t.workDate, t.shootGroup], ['personal', '', '', '']);
});
test('only Design, Shoot and Edit keep a day', () => {
  for (const s of ['design', 'shoot', 'edit']) assert.equal(R.normTask(task({ stage: s })).workDate, '2026-12-23');
  assert.equal(R.normTask(task({ stage: 'pre' })).workDate, '');
});
test('a name is kept only when outsourced, trimmed and cut to 100 characters', () => {
  assert.equal(R.normTask(task({ assignee: '  Ali  ' })).assignee, 'Ali');
  assert.equal(R.normTask(task({ owner: 'personal' })).assignee, '');
  assert.equal(R.normTask(task({ assignee: 'x'.repeat(130) })).assignee.length, 100);
});
test('only Shooting keeps a shoot group', () => {
  assert.equal(R.normTask(task({})).shootGroup, 'g1');
  assert.equal(R.normTask(task({ stage: 'edit' })).shootGroup, '');
});
test('normTask does not change the task it is given', () => {
  const t = task({ stage: 'post' }); R.normTask(t); assert.equal(t.owner, 'outsource');
});
test('who does it: the Specialist, the outsourced name, or Outsource; Posting shows nothing', () => {
  assert.equal(R.whoLabel(task({ owner: 'personal' }), 'Mei'), 'Mei');
  assert.equal(R.whoLabel(task({ owner: 'personal' }), ''), 'Yiwen');
  assert.equal(R.whoLabel(task({}), 'Mei'), 'Ali');
  assert.equal(R.whoLabel(task({ assignee: '' }), 'Mei'), 'Outsource');
  assert.equal(R.whoLabel(task({ stage: 'post' }), 'Mei'), '');
});
test('known names are the outsourced names already used, once each, A to Z', () => {
  const ts = [task({ assignee: 'ben' }), task({ assignee: 'Ali' }), task({ assignee: ' Ali ' }), task({ assignee: '' })];
  assert.deepEqual(R.knownNames(ts), ['Ali', 'ben']);
});
test('a work day reads as weekday, day and month', () => {
  assert.equal(R.workDayLabel('2026-12-16'), 'Wed 16 Dec');
  assert.equal(R.workDayLabel('2027-01-01'), 'Fri 1 Jan');
  assert.equal(R.workDayLabel(''), '');
});
test('the Notion page id comes out of links and ids, never the view id', () => {
  const id = '29c7ce8e74e1807198d0fb297f821fcd';
  assert.equal(R.notionId('https://www.notion.so/ws/2990-s-29c7ce8e74e1807198d0fb297f821fcd?pvs=4'), id);
  assert.equal(R.notionId('29c7ce8e-74e1-8071-98d0-fb297f821fcd'), id);
  assert.equal(R.notionId('29C7CE8E74E1807198D0FB297F821FCD'), id);
  assert.equal(R.notionId('https://app.notion.com/p/2737ce8e74e1808d975ae0f002a8adf5?v=3f47ce8e74e1803886a5000c3369eca2'), '2737ce8e74e1808d975ae0f002a8adf5');
  assert.equal(R.notionId('https://www.notion.so/ws/Cafe-29c7ce8e74e1807198d0fb297f821fcd'), id);
  assert.equal(R.notionId('hello'), ''); assert.equal(R.notionId(''), '');
});
test('settings get the Specialist and the two known Notion projects, once', () => {
  const s = R.withDefaults({ brands: [{ id: 'dc' }, { id: '2990', notion: '' }, { id: 'b1' }], workDays: 5 });
  assert.equal(s.specialist, 'Yiwen'); assert.equal(s.workDays, 5);
  assert.equal(s.brands[0].notion, '16a7ce8e74e18000b10ecfddbe7e1655');
  assert.equal(s.brands[1].notion, '');
  assert.equal('notion' in s.brands[2], false);
  assert.equal(R.withDefaults({ brands: [], specialist: '  Mei ' }).specialist, 'Mei');
});
```

- [ ] **Step 2: 跑 `node --test`，确认失败**

Expected：`schedule-rules.test.js` 报 `Cannot find module '../js/schedule-rules.js'`。Feedback 原有的 16 条照样通过。

- [ ] **Step 3: 写 `js/schedule-rules.js`，实现上面 Interfaces 里的函数**

- `notionId`：
  1. 先去掉第一个 `?` 或 `#` 之后的全部，以及结尾的 `/`；
  2. 再去掉所有 `-`；
  3. 取**结尾**的 32 个十六进制字符（`/[0-9a-f]{32}$/i`），转成小写；结尾不是就返回 `''`。

  一定要取结尾：page 名里的字母也可能是十六进制（例如 `Cafe-29c7…`），从前面找会取错。
- `withDefaults`：
  - 只在 brand 对象**没有** `notion` 这个键时才补默认值。`notion: ''` 表示用户自己清空了，要保留。
  - `specialist` 去掉首尾空白后是空的，就补 `Yiwen`。
- `workDayLabel` 用 `toLocaleString('en', { weekday: 'short' })` 和 `{ month: 'short' }`。

- [ ] **Step 4: 跑 `node --test`**

Expected：全部通过，16 条旧的加 13 条新的，共 29 条。

- [ ] **Step 5: Commit**

```bash
git add js/schedule-rules.js tests/schedule-rules.test.js
git commit -m "Foundation rules: row mapping, names, work day, Notion id, settings defaults"
```

---

### Task 3: 规则（下）：合拍组

**Files:**
- Modify: `js/schedule-rules.js`
- Modify: `tests/schedule-rules.test.js`

**Interfaces:**
- Consumes：Task 2 的任务字段和 `SHARED_GROUP_FIELDS`。
- Produces（都是纯函数，不改传进来的对象）：
  - `isShot(t) -> boolean`：`!!(t.shot || t.done)`。
  - `groupMembers(t, tasks) -> Task[]`：
    - `t` 排第一，后面是 `tasks` 里 `stage==='shoot'`、`shootGroup` 跟 `t` 相同（而且不是空的）、`id` 不同的任务；
    - `t` 没有组时，返回 `[t]`。
  - `spread(next, tasks) -> Task[]`：`next` 是刚改好的一个成员。返回组里其他成员的新版本，只返回真的变了的。
    - 每个成员都拷贝 `SHARED_GROUP_FIELDS`；
    - `next` 已经拍了、某成员还没拍：那个成员 `shot=true`，`shotAt=next.shotAt||''`；
    - `next` 还没拍、某成员已经拍了：那个成员变成 `{done:false, shot:false, doneAt:'', shotAt:''}`。
  - `applyShotWith(self, picked, tasks, newId) -> {self, writes}`：
    - 参数：`self` 是要保存的拍摄任务（共用字段已经是最终值）；`picked` 是编辑框里勾上的其他任务 id 列表；`newId` 是 `self` 原本没有组时要用的新组 id。
    - `picked` 是空的：`self.shootGroup=''`，原来组里的其他成员也全部清空。
    - `picked` 不是空的：
      - 组 id = 原来的组 id，没有就用 `newId`；
      - 勾上的成员加入这个组，拿到 `self` 的共用字段和"拍完没有"；
      - 原来组里但没勾的成员清空；
      - 勾上的成员如果来自别的组，而那个组因此只剩一个成员，就把剩下那一个也清空。
    - `writes` 里不包括 `self`，同一个 id 只出现一次，没变的不放进去。
  - `leaveOnDelete(ids, tasks) -> Task[]`：删掉 `ids` 之后，哪个组只剩一个成员，就返回那个成员清空组之后的版本。
  - `groupLead(members) -> Task`：排第一的那集。先比 posting 日期（`date`，没有日期的排后面），再比 `title||item`，最后比 `id`。
  - `collapse(list) -> {t, members}[]`：`list` 是一个格子里某个环节的卡，已经筛选、排好序。
    - 同一个 `shootGroup`、而且在 `list` 里都还没拍的成员，有两个以上时并成一项：`t` 是 `groupLead`，`members` 以 lead 开头，这一项放在组里最早出现的位置；
    - 其他每张卡各一项，`members: null`。
  - `candidates(self, tasks, brand) -> {id, name, date, checked}[]`：Shot with 清单。
    - 列出 `stage==='shoot'`、`id` 不同、`cid` 也不同的任务，而且要么还没拍，要么已经在 `self` 这一组；
    - 排序：`brand` 相同的排前面，再按 posting 日期（没有日期的排后面），再按名字；
    - `name` 是 `title||item`；`checked` 表示已经在这一组。
  - `groupTick(t, tasks) -> 's' | 1 | null`：只处理"在组里（组里至少还有另一个成员）而且已经拍了"的拍摄任务：`done` 是 true 返回 `'s'`，否则返回 `1`。其他情况返回 `null`，页面就照原来的 `nextState` 走。

- [ ] **Step 1: 在 `tests/schedule-rules.test.js` 末尾加测试**

```js
const sh = (id, o) => ({ id, cid: 'c' + id, stage: 'shoot', brand: 'dc', item: 'Reels 1', title: id, month: '2026-12', week: 3,
  owner: 'personal', assignee: '', workDate: '', days: 0.5, date: '', note: '', done: false, shot: false, doneAt: '', shotAt: '', shootGroup: '', ...o });
const ids = l => l.map(x => x.id).sort();

test('spread copies week, day and Done by to the other members only', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1', days: 1, note: 'n' }), C = sh('C');
  const out = R.spread({ ...A, week: 4, workDate: '2026-12-29', owner: 'outsource', assignee: 'Ali' }, [A, B, C]);
  assert.deepEqual(ids(out), ['B']);
  assert.deepEqual([out[0].week, out[0].workDate, out[0].owner, out[0].assignee, out[0].days, out[0].note], [4, '2026-12-29', 'outsource', 'Ali', 1, 'n']);
});
test('shot spreads with the same time; asset passed does not', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' });
  const [b] = R.spread({ ...A, shot: true, shotAt: 'T1' }, [A, B]);
  assert.deepEqual([b.shot, b.shotAt, b.done], [true, 'T1', false]);
  const A2 = sh('A', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), B2 = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1' });
  assert.deepEqual(R.spread({ ...A2, done: true, doneAt: 'T2' }, [A2, B2]), []);
});
test('back to to-shoot takes the whole group back, asset passed included', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1', done: true, doneAt: 'T2' });
  const [b] = R.spread({ ...A, shot: false, shotAt: '' }, [A, B]);
  assert.deepEqual([b.done, b.shot, b.doneAt, b.shotAt], [false, false, '', '']);
});
test('a task with no group spreads nothing', () => {
  assert.deepEqual(R.spread(sh('A', { week: 4 }), [sh('A'), sh('B')]), []);
});
test('ticking two contents makes a new group that takes this shoot\'s week, day and Done by', () => {
  const S = sh('S', { owner: 'outsource', assignee: 'Ali', workDate: '2026-12-23' }), B = sh('B', { week: 2 }), C = sh('C', { week: 2 });
  const r = R.applyShotWith(S, ['B', 'C'], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, 'gN'); assert.deepEqual(ids(r.writes), ['B', 'C']);
  r.writes.forEach(w => assert.deepEqual([w.shootGroup, w.week, w.workDate, w.owner, w.assignee], ['gN', 3, '2026-12-23', 'outsource', 'Ali']));
});
test('unticking everyone splits the whole group', () => {
  const S = sh('S', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  const r = R.applyShotWith(S, [], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, ''); assert.deepEqual(ids(r.writes), ['B', 'C']); r.writes.forEach(w => assert.equal(w.shootGroup, ''));
});
test('unticking one keeps the others together', () => {
  const S = sh('S', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  const r = R.applyShotWith(S, ['B'], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, 'g1'); assert.deepEqual(ids(r.writes), ['C']); assert.equal(r.writes[0].shootGroup, '');
});
test('a content taken from another group leaves it, and a group left with one ends', () => {
  const S = sh('S'), D = sh('D', { shootGroup: 'g2' }), E = sh('E', { shootGroup: 'g2' });
  const r = R.applyShotWith(S, ['D'], [S, D, E], 'gN');
  const byId = Object.fromEntries(r.writes.map(w => [w.id, w]));
  assert.equal(byId.D.shootGroup, 'gN'); assert.equal(byId.E.shootGroup, '');
});
test('joining a shoot that is already shot makes the newcomer shot too', () => {
  const S = sh('S', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), C = sh('C');
  const r = R.applyShotWith(S, ['B', 'C'], [S, B, C], 'gN');
  assert.deepEqual(ids(r.writes), ['C']); assert.deepEqual([r.writes[0].shot, r.writes[0].shotAt], [true, 'T1']);
});
test('deleting one of two ends the group; one of three keeps it', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  assert.deepEqual(R.leaveOnDelete(['A'], [A, B, C]), []);
  const out = R.leaveOnDelete(['A', 'C'], [A, B, C]);
  assert.deepEqual(ids(out), ['B']); assert.equal(out[0].shootGroup, '');
  assert.deepEqual(R.leaveOnDelete(['A', 'B', 'C'], [A, B, C]), []);
});
test('the lead is the earliest posting date, undated last, then name, then id', () => {
  assert.equal(R.groupLead([sh('B', { date: '2027-01-19' }), sh('A', { date: '2027-01-05' })]).id, 'A');
  assert.equal(R.groupLead([sh('A'), sh('B', { date: '2027-01-19' })]).id, 'B');
  assert.equal(R.groupLead([sh('Z', { title: 'b' }), sh('Y', { title: 'a' })]).id, 'Y');
});
test('unshot members in one cell become one card, at the first one\'s place', () => {
  const B = sh('B', { shootGroup: 'g1', date: '2027-01-19' }), X = sh('X'), A = sh('A', { shootGroup: 'g1', date: '2027-01-05' });
  const out = R.collapse([B, X, A]);
  assert.equal(out.length, 2); assert.equal(out[0].t.id, 'A'); assert.deepEqual(out[0].members.map(m => m.id), ['A', 'B']);
  assert.equal(out[1].t.id, 'X'); assert.equal(out[1].members, null);
});
test('shot members, and a lone member, are drawn one by one', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true });
  assert.deepEqual(R.collapse([A, B]).map(e => e.members), [null, null]);
  assert.deepEqual(R.collapse([sh('A', { shootGroup: 'g1' })]).map(e => e.members), [null]);
});
test('a group whose states disagree still shows every card', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1', shot: true });
  const out = R.collapse([A, B, C]);
  assert.equal(out.length, 2); assert.deepEqual(out[0].members.map(m => m.id), ['A', 'B']); assert.equal(out[1].t.id, 'C');
});
test('Shot with lists unshot shoots of other contents, same brand first, then by posting date', () => {
  const S = sh('S', { shootGroup: 'g1' }), own = sh('O', { cid: 'cS' });
  const m = sh('M', { shootGroup: 'g1', shot: true }), late = sh('L', { date: '2027-01-26' }), early = sh('E', { date: '2027-01-05' });
  const other = sh('P', { brand: '2990', date: '2027-01-01' }), shot = sh('D', { shot: true }), edit = sh('T', { stage: 'edit' });
  const out = R.candidates(S, [S, own, m, late, early, other, shot, edit], 'dc');
  assert.deepEqual(out.map(c => c.id), ['E', 'L', 'M', 'P']);
  assert.deepEqual(out.map(c => c.checked), [false, false, true, false]);
  assert.equal(out[0].name, 'E'); assert.equal(out[0].date, '2027-01-05');
});
test('after the shoot, a member\'s tick only switches asset passed', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true });
  assert.equal(R.groupTick(A, [A, B]), 1);
  assert.equal(R.groupTick({ ...A, done: true }, [A, B]), 's');
  assert.equal(R.groupTick(sh('A', { shootGroup: 'g1' }), [A, B]), null);
  assert.equal(R.groupTick(sh('A', { shot: true }), [A, B]), null);
  assert.equal(R.groupTick(A, [A]), null);
});
```

- [ ] **Step 2: 跑 `node --test`，确认新加的失败**

Expected：新加的 16 条失败（`R.spread is not a function` 之类），其余 29 条通过。

- [ ] **Step 3: 在 `js/schedule-rules.js` 实现上面 Interfaces 里的函数，并加到导出里**

- [ ] **Step 4: 跑 `node --test`**

Expected：45 条全部通过。

- [ ] **Step 5: Commit**

```bash
git add js/schedule-rules.js tests/schedule-rules.test.js
git commit -m "Foundation rules: shoot groups share week, day, Done by and shot"
```

---

### Task 4: 页面（上）：拍摄可外包、外包名字、Day、Settings

**Files:**
- Modify: `index.html`
- Modify: `tests/page-wiring.test.js`

**Interfaces:**
- Consumes：
  - Task 2 的 `SR.rowToTask`、`SR.taskToRow`、`SR.normTask`、`SR.whoLabel`、`SR.knownNames`、`SR.workDayLabel`、`SR.notionId`、`SR.withDefaults`、`SR.WORK_DAY_STAGES`；
  - Task 3 的 `SR.leaveOnDelete`（只在删除时用）。
- Produces（给 Task 5 用）：
  - 页面里的任务对象带 `workDate`、`assignee`、`shootGroup`；
  - 编辑框有 `#rowWork`/`#tWork`、`#tWho`/`#whoList`；
  - `state.settings.specialist`、`state.settings.brands[i].notion`。

- [ ] **Step 1: 在 `tests/page-wiring.test.js` 加两条测试**

```js
test('schedule rules load before the main script', () => {
  const rules = html.indexOf('<script src="js/schedule-rules.js"></script>');
  const main = html.indexOf('<script>\n/* ================= constants');
  assert.ok(rules > 0 && main > rules, `rules ${rules}, main ${main}`);
});
test('settings always get their defaults, at start, on load and on live updates', () => {
  assert.equal((html.match(/SR\.withDefaults\(/g) || []).length, 3);
});
```

- [ ] **Step 2: 跑 `node --test`，确认这两条失败**

- [ ] **Step 3: 改 `index.html`**

- **脚本**：
  - 在 feedback 两个 `<script>` 后面、主脚本前面加 `<script src="js/schedule-rules.js"></script>`；
  - 主脚本开头加 `const SR=window.ScheduleRules;`。
- **数据行**：
  - `rowToTask(r)` 改成 `return SR.rowToTask(r)`；
  - `taskToRow(t)` 改成 `return SR.taskToRow(t,{shotCols:hasShotCol})`。
- **Settings 默认值**：以下三处都包上 `SR.withDefaults(…)`：
  1. `state` 初始化时的 `settings`；
  2. `loadAll` 读入 `sm_meta` 时；
  3. realtime 收到 `sm_meta` 时。
- **拍摄可以外包**：
  - `refreshRows`：只有 Posting 隐藏 Done by，并强制 `personal`；
  - `tSave` 的 `own0`、模板保存和一般保存：只有 `post` 强制 `personal`；
  - `visible()` 的 Production 筛选：从只看 design/edit，改成也看 shoot；
  - `outsourcedLook(t,tpl)`：按"计划里新定的细节"第 3 条改；
  - `showPop` 和 `renderStagesList` 的 meta：原来是 `Self`/`Outsource`，改成 `SR.whoLabel(x, state.settings.specialist)`。Posting 照旧不显示。
- **外包名字**：
  - `#tOwner` 的两个按钮后面，加 `<input id="tWho" list="whoList" maxlength="100" placeholder="Who? (optional)">` 和 `<datalist id="whoList"></datalist>`；
  - 只有不是模板、而且 `editing.owner==='outsource'` 时才显示；
  - 打开编辑框时：填入 `editing.assignee`，并把 `#whoList` 填成 `SR.knownNames(allTasks())`。
- **Day**：
  - 在 `#rowWeek` 下面加 `<div class="f" id="rowWork"><label>Day</label><input type="date" id="tWork"></div>`；
  - 只有不是模板、而且 Stage 是 Design/Shoot/Edit 时才显示（`refreshRows` 管这件事，`setRows` 在模板模式下隐藏它）；
  - 改 `#tWork`：用 `weekOfDate` 把 `#tMonth`、`#tWeek` 改到那一周，Batch 不动；
  - 改 `#tMonth` 或 `#tWeek`：如果 Day 不在新选的那一周，就清空 `#tWork`。
- **保存**：
  - `formState()` 加入 `#tWork`、`#tWho`；
  - 一般保存：组好 `t` 之后（加上 `workDate`、`assignee`），先做 `t=SR.normTask(t)`；`t.workDate` 不是空的，就用 `weekOfDate` 定 `t.month`、`t.week`。
  - 模板保存：同样做 `SR.normTask`，但模板任务不带 `workDate`、`assignee`、`shootGroup`。
- **卡片**：
  - `FIELD_LABELS` 加 `['wd','Work day']`、`['who','Outsourced to (name)']`，`FIELDS_DEFAULT` 里这两项默认 `true`；
  - `cardHtml`：`F.wd && t.workDate` 时加 `<span class="tg wd">${SR.workDayLabel(t.workDate)}</span>`；`F.who && t.owner==='outsource' && t.assignee` 时加 `<span class="tg who">${esc(t.assignee)}</span>`；
  - `renderWeekCards`、`renderMatrix` 每个环节的排序：在"做完的排后面"之后、posting 日期之前，加"有 Day 的按 Day 排，没有的排后面"。
- **拖动换周**：卡片有 `workDate`、而且换了周，就清空 `workDate`，toast 末尾加 ` · day cleared`。
- **拷贝**：
  - `tDup` 的 "Only this stage" 和 "All stages" 两种拷贝，都把 `shootGroup` 设成 `''`；
  - `copyBtn`：`workDate` 设成 `''`；`shootGroup` 不是空的，就按旧组 id 换成新组 id（`gmap[old] ||= 'g_'+uid()`），跟现在的 `cmap` 一样。
- **删除**：`tDelete` 算好要删的 `ids` 后，把 `SR.leaveOnDelete(ids, allTasks())` 的结果连同 undo 的 op 一起写入。
- **Settings**：
  - 在 Capacity 那一节的 Subtitle 下面加 `<div class="f"><label>Specialist</label><input id="sSpec" maxlength="40" placeholder="Yiwen"></div>`；
  - 在 Copy a month 前面加 `<div class="sec">Notion</div><div id="notionRows"></div>`。每个品牌一行：`<div class="f"><label>{品牌名}</label><input data-notion="{i}" placeholder="Notion Project link"></div>`。这些行由 `renderBrandRows` 一起画，输入时存进 `sBrands[i].notion`。
  - `sSave`：
    - `specialist` 用 `#sSpec` 去掉首尾空白，空的就用 `Yiwen`；
    - 每个品牌的 notion：填的值是空的，就存 `''`；否则用 `SR.notionId` 取 id；
    - 取不出 id 时，toast `Not a Notion link: {品牌名}`，而且不保存。
- **样式**：`.tg.wd`、`.tg.who`、`#tWho` 沿用现有 `.tg` 和输入框的样式，不加新颜色。手机上 Done by 那一行可以换行。

- [ ] **Step 4: 跑 `node --test`**

Expected：47 条全部通过。

- [ ] **Step 5: 在内置浏览器里检查（本地）**

用 `python3 -m http.server 8765` 在仓库根目录开一个本地服务（放在后台跑），打开 `http://127.0.0.1:8765/`，在页面里执行下面这段。它会断开数据库，所有写入只存在本机浏览器里：

```js
sb = null; mode = 'local'; canWrite = true; showGate(false);
const T = (id, o) => ({ id, cid: 'c' + id, item: 'Reels ' + id.slice(1), title: 'Ep ' + id.slice(1), brand: 'dc', stage: 'shoot', owner: 'personal', assignee: '',
  month: '2026-12', week: 3, cycle: '2026-12', date: '', workDate: '', days: 0.5, note: '', done: false, shot: false, doneAt: '', shotAt: '', shootGroup: '', ...o });
state.tasks = Object.fromEntries([
  T('s1', { date: '2027-01-05' }), T('s2', { date: '2027-01-12' }), T('s3', { date: '2027-01-19' }),
  T('s4', { brand: '2990', title: 'Px', date: '2027-01-08' }),
  T('d1', { cid: 'cs1', stage: 'design', owner: 'outsource', assignee: 'Ali', week: 2, days: 0 }),
  T('p1', { cid: 'cs1', stage: 'post', month: '2027-01', week: 1, date: '2027-01-05', days: 0 }),
].map(t => [t.id, t]));
ui.month = '2026-12'; ui.sub = 'week'; render();
```

逐项检查：
- a. 打开 Ep 1 的拍摄卡：
  - Done by 那一行出现了；
  - 选 Outsource 后，出现 `Who? (optional)`，下拉建议里有 `Ali`，Est. days 那一行隐藏；
  - 填 `Ben` 保存后，卡片变虚线，并显示 `Ben` 标签；
  - W3 的 self days 少了 0.5。
- b. 打开 Ep 2 的拍摄卡，Day 填 `2027-01-01`：Week 变成 `2026-12` W4（28 Dec to 3 Jan），Batch 仍是 `2026-12`。保存后，卡片出现在 W4，带 `Fri 1 Jan`。
- c. 再打开 Ep 2，把 Week 改成 W3：Day 自动清空。按 Cancel → Discard 放弃这次修改。
- d. 在 Matrix 把 Ep 2 的拍摄卡从 W4 拖到 W2：toast 末尾有 ` · day cleared`，Ep 2 的 `workDate` 变成 `''`。
- e. Stage 选 Posting 或 Pre-production 时，没有 Day 这一行；Template 里的编辑框也没有。
- f. 鼠标移到 Ep 1 的卡上：预览里 Design 那一行写 `Ali`，Shoot 那一行写 `Ben`。
- g. Production 筛选选 Outsource：Ep 1 的拍摄卡（外包）还在。
- h. 撤销 a 的保存：拍摄卡回到实线，没有名字标签。
- i. Settings：
  - Specialist 显示 `Yiwen`；
  - Notion 两行分别是 DC `16a7ce8e74e18000b10ecfddbe7e1655` 和 2990's `29c7ce8e74e1807198d0fb297f821fcd`；
  - 在 DC 那行贴 `https://www.notion.so/x/Foo-29c7ce8e74e1807198d0fb297f821fcd?pvs=4` 保存后，`state.settings.brands[0].notion === '29c7ce8e74e1807198d0fb297f821fcd'`；
  - 改填 `hello` 保存：toast `Not a Notion link: Dream Crafter`，设置没有变。
- j. 切到 mobile 宽度（375）：编辑框没有横向滚动，Done by 那一行换行后排得整齐。检查完切回 desktop。
- k. Console 没有报错。

检查完执行 `localStorage.removeItem('sm-schedule-v2')`，然后停掉本地服务。

- [ ] **Step 6: Commit**

```bash
git add index.html tests/page-wiring.test.js
git commit -m "Shooting can be outsourced, outsourced names, optional work day, Specialist and Notion settings"
```

---

### Task 5: 页面（下）：合拍

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes：
  - Task 3 的 `SR.groupMembers`、`SR.spread`、`SR.applyShotWith`、`SR.collapse`、`SR.candidates`、`SR.groupTick`、`SR.isShot`；
  - Task 4 的任务字段。
- Produces：页面函数 `groupWrites(writes, ops)`。第 4 份计划的日历拖动也会用它。
  - 作用：`writes` 里每个 `stage==='shoot'` 而且有 `shootGroup` 的任务，都用 `SR.spread(w, view)` 算出其他成员要怎么改，其中 `view` = `state.tasks` 再叠上 `writes`；
  - 成员已经在 `writes` 里：就把改动合并进那个对象；
  - 成员不在 `writes` 里：新加进 `writes`，同时往 `ops` 加 `{kind:'task',id,prev:clone(state.tasks[id])}`；
  - 直接修改传进来的两个数组。

- [ ] **Step 1: 加编辑框那一行**

- 在 `#rowOwner` 后面加：

  ```html
  <div class="f" id="rowShotWith"><label>Shot with</label><div class="swpick"><button type="button" id="tShotWith"></button><div id="shotList" hidden></div></div></div>
  ```

- 只有不是模板、Stage 是 Shooting、而且品牌不是 All brands 时才显示（`refreshRows` 管，`setRows` 在模板模式下隐藏）。
- 按钮外观跟其他下拉框一样，右边有 ▾，文字太长时用省略号截断：
  - 有组员时，显示其他组员的名字，用 `, ` 隔开；
  - 没有组员时，显示浅灰色 `—`；
  - `SR.candidates` 是空的时，按钮停用。
- 点按钮展开或收起 `#shotList`。每行是 `<label><input type="checkbox" data-sw="{id}"> {name} <span>{posting 日期，dayLabel 格式}</span></label>`，日期靠右，用浅色字。点清单外面就收起。
- 勾选状态先存在 `groupSel`（一个 Set），按 Save 才真正写入，跟其他字段一样：
  - 打开编辑框时，`groupSel` = `SR.groupMembers(editing, allTasks())` 里除了自己以外的 id；
  - `formState()` 加入 `[...groupSel].sort()`。

- [ ] **Step 2: 写入经过 `groupWrites`**

- 实现上面 Produces 里的 `groupWrites(writes, ops)`。
- **保存**（一般保存，在建好 `writes`、`ops`、`dels` 之后，`pushUndo` 之前）：
  - `t.stage==='shoot'`：`const g=SR.applyShotWith(t,[...groupSel],viewOf(writes),'g_'+uid())`，把 `g.self` 合并进 `t`，再把 `g.writes` 加进 `writes`（同时加 undo 的 op；已经在 `writes` 里的就合并）；
  - 不是 shoot、但 `editing.shootGroup` 有值（Stage 改走了）：把 `SR.leaveOnDelete([t.id], viewOf(writes))` 加进 `writes`；
  - 最后调用 `groupWrites(writes, ops)`。
- **卡片打勾**（`bindTasks` 的 `[data-done]`）：
  - `const s=SR.groupTick(t,allTasks())??nextState(t)`；
  - `writes=[withState(t,s)]`、`ops=[{kind:'task',id:t.id,prev:clone(t)}]`；
  - 然后 `groupWrites`，一次 `pushUndo`，再逐个 `persistTask(…,{noUndo:true})`；
  - 一张合拍卡变成 Shot 时，toast 写 `{名字} +{N}: shot, asset pending`。
- **编辑框 Stages 列表里的打勾**（`renderStagesList` 的 `[data-ck]`，包括 `cur`）：下一个状态也先问 `SR.groupTick(x, allTasks())`，是 `null` 才用 `nextState`，跟卡片打勾一样。这些打勾按 Save 才写入，写入时会经过上面的 `groupWrites`。
- **拖动**（非模板）：建好 `moved` 之后调用 `groupWrites`，整组一起换周。
- 以上 `viewOf(writes)` 是一个小函数：返回 `Object.values({...state.tasks, ...以 id 为键的 writes})`。

- [ ] **Step 3: 合拍卡**

- `renderWeekCards` 和 `renderMatrix`：每个环节的卡排好序之后，先经过 `SR.collapse(l)`，再逐项画。
- `cardHtml(t, o)` 收到 `o.members` 时：
  - 外层 div 加 `data-group="${t.shootGroup}"`；
  - 名字后面加 `<span class="tg plus">+${o.members.length-1}</span>`；
  - days 标签显示全部成员的 `days` 相加（不是外包时才显示）；
  - 打勾框、点开编辑框都用 lead（`t`）。
- `showPop`：`el.dataset.group` 有值时：
  - 标题写 `{lead 名字} +{N}`；
  - 副标题写 `Shoot together · {N+1} contents · {SR.whoLabel(lead, specialist)}`；
  - 每个成员一行，沿用现有 `.st` 的样子：名字、posting 日期（`dayLabel`）、`{days}d`。
- 样式：`.tg.plus` 是一个小圆角数字，用现有的浅色。整个功能不加其他新样子。

- [ ] **Step 4: 跑 `node --test`**

Expected：47 条全部通过。

- [ ] **Step 5: 在内置浏览器里检查（本地，重新执行一次 Task 4 那段数据）**

- a. 打开 Ep 1 的拍摄卡：
  - Shot with 显示浅灰 `—`；
  - 展开后依次是 Ep 2、Ep 3（DC），然后是 Px（2990's），右边各有日期（`12 Jan`、`19 Jan`、`8 Jan`）；
  - 清单里没有 Ep 1 自己。
- b. 勾上 Ep 2、Ep 3：按钮显示 `Ep 2, Ep 3`。保存后：
  - By week 的 W3 Shoot 只剩一张 `Ep 1` 卡，带 `+2` 和 `1.5d`；
  - 鼠标移上去，预览列出 Ep 1、Ep 2、Ep 3；
  - W3 的 self days 跟保存前一样。
- c. 打开合拍卡（会打开 Ep 1），把 Week 改成 W4 后保存：三集一起出现在 W4，仍是一张卡。
- d. 在合拍卡上打勾：变成三张卡，每张都有 `Shot · asset pending`。
- e. 在 Ep 2 的卡上打勾：Ep 2 变成 Asset passed；再打勾，回到 `Shot · asset pending`，不会变回还没拍。Ep 1、Ep 3 都不受影响。
- f. 按三次 Undo：依次撤销 e 的两次打勾和 d 的打勾，W4 回到一张还没拍的合拍卡。
- g. 用 `openTask('s3')` 打开 Ep 3（还没拍时它藏在合拍卡里），把 Status 改成 Shot 后保存：三集都变成 Shot。再打开 Ep 1，把 Status 改成 To do 后保存：整组回到一张卡。
- h. 在 Ep 1 的 Shot with 里加上 Px 并保存，Brand 筛选选 DC：
  - W4 显示一张 `Ep 1 +2` 卡（Px 被筛掉），不报错；
  - 筛选选 2990's：Px 单独一张卡，没有 `+`。
- i. Duplicate Ep 1（All stages）：拷贝的拍摄卡不在组里，单独一张。
- j. 删除 Ep 3（All stages）：组里还剩 Ep 1、Ep 2、Px。再删 Ep 2 和 Px：Ep 1 的 `shootGroup` 变成 `''`，卡上没有 `+`。
- k. 打开 Ep 1，勾上 i 里拷贝出来的那一集后保存，两集成一组；再打开 Ep 1，把勾全部取消后保存：两集都没有组。
- l. 切到 mobile 宽度（375）：Shot with 清单不超出屏幕。检查完切回 desktop。
- m. Console 没有报错。

检查完执行 `localStorage.removeItem('sm-schedule-v2')`，然后停掉本地服务。

- [ ] **Step 6: Commit**

```bash
git add index.html
git commit -m "Shoot together: Shot with, one card until shot, shared week, day, Done by and shot"
```

---

### Task 6: 上线并在正式网站上检查（要先问用户）

**Files:** 不改代码。检查时发现问题，才回到 Task 4 或 Task 5 修。

- [ ] **Step 1: 记下上线前的样子**

在正式网站（旧版）的 By week，把 Dec 2026 每一周的 `x / 5 self days` 和 `n/m done` 抄下来。Capacity 的 `Self days this month` 也抄下来。

- [ ] **Step 2: 问用户**

问用户："要把地基这一步发布到正式网站吗？" 用户说可以之后再继续。

**先改数据库，再推网页。** 新网页每次保存都会写这三列；数据库还没有这三列时，每一次保存都会失败。

1. 用 `apply_migration`（name `sm_tasks_foundation`）套用 `supabase/migrations/20261222_sm_tasks_foundation.sql`。
2. 跑 `supabase/tests/sm_tasks_foundation.sql`，Expected：`P0001: ALL PASS`；`select count(*) from sm_tasks where id like 'fdt-%'` 是 `0`。
3. `get_advisors`（security）跟套用前一样，没有新警告。

以上都通过，才推网页：

```bash
git checkout main && git merge --ff-only foundation && git push origin main
```

Expected：`gh api repos/inhousemarketinghub/social-media-production-schedule/pages/builds/latest --jq .status` 变成 `built`。

- [ ] **Step 3: 用户登录后检查**

- a. Dec 2026 每一周的 self days、done 数，以及 Capacity 的数字，都跟 Step 1 一样。
- b. By week、Matrix、Capacity、Template 都能打开，Console 没有报错。
- c. 打开 Settings 按一次 Save：
  - 用 SQL 查 `select value ? 'specialist', value->'brands'->0->>'notion' from sm_meta where key='settings'`，Expected：`true` 和 `16a7ce8e74e18000b10ecfddbe7e1655`；
  - 第 3 份计划的同步函数会读这里。
- d. 问用户可不可以在 2027 年 6 月新建两条名字以 `TEST` 开头的 DC Reels（带 Shooting 环节）。同意后：
  - 用 Shot with 把两条并成一组；
  - 在合拍卡上打勾，再 Undo；
  - 用 SQL 确认两行的 `shoot_group` 相同、`shot` 都是 false。
- e. 问用户之后，把两条 TEST 内容用 Delete → All stages 删掉。用 SQL 确认 `title like 'TEST%'` 是 0 行。

- [ ] **Step 4: 删掉分支**

```bash
git branch -d foundation
```
