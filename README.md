# DailyInfo 蓝简

[公开站点](https://dailyinfo.taupedeer32.chatgpt.site)

Node.js 22+，无第三方依赖。运行 node sync.mjs 采集，node build.mjs 测试并输出 Worker。站点读取 master 分支 data/latest.json 和 data/archive.json，源码更新需要单独部署。Actions 每小时第 7 分钟尝试更新，延迟时下轮补齐当日早晚报。榜单为过去七天创建的仓库，累计约一天后显示近 24 小时净增量。

默认不调用 Gemini。确认适用条款与项目计费后，配置仓库 Secret GEMINI_API_KEY，变量 GEMINI_ENABLED 设为 true 才会翻译部分公开英文标题。设置为 false 停用。不要将密钥写入代码或日志。
