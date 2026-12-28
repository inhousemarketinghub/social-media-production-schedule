# 手机提醒的窗口（Notifications）

用户 2026-12-28 说 Lead Gen OS 的 notification 界面做得不错，要 Schedule 学。那边当初是照 Schedule 做的，再加上 iPhone 设置页的做法：每种通知一行、可以单独关。**只在本地预览里，还没发布。**

## 学了什么

- 每种通知一行：彩色小图标、名字、一句说明、开关。整行都可以按。
- 手机上是「Allow notifications」开关，关掉时下面的选择收起来，但会记住。
- 加手机的步骤（二维码、验证码）收进「Add phone」自己的一页，平时看不到。
- **位置**：Settings 列表里自己的一行，在 Language 下面。原本在 Profile 里，用户要求搬出来；「Add phone」是它后面的一页，返回先回到通知。
- 名字从 Phone reminders 改成 **Notifications**，跟 iPhone 和 Lead Gen OS 一样。

## 没有照搬的

| Lead Gen OS 有 | Schedule 的做法 | 为什么 |
| --- | --- | --- |
| 手机列表放最下面 | 电脑上放最上面 | 还没加手机时，先看到一排绿色开关会以为已经开了 |
| 安静时段 | 没有 | Schedule 一天只在自己选的时间来一条，本来就不会半夜响 |
| 锁屏显示项目名称 | 没有 | 没有人要过，多一个开关就多一样要懂的东西 |

## 种类

| 键 | 画面上 | 什么时候 |
| --- | --- | --- |
| today | Planned for today | 当天的工作、拍摄、发布、当天要交的素材 |
| risk | At risk | 两天内要发布但还没好；两天内要拍但还在 Planning；外包明天要交 |
| late | Late | 过期的隔天，之后星期一和星期四 |
| week | No day chosen yet | 这个星期还没选日子的，星期一和星期四 |
| plan | Monday overview | 星期一：哪些还没计划、其他进行到哪里、该计划下个月 |
| feedback | New feedback | 马上，只有 Admin 看得到这一行 |

- 全部预设打开，所以发布以后，没有动过的人收到的跟以前一样。
- 关掉 At risk，今天到期的那一条会算进 Planned for today，不会整条不见。
- 选择存在每个人自己的设定里（`sm_user_settings.value.notify`），**不需要动数据库**。只有明确的 `false` 才算关。
- 还没更新的旧分页存设定时不会把选择洗掉（`LATER`，跟教程一样的保护）。

## 语言

每部手机收到的消息用主人选的 Language；没选过的是英文（以前一律中文）。

## 发布时要一起上

页面和云端程序 `reminders` 要**同一次**上线。只上页面的话，开关关了，手机还是会响。先上云端程序，再上页面：新的云端程序遇到没有选择的人，照旧全部发。
