# 代理状态总览

Vercel / Geist 极简风格的 Egern 桌面与锁屏小组件：实时监测本机直连遥测，对比两个策略组的出口信息、HTTP 延迟与服务可用性，完整覆盖 iOS / iPadOS 全 7 种小组件尺寸。

## 视觉特性

- **极简黑白灰层级**：浅色（`#FAFAFA` / `#FFFFFF`）与深色（`#000000` / `#0A0A0A`）自动适配，不使用渐变或厚重阴影，通过 `1pt` 细框与 `0.5pt` 分隔线建立清晰结构。
- **等宽遥测排版**：所有出口 IP、内网地址、延迟（如 `128ms`）、ASN（如 `AS13335`）、服务比例（如 `5/5`）与更新时间均采用 `Menlo` 等宽字体。
- **语义状态微标**：`5–6pt` 状态圆点搭配柔和底色微胶囊，精准区分 `就绪 / 可用`（绿）、`异常`（琥珀）、`受限 / 超时`（红）与网络类型（蓝）。

## 支持尺寸

| 尺寸 (`widgetFamily`) | 展示内容 |
| --- | --- |
| `systemSmall`（小号） | 上下两张路由卡：状态点、名称、延迟、国旗与出口 IP、城市/运营商、服务可用比例胶囊（如 `5/5`）。不查询直连。 |
| `systemMedium`（中号） | 左 `1/3` 本机遥测卡（Wi-Fi / 蜂窝状态、直连 IP 与归属、延迟 / 内网 / IPv6 等宽 KV、更新时间）+ 右 `2/3` 两张路由卡（状态点、名称、出口类型微标、延迟、国旗、IP、ASN、城市/运营商、语义色服务微标签组）。 |
| `systemLarge`（大号） | 完整 Edge Network 仪表盘：顶部标题栏（`代理状态` + 网络类型徽章 + 更新时间）、横向本机直连遥测条卡片、两张宽敞路由详情卡（状态胶囊、大号等宽 IP、ASN、出口类型、城市与运营商、服务可达性矩阵徽章行）。 |
| `systemExtraLarge`（超大号 / iPad） | 顶部标题栏 + 四列横向本机直连遥测条 + 下方两张路由详情卡左右并排展示，附带完整服务状态网格。 |
| `accessoryRectangular`（锁屏矩形） | 两行紧凑遥测：状态点 + 路由名 + 出口国家代码（如 `JP`、`US`）+ 等宽延迟。 |
| `accessoryInline`（锁屏单行） | 单行紧凑摘要，如 `Route1 82ms · Route2 118ms`。 |
| `accessoryCircular`（锁屏圆形） | 网络状态图标 + 最佳延迟（如 `82ms`）+ 路由可达计数（如 `2/2`）。 |

## 探测规则与边界

### 1. 延迟与健康状态

- **延迟**：先于出口查询与服务检测单独执行，向目标地址并发发送 3 次 HTTP 请求并取中位数（包含建连耗时，非 ICMP ping）。有失败时追加 `·丢N`，3 次全失败显示 `超时`。`<250ms` 且无丢包为绿色，`<600ms` 或轻度丢包为琥珀色，`≥600ms` 为红色。
- **路由状态**：出口查询与延迟均成功且无丢包为 `就绪`（绿）；仅成功一项或存在丢包为 `异常`（琥珀）；均失败为 `超时`（红）；未填写策略组显示 `未配置`。
- **直连与本机**：直连出口与直连延迟通过 `DIRECT` 策略查询；本机 Wi-Fi / 蜂窝网络由 SSID、网络接口名（`en*` / `pdp_ip*`）及运营商/制式信息推断。

### 2. 出口归属与类型标签

- 并行查询 `ip-api.com`（HTTP）和 `ipwho.is`（HTTPS），前者优先返回；两者均失败时回退至 `api64.ipify.org` 结合 Egern `ctx.lookupIP` 补全国家与 ASN。
- 出口类型标签（`机房`、`移动`、`代理`、`非机房`）仅来自 `ip-api.com` 字段。**`非机房` 仅代表未被标为托管 / 移动 / 代理，不等同于住宅 IP**；回退到其他接口时不显示该标签。

### 3. 服务可用性与检测边界

每个策略组最多检测 5 项服务，状态分为 `可用`（绿）、`受限`（红，明确区域/风控拒绝）与 `异常`（琥珀，超时或 5xx 错误）：

- **Gemini（`gemini`）—— 区域与可用性深度判定**
  - 请求 `https://gemini.google.com/app`，携带桌面浏览器 `User-Agent`、`Accept-Language: en-US,en;q=0.9` 与 Google `SOCS` 同意 Cookie（防止欧洲节点跳转 Consent 拦截页）。
  - **明确拒绝（`受限`）**：HTTP `403` / `451` / `429`；正文命中风控或不支持文案（`sorry/index`、`unusual traffic`、`g-recaptcha`、`isn't currently supported`、`not available in your country`）；正文含显式拒绝标记（`45631641:false` 或 `45631641,null,false`）；页面内嵌三字地区码（`,2,1,200,"XXX"`）命中不支持集合（`CHN`, `HKG`, `MAC`, `RUS`, `BLR`, `IRN`, `PRK`, `SYR`, `CUB`, `AFG`, `SDN`, `SSD`, `VEN`, `MMR`, `ERI`, `CAF`, `LBY`, `SOM`, `YEM`）。
  - **正向确认（`可用`）**：仅在 HTTP `200` 且正文包含正向启用标记（`45631641` 或 `45617354` 为 `true`，兼容 `\"45631641\":true` 与 `45631641,null,true`）或内嵌地区码不在不支持集合内时判定为 `可用`。
  - **兜底判定与轻量回退**：HTTP `200` 但缺少正向确认时，若正文包含 `BardChatUi` / `gemini.google.com` / `consent.google.com` 判定为 `受限`，否则判定为 `异常`；若因 `gemini.google.com` 超大响应头（约 30 KB CSP）导致客户端传输层报错，自动回退探测更轻量的 `https://aistudio.google.com/` 并结合 `available_regions` 跳转与风控文案判定。
- **ChatGPT（`chatgpt`）—— 区域拒绝判定**
  - 请求 `https://api.openai.com/compliance/cookie_requirements`，HTTP `403` / `451` 或正文匹配 `unsupported_country` 判定为 `受限`，其余 `< 500` 判定为 `可用`。
- **Claude（`claude`）—— 访问拒绝判定**
  - 请求 `https://api.anthropic.com/`，HTTP `403` / `451` 判定为 `受限`，其余 `< 500` 判定为 `可用`。
- **YouTube（`youtube`）/ Netflix（`netflix`）/ Disney+（`disney`）/ GitHub（`github`）—— 仅连通性检测**
  - 仅检测 HTTP 可达性（状态码 `< 500`），**不代表完整地区解锁**。例如 Netflix 显示可用仅说明页面可访问，不能证明可观看非自制剧集。

## 使用方法

1. 在 Egern 中导入并启用模块：
   ```text
   https://raw.githubusercontent.com/Alencryenfo/ProxyRules/main/Egern/status/status.yaml
   ```
2. 在模块 `env` 中覆盖配置策略组名称与需要检测的服务（模块级 `env` 优先于小组件内默认值）：
   ```yaml
   modules:
     - url: "https://raw.githubusercontent.com/Alencryenfo/ProxyRules/main/Egern/status/status.yaml"
       env:
         POLICY_1: "Proxy"
         POLICY_2: "AI"
         NAME_1: "主力"
         NAME_2: "AI 专用"
         SERVICES_1: "chatgpt,claude,gemini,youtube,netflix"
         SERVICES_2: "chatgpt,claude,gemini"
   ```
3. 在主屏幕或锁屏添加 Egern 小组件，编辑并选择「代理状态总览」。

也可以在 Egern「工具 → 脚本」中新建本地 `generic` 脚本，直接粘贴 `status.js` 并配置相同环境变量。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `POLICY_1` / `POLICY_2` | 策略组名称，需与 Egern 配置中的 `name` 完全一致；留空显示“未配置” |
| `NAME_1` / `NAME_2` | 小组件上的展示名称；留空时默认使用对应策略组名称 |
| `SERVICES_1` / `SERVICES_2` | 服务检测列表，英文逗号分隔，最多 5 项（自动去重）。可选 `chatgpt` `claude` `gemini` `youtube` `netflix` `disney` `github`，默认前五项 |
| `CHECK_URL` | 策略组延迟检测地址，默认 `http://www.gstatic.com/generate_204` |
| `MASK_IP` | 填 `1` / `true` / `yes` / `on` 后隐藏 IP 尾段（如 `203.0.*.*`），便于截图分享 |

## 注意事项

- 脚本将策略组名称通过 `ctx.http` 的 `policy` 参数传递，直连使用 `DIRECT`。若出口 IP 与预期不符，请确认 `POLICY_1` / `POLICY_2` 与配置中的策略组 `name` 完全一致。
- 刷新周期建议值为 15 分钟，实际刷新由 iOS 与 Egern 调度；脚本按尺寸裁剪不必要的请求（如锁屏圆形/单行只测延迟，锁屏矩形跳过服务检测，小号跳过直连检测）。
- IP 归属与服务探测会向对应第三方站点发起请求并暴露当前出口 IP；单项探测失败不会影响其余信息展示。
