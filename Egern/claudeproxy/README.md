# ClaudeProxy 状态小组件

基于 ClaudeProxy v1 Key 自助服务 API 的 Egern 小组件模块，一次导入同时提供两个小组件，采用 Vercel / Geist 风格的浅色与深色自适应界面，覆盖全部桌面与锁屏尺寸。

| 小组件 | 脚本 | 用途 |
| --- | --- | --- |
| **ClaudeProxy 账号池** | `accounts.js` | 监控可用账号状态、平台分组（Claude / Gemini）、5h / 7d 额度利用率与冷却倒计时 |
| **ClaudeProxy Key 状态** | `usage.js` | 监控当前 Key 的实时负载（并发 / RPM / TPM）、额度窗口、24h 流量趋势图与最近请求 |

## 支持尺寸与展示内容

### ClaudeProxy 账号池 (`accounts.js`)

调用 `GET /v1/gateway/accounts/quota`（需要 Key 开启 `self_service.accounts_quota` 为 `pool` 或 `all`）。

| 尺寸 | 布局内容 |
| --- | --- |
| **小号** (`systemSmall`) | 顶部可用比例徽标，下方最多 3 行紧凑账号状态（状态点、平台微标、名称、峰值/冷却态、5h / 7d 迷你进度条）与更新时间 |
| **中号** (`systemMedium`) | 顶部平台在线统计；**账号数 ≤ 3 时**自动采用等宽并排卡片网格（贴合 1 Claude + 2 Google 等常见配置），**> 3 时**自动切换高密度横向遥测行 |
| **大号** (`systemLarge`) | 顶部 `POOL` / `ALL` 范围与可用数、3 格最优负载 KPI 条、纵向完整账号卡片（含 5h / 7d / Fable 进度条、重置与冷却倒计时、采样时间与来源） |
| **超大号** (`systemExtraLarge`) | 宽屏双列网格展示详细账号卡片与顶部 KPI 摘要 |
| **锁屏** (`accessory*`) | 矩形显示最多 3 个账号的 5h / 7d 负载；行内显示可用数与各平台峰值；圆形显示可用比例 |

### ClaudeProxy Key 状态 (`usage.js`)

按尺寸按需并行请求 `/v1/gateway/me`、`/v1/gateway/quota`、`/v1/gateway/usage?step=1h`、`/v1/gateway/requests?limit=5`；若 `usage` 或 `requests` 开关关闭会自动降级，不影响其余模块渲染。

| 尺寸 | 布局内容 |
| --- | --- |
| **小号** (`systemSmall`) | Key 名称与实时并发徽标、最多 2 个核心额度窗口及进度条/重置倒计时、底部 24h 消费/请求与实时 RPM |
| **中号** (`systemMedium`) | 左右分栏控制台：左侧展示额度窗口与实时 RPM / TPM；右侧展示 24h 消费、请求数、成功率、P50 延迟与 24h 矢量柱状图 |
| **大号** (`systemLarge`) | 顶部 Key 与协议徽标、4 格实时负载条（并发 / RPM / TPM / 24h 成功率）、全部额度窗口、全宽 24h 流量趋势图与最近 4 条请求日志 |
| **超大号** (`systemExtraLarge`) | 左右双栏宽屏控制台：左栏聚合实时指标、额度与 24h 趋势图；右栏展示最近 5 条完整请求日志（含 TTFB、耗时、Tokens 与费用） |
| **锁屏** (`accessory*`) | 矩形展示 Key、并发/RPM、主额度占比与 24h 消费；行内与圆形展示核心额度摘要 |

## 安装与配置

1. 将本目录推送至仓库 `main` 分支（如使用其他分支或仓库，请同步修改 `claudeproxy.yaml` 中的 `script_url`）。
2. 在 Egern 中导入模块：
   `https://raw.githubusercontent.com/Alencryenfo/ProxyRules/main/Egern/claudeproxy/claudeproxy.yaml`
3. 在模块级 `env` 中填写一次 `BASE_URL` 和 `API_KEY`，即可同时作用于模块内的两个小组件（模块级 `env` 优先级高于小组件级 `env`）：

   ```yaml
   modules:
     - url: "https://raw.githubusercontent.com/Alencryenfo/ProxyRules/main/Egern/claudeproxy/claudeproxy.yaml"
       env:
         BASE_URL: "https://cp.example.com"
         API_KEY: "sk-cp-..."
   ```

4. 在 iPhone / iPad 主屏幕或锁屏添加 Egern 小组件，长按「编辑小组件」，分别选择 **ClaudeProxy 账号池** 或 **ClaudeProxy Key 状态**。

## 环境变量

| 变量 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `BASE_URL` | 是 | — | ClaudeProxy 服务根地址，如 `https://cp.example.com`（自动去除尾部斜杠） |
| `API_KEY` | 是 | — | Key Secret（`sk-cp-...`），通过 `x-api-key` 请求头鉴权 |
| `POLICY` | 否 | 留空 | 指定请求使用的 Egern 策略组名；留空按默认分流规则请求 |
| `TITLE` | 否 | 自动 | 账号池默认「账号池」；Key 状态默认使用 `/v1/gateway/me` 返回的 `key.name` |
| `REFRESH_MINUTES` | 否 | `5` | 建议刷新周期（分钟，限制 1–60），实际刷新频率由 iOS WidgetKit 调度决定 |

## 权限与安全说明

- `accounts.js` 需要 Key 开启 `self_service.accounts_quota`（`pool` 或 `all`），否则显示「未开启权限」。
- `usage.js` 至少需要有效 Key（`/v1/gateway/me` 无开关限制）；`quota`、`usage`、`requests` 开关按可用性逐项展示或自动降级。
- 请勿将真实 `API_KEY` 提交到公开仓库，仅在本地 Egern 配置或模块 `env` 中填写。
