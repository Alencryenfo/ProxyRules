// Egern widget: ClaudeProxy account pool quota & availability monitor.
// Endpoint: GET {BASE_URL}/v1/gateway/accounts/quota  (header: x-api-key)
// env:
//   BASE_URL        - Required. Gateway base URL (trailing slashes stripped).
//   API_KEY         - Required. Gateway API key with accounts_quota permission.
//   POLICY          - Optional. Egern policy / proxy group name for HTTP requests.
//   TITLE           - Optional. Custom widget title (default: 账号池).
//   REFRESH_MINUTES - Optional. Auto-refresh interval in minutes (1-60, default: 5).

const REQUEST_TIMEOUT = 10000;
const DEFAULT_TITLE = "账号池";
const DEFAULT_REFRESH_MINUTES = 5;
const MIN_REFRESH_MINUTES = 1;
const MAX_REFRESH_MINUTES = 60;

const pair = (light, dark) => ({ light, dark });
const C = {
  bg: pair("#FAFAFA", "#000000"),
  surface: pair("#FFFFFF", "#0A0A0A"),
  surfaceAlt: pair("#F4F4F5", "#111111"),
  border: pair("#EAEAEA", "#1F1F1F"),
  borderSoft: pair("#F0F0F0", "#171717"),
  track: pair("#EAEAEA", "#1E1E1E"),
  ink: pair("#171717", "#EDEDED"),
  secondary: pair("#666666", "#A1A1A1"),
  muted: pair("#8F8F8F", "#666666"),
  green: pair("#0F8A4B", "#3ECF8E"),
  greenBg: pair("#EBF9F1", "#0B2619"),
  amber: pair("#B45309", "#F5A623"),
  amberBg: pair("#FFF7E6", "#2B1E08"),
  red: pair("#DC2626", "#FF5555"),
  redBg: pair("#FEF2F2", "#2C0E10"),
  blue: pair("#0070F3", "#3B9EFF"),
  blueBg: pair("#EEF6FF", "#0A1E36"),
  claude: pair("#C2572C", "#E88D67"),
  claudeBg: pair("#FDF2ED", "#291610"),
};

const PLATFORMS = {
  claude: { key: "claude", label: "Claude", badge: "CLAUDE", short: "C", color: C.claude, bg: C.claudeBg, order: 0 },
  gemini: { key: "gemini", label: "Gemini", badge: "GEMINI", short: "G", color: C.blue, bg: C.blueBg, order: 1 },
  other: { key: "other", label: "Other", badge: "OTHER", short: "O", color: C.secondary, bg: C.surfaceAlt, order: 2 },
};

// ---------------------------------------------------------------------------
// Egern Widget DSL Primitives
// ---------------------------------------------------------------------------

const text = (value, size, color, weight = "regular", props = {}) => ({
  type: "text",
  text: String(value),
  font: { size: Number(size), weight },
  textColor: color,
  maxLines: 1,
  minScale: 0.65,
  ...props,
});

const mono = (value, size, color, weight = "regular", props = {}) => ({
  type: "text",
  text: String(value),
  font: { size: Number(size), weight, family: "Menlo" },
  textColor: color,
  maxLines: 1,
  minScale: 0.65,
  ...props,
});

const stack = (direction, children, props = {}) => ({
  type: "stack",
  direction,
  alignItems: "center",
  children: (children || []).filter(Boolean),
  ...props,
});

const row = (children, props = {}) => stack("row", children, props);
const column = (children, props = {}) => stack("column", children, { alignItems: "start", ...props });
const spacer = () => ({ type: "spacer" });

const symbol = (name, size, color) => ({
  type: "image",
  src: `sf-symbol:${name}`,
  width: size,
  height: size,
  color,
});

const dot = (color, size = 6) => ({
  type: "stack",
  direction: "row",
  width: size,
  height: size,
  borderRadius: size / 2,
  backgroundColor: color,
  children: [spacer()],
});

const divider = (color = C.borderSoft) => ({
  type: "stack",
  direction: "row",
  height: 1,
  backgroundColor: color,
  children: [spacer()],
});

function formatClock(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const timeDate = (date, size = 10, color = C.muted) =>
  mono(formatClock(date), size, color, "regular");

const pill = (label, color, bg, { size = 10.5, weight = "semibold", isMono = false, padding = [2, 7, 2, 7], borderRadius = 99, dotColor = null, borderColor = null } = {}) =>
  row(
    [
      dotColor ? dot(dotColor, 6) : null,
      isMono ? mono(label, size, color, weight) : text(label, size, color, weight),
    ],
    {
      gap: 4,
      padding,
      backgroundColor: bg,
      borderRadius,
      ...(borderColor ? { borderWidth: 1, borderColor } : {}),
    }
  );

const platformBadge = (platformKey, compact = false) => {
  const p = PLATFORMS[platformKey] || PLATFORMS.other;
  if (compact) {
    return row(
      [spacer(), mono(p.short, 9.5, p.color, "bold", { minScale: 0.9 }), spacer()],
      {
        width: 17,
        height: 15,
        backgroundColor: p.bg,
        borderRadius: 4,
      }
    );
  }
  return row(
    [mono(p.badge, 9.5, p.color, "bold")],
    {
      padding: [2, 5, 2, 5],
      backgroundColor: p.bg,
      borderRadius: 5,
    }
  );
};

const surfaceCard = (children, props = {}) =>
  column(children, {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    ...props,
  });

function progressBar(pct, fillColor, height = 4) {
  const valid = typeof pct === "number" && Number.isFinite(pct);
  const clamped = valid ? Math.max(0, Math.min(100, Math.round(pct))) : 0;
  const children = [];
  if (clamped > 0) {
    children.push({
      type: "stack",
      direction: "row",
      flex: clamped,
      height,
      backgroundColor: fillColor,
      borderRadius: height / 2,
      children: [{ type: "spacer" }],
    });
  }
  if (clamped < 100) {
    children.push({
      type: "stack",
      direction: "row",
      flex: 100 - clamped,
      height,
      children: [{ type: "spacer" }],
    });
  }
  return {
    type: "stack",
    direction: "row",
    height,
    backgroundColor: C.track,
    borderRadius: height / 2,
    children,
  };
}

// ---------------------------------------------------------------------------
// Data Normalization & Formatting
// ---------------------------------------------------------------------------

function parseRefreshMinutes(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return DEFAULT_REFRESH_MINUTES;
  const n = Number(s);
  if (!Number.isFinite(n)) return DEFAULT_REFRESH_MINUTES;
  return Math.max(MIN_REFRESH_MINUTES, Math.min(MAX_REFRESH_MINUTES, Math.round(n)));
}

function extractHost(baseUrl) {
  const cleaned = String(baseUrl || "").trim().replace(/^https?:\/\//i, "");
  return cleaned.split("/")[0] || cleaned || "gateway";
}

function parseQuotaNum(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function validNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function formatPct(v, compact = false) {
  if (!validNum(v)) return "—";
  const clamped = Math.max(0, v);
  if (compact) return `${Math.round(clamped)}%`;
  const rounded1 = Math.round(clamped * 10) / 10;
  if (rounded1 >= 100 || Number.isInteger(rounded1)) {
    return `${Math.round(rounded1)}%`;
  }
  return `${rounded1.toFixed(1)}%`;
}

function formatDurationMs(diffMs) {
  const totalMin = Math.floor(diffMs / 60000);
  if (totalMin < 60) {
    const m = Math.max(1, totalMin);
    return `${m}m`;
  }
  if (totalMin < 1440) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h}h${m ? `${m}m` : ""}`;
  }
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  return `${d}d${h ? `${h}h` : ""}`;
}

function parseCountdown(isoStr, nowMs) {
  if (!isoStr) return null;
  const ms = Date.parse(isoStr);
  if (!Number.isFinite(ms)) return null;
  if (ms <= nowMs) return { expired: true, text: "已重置", activeText: "" };
  const label = formatDurationMs(ms - nowMs);
  return { expired: false, text: label, activeText: label };
}

function formatAgo(ms, nowMs) {
  const diffMs = nowMs - ms;
  if (diffMs < 60000) return "刚刚";
  return `${formatDurationMs(diffMs)} 前`;
}

function detectPlatform(rawAccount) {
  const rawPlatform = String(rawAccount?.platform || "").trim().toLowerCase();
  if (rawPlatform === "claude" || rawPlatform === "anthropic") return "claude";
  if (rawPlatform === "gemini" || rawPlatform === "google") return "gemini";
  if (rawPlatform) {
    if (/claude|anthropic/i.test(rawPlatform)) return "claude";
    if (/google|gemini/i.test(rawPlatform)) return "gemini";
  }
  const name = String(rawAccount?.name || "");
  if (/claude|anthropic/i.test(name)) return "claude";
  if (/google|gemini/i.test(name)) return "gemini";
  return "other";
}

function summarizeSampling(sampledAt, source, nowMs) {
  const keys = ["five_hour", "seven_day", "fable"];
  let latestMs = null;
  for (const k of keys) {
    const ts = sampledAt?.[k];
    if (!ts) continue;
    const ms = Date.parse(ts);
    if (Number.isFinite(ms) && (latestMs === null || ms > latestMs)) {
      latestMs = ms;
    }
  }
  const sources = [];
  for (const k of keys) {
    const src = String(source?.[k] || "").trim();
    if (src && !sources.includes(src)) sources.push(src);
  }
  const parts = [];
  if (latestMs !== null) parts.push(`采样 ${formatAgo(latestMs, nowMs)}`);
  if (sources.length) parts.push(sources.join("/"));
  return parts.join(" · ");
}

function normalizeAccounts(rawAccounts, nowMs) {
  const items = (rawAccounts || []).map((raw, idx) => {
    const platform = detectPlatform(raw);
    const status = String(raw?.status || "unknown").trim().toLowerCase();
    const quota = raw?.quota || {};
    const fiveHour = parseQuotaNum(quota.five_hour);
    const sevenDay = parseQuotaNum(quota.seven_day);
    const fable = parseQuotaNum(quota.fable);
    const hasFable = fable !== null;
    const validQuotas = [fiveHour, sevenDay, fable].filter(validNum);
    const peak = validQuotas.length ? Math.max(...validQuotas) : null;
    const cooldown = parseCountdown(raw?.cooldown_until, nowMs);
    const fiveHourReset = parseCountdown(quota.five_hour_reset, nowMs);
    const sevenDayReset = parseCountdown(quota.seven_day_reset, nowMs);
    const fableReset = parseCountdown(quota.fable_reset, nowMs);
    const sampleMeta = summarizeSampling(raw?.sampled_at, raw?.source, nowMs);

    return {
      idx,
      name: String(raw?.name || "").trim() || `账号 ${idx + 1}`,
      platform,
      status,
      fiveHour,
      sevenDay,
      fable,
      hasFable,
      peak,
      cooldown,
      fiveHourReset,
      sevenDayReset,
      fableReset,
      sampleMeta,
    };
  });

  items.sort((a, b) => {
    const pa = (PLATFORMS[a.platform] || PLATFORMS.other).order;
    const pb = (PLATFORMS[b.platform] || PLATFORMS.other).order;
    return pa !== pb ? pa - pb : a.idx - b.idx;
  });

  return items;
}

function bestAccountFor(accounts, platformKey) {
  const candidates = accounts.filter(a => a.platform === platformKey && a.status === "available");
  if (!candidates.length) return null;
  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    const cur = candidates[i];
    const curPeak = validNum(cur.peak) ? cur.peak : Infinity;
    const bestPeak = validNum(best.peak) ? best.peak : Infinity;
    if (curPeak < bestPeak) {
      best = cur;
    } else if (curPeak === bestPeak) {
      const cur7 = validNum(cur.sevenDay) ? cur.sevenDay : Infinity;
      const best7 = validNum(best.sevenDay) ? best.sevenDay : Infinity;
      if (cur7 < best7) best = cur;
    }
  }
  return best;
}

function computeStats(accounts) {
  const total = accounts.length;
  const available = accounts.filter(a => a.status === "available").length;
  const cooling = accounts.filter(a => a.status === "cooling").length;
  const disabled = accounts.filter(a => a.status === "disabled").length;

  const byPlatform = {};
  for (const key of ["claude", "gemini", "other"]) {
    const group = accounts.filter(a => a.platform === key);
    byPlatform[key] = {
      total: group.length,
      available: group.filter(a => a.status === "available").length,
      cooling: group.filter(a => a.status === "cooling").length,
      best: bestAccountFor(accounts, key),
    };
  }

  return { total, available, cooling, disabled, byPlatform };
}

function platformSummaryText(stats, short = false) {
  const parts = [];
  for (const key of ["claude", "gemini", "other"]) {
    const g = stats.byPlatform[key];
    if (!g || g.total === 0) continue;
    const p = PLATFORMS[key];
    parts.push(`${short ? p.short : p.label} ${g.available}/${g.total}`);
  }
  return parts.join(" · ");
}

function overallTone(stats) {
  if (stats.total === 0) return { color: C.secondary, bg: C.surfaceAlt };
  if (stats.available === stats.total) return { color: C.green, bg: C.greenBg };
  if (stats.available === 0) return { color: C.red, bg: C.redBg };
  return { color: C.amber, bg: C.amberBg };
}

function statusMeta(acc) {
  if (acc.status === "available") {
    return {
      dot: C.green,
      color: C.green,
      bg: C.greenBg,
      label: "可用",
      shortLabel: "可用",
      symbol: "circle.fill",
    };
  }
  if (acc.status === "cooling") {
    const rem = acc.cooldown && !acc.cooldown.expired ? acc.cooldown.activeText : "";
    return {
      dot: C.amber,
      color: C.amber,
      bg: C.amberBg,
      label: rem ? `冷却 ${rem}` : "冷却中",
      shortLabel: rem ? `冷却 ${rem}` : "冷却",
      symbol: "clock.fill",
    };
  }
  if (acc.status === "disabled") {
    return {
      dot: C.muted,
      color: C.secondary,
      bg: C.surfaceAlt,
      label: "已停用",
      shortLabel: "停用",
      symbol: "minus.circle",
    };
  }
  return {
    dot: C.secondary,
    color: C.secondary,
    bg: C.surfaceAlt,
    label: acc.status || "未知",
    shortLabel: acc.status || "未知",
    symbol: "circle",
  };
}

function barColor(pct, status) {
  if (status === "disabled") return C.muted;
  if (!validNum(pct)) return C.muted;
  if (status === "cooling") return pct >= 90 ? C.red : C.muted;
  if (pct >= 90) return C.red;
  if (pct >= 70) return C.amber;
  return C.green;
}

function valueColor(pct, status, accentLow = false) {
  if (status === "disabled") return C.muted;
  if (!validNum(pct)) return C.muted;
  if (status === "cooling") return pct >= 90 ? C.red : C.muted;
  if (pct >= 90) return C.red;
  if (pct >= 70) return C.amber;
  return accentLow ? C.green : C.ink;
}

// ---------------------------------------------------------------------------
// Data Fetching & Error Mapping
// ---------------------------------------------------------------------------

async function fetchQuota(ctx, baseUrl, apiKey, policy) {
  const url = `${baseUrl}/v1/gateway/accounts/quota`;
  const opts = {
    timeout: REQUEST_TIMEOUT,
    headers: {
      "x-api-key": apiKey,
      Accept: "application/json",
    },
    ...(policy ? { policy } : {}),
  };

  let response;
  try {
    response = await ctx.http.get(url, opts);
  } catch (_) {
    return {
      ok: false,
      title: "连接失败",
      message: "无法连接到网关服务",
      tone: C.red,
      bg: C.redBg,
      icon: "wifi.exclamationmark",
    };
  }

  const status = response?.status;
  if (status === 401) {
    return {
      ok: false,
      title: "鉴权失败",
      message: "API Key 无效或已过期",
      tone: C.red,
      bg: C.redBg,
      icon: "lock.slash",
    };
  }
  if (status === 403) {
    return {
      ok: false,
      title: "未开启权限",
      message: "需开启 Key 的 accounts_quota",
      tone: C.amber,
      bg: C.amberBg,
      icon: "hand.raised",
    };
  }
  if (status === 429) {
    return {
      ok: false,
      title: "请求受限",
      message: "触发速率限制，稍后自动重试",
      tone: C.amber,
      bg: C.amberBg,
      icon: "hourglass",
    };
  }
  if (!status || status < 200 || status >= 300) {
    return {
      ok: false,
      title: "连接失败",
      message: status ? `网关返回 HTTP ${status}` : "网关响应异常",
      tone: C.red,
      bg: C.redBg,
      icon: "exclamationmark.triangle",
    };
  }

  let data;
  try {
    data = await response.json();
  } catch (_) {
    return {
      ok: false,
      title: "连接失败",
      message: "网关返回数据解析失败",
      tone: C.red,
      bg: C.redBg,
      icon: "doc.badge.ellipsis",
    };
  }

  const rawAccounts = Array.isArray(data?.accounts) ? data.accounts : Array.isArray(data) ? data : null;
  if (!rawAccounts) {
    return {
      ok: false,
      title: "连接失败",
      message: "响应缺少账号池数据",
      tone: C.red,
      bg: C.redBg,
      icon: "exclamationmark.triangle",
    };
  }

  if (rawAccounts.length === 0) {
    return {
      ok: false,
      title: "暂无账号",
      message: "当前账号池没有可展示的账号",
      tone: C.secondary,
      bg: C.surfaceAlt,
      icon: "tray",
    };
  }

  return {
    ok: true,
    scope: String(data?.scope || "pool").trim() || "pool",
    rawAccounts,
  };
}

// ---------------------------------------------------------------------------
// Error / Unconfigured / Empty State Views (All 7 Families)
// ---------------------------------------------------------------------------

function renderErrorWidget(family, title, err, host, updated, makeWidget) {
  if (family === "accessoryInline") {
    return makeWidget([text(`${title} · ${err.title}`, 12, C.ink, "medium")]);
  }

  if (family === "accessoryCircular") {
    return makeWidget(
      [
        spacer(),
        row([
          spacer(),
          column(
            [
              symbol(err.icon, 17, err.tone),
              text(err.title, 10, C.secondary, "semibold", { minScale: 0.55 }),
            ],
            { alignItems: "center", gap: 3 }
          ),
          spacer(),
        ]),
        spacer(),
      ],
      { padding: 4 }
    );
  }

  if (family === "accessoryRectangular") {
    return makeWidget(
      [
        spacer(),
        column(
          [
            row([symbol(err.icon, 11, err.tone), text(title, 11, C.ink, "semibold"), spacer()], { gap: 4 }),
            text(err.title, 12, err.tone, "bold"),
            text(err.message, 10, C.secondary, "regular", { maxLines: 2, minScale: 0.7 }),
          ],
          { gap: 2 }
        ),
        spacer(),
      ],
      { padding: [2, 4, 2, 4] }
    );
  }

  const isSmall = family === "systemSmall";
  const isMedium = family === "systemMedium";
  const isExtraLarge = family === "systemExtraLarge";
  const isLarge = family === "systemLarge";
  const pad = isSmall
    ? 15
    : isMedium
      ? [14, 15, 11, 15]
      : isExtraLarge
        ? [18, 18, 16, 18]
        : [16, 16, 14, 16];
  const showFooter = isLarge || isExtraLarge;

  const iconBadge = row(
    [spacer(), symbol(err.icon, isSmall ? 15 : 17, err.tone), spacer()],
    {
      width: isSmall ? 30 : 34,
      height: isSmall ? 30 : 34,
      borderRadius: isSmall ? 9 : 10,
      backgroundColor: err.bg,
      borderWidth: 1,
      borderColor: C.borderSoft,
    }
  );

  const emptyCard = surfaceCard(
    [
      spacer(),
      row([
        spacer(),
        column(
          [
            iconBadge,
            text(err.title, isSmall ? 13 : 14.5, C.ink, "semibold"),
            text(err.message, isSmall ? 10.5 : 11, C.secondary, "regular", {
              maxLines: 2,
              minScale: 0.75,
            }),
          ],
          { alignItems: "center", gap: isSmall ? 4 : 6 }
        ),
        spacer(),
      ]),
      spacer(),
    ],
    {
      flex: 1,
      borderRadius: showFooter ? 14 : "auto",
      padding: isSmall ? [10, 10, 10, 10] : [12, 14, 12, 14],
    }
  );

  const header = row(
    [
      text(title, isExtraLarge ? 17 : isLarge ? 16 : 14, C.ink, "bold"),
      spacer(),
      pill(err.title, err.tone, err.bg, {
        size: isSmall ? 10.5 : 11,
        dotColor: err.tone,
        padding: [2, 7, 2, 7],
      }),
    ],
    { gap: 6 }
  );

  const footer = row(
    [
      host ? mono(host, 10, C.muted) : text("ClaudeProxy", 10, C.muted),
      spacer(),
      timeDate(updated, 10, C.muted),
    ],
    { gap: 6 }
  );

  return makeWidget([header, emptyCard, showFooter ? footer : null].filter(Boolean), {
    backgroundColor: C.bg,
    padding: pad,
    gap: isSmall ? 6 : isExtraLarge ? 10 : 8,
  });
}

// ---------------------------------------------------------------------------
// Home Screen Views: systemSmall, systemMedium, systemLarge, systemExtraLarge
// ---------------------------------------------------------------------------

function smallAccountRow(acc) {
  const st = statusMeta(acc);
  const rightNode =
    acc.status === "cooling"
      ? text("冷却", 11, C.amber, "semibold")
      : acc.status === "disabled"
        ? text("停用", 11, C.muted, "medium")
        : mono(formatPct(acc.peak, true), 12, valueColor(acc.peak, acc.status, true), "bold");

  return column(
    [
      row(
        [
          dot(st.dot, 6),
          platformBadge(acc.platform, true),
          text(acc.name, 12, C.ink, "semibold", { minScale: 0.65 }),
          spacer(),
          rightNode,
        ],
        { gap: 4 }
      ),
      progressBar(acc.peak, barColor(acc.peak, acc.status), 4.5),
    ],
    { gap: 4 }
  );
}

function renderSmall(title, accounts, stats, _updated, makeWidget) {
  const tone = overallTone(stats);
  const visible = accounts.slice(0, 3);
  const overflow = accounts.length - visible.length;

  const header = row(
    [
      text(title, 14, C.ink, "bold"),
      spacer(),
      pill(`${stats.available}/${stats.total}`, tone.color, tone.bg, {
        size: 11,
        weight: "bold",
        isMono: true,
        padding: [2, 7, 2, 7],
      }),
    ],
    { gap: 4 }
  );

  const rowsWithDividers = [];
  visible.forEach((acc, i) => {
    if (i > 0) rowsWithDividers.push(divider(C.borderSoft));
    rowsWithDividers.push(smallAccountRow(acc));
  });

  const children = [
    header,
    column(rowsWithDividers, { flex: 1, gap: overflow > 0 ? 5 : 6 }),
  ];

  if (overflow > 0) {
    children.push(
      row([spacer(), mono(`+${overflow} 更多`, 10, C.muted, "medium"), spacer()])
    );
  }

  return makeWidget(children, {
    backgroundColor: C.bg,
    padding: 15,
    gap: 6,
  });
}

function mediumVerticalCard(acc) {
  const st = statusMeta(acc);
  const quotaRow = (label, pct) =>
    column(
      [
        row(
          [
            mono(label, 10, C.secondary, "medium"),
            spacer(),
            mono(formatPct(pct), 11.5, valueColor(pct, acc.status), "bold"),
          ],
          { gap: 4 }
        ),
        progressBar(pct, barColor(pct, acc.status), 4.5),
      ],
      { gap: 2 }
    );

  const topSection = column(
    [
      row([platformBadge(acc.platform, false), spacer(), dot(st.dot, 7)], { gap: 4 }),
      column(
        [
          text(acc.name, 12, C.ink, "semibold", { minScale: 0.65 }),
          acc.status === "cooling"
            ? mono(st.label, 10.5, st.color, "semibold", { minScale: 0.7 })
            : text(st.label, 10.5, st.color, "medium"),
        ],
        { gap: 1 }
      ),
    ],
    { gap: 3 }
  );

  const bottomSection = column(
    [
      divider(C.borderSoft),
      quotaRow("5h", acc.fiveHour),
      quotaRow("7d", acc.sevenDay),
    ],
    { gap: 3 }
  );

  return surfaceCard([topSection, spacer(), bottomSection], {
    flex: 1,
    borderRadius: "auto",
    padding: [9, 10, 9, 10],
    gap: 2,
  });
}

function mediumTelemetryRow(acc) {
  const st = statusMeta(acc);
  const statusChip =
    acc.status === "cooling"
      ? mono(acc.cooldown && !acc.cooldown.expired ? acc.cooldown.activeText : "冷却", 10, C.amber, "semibold")
      : acc.status === "disabled"
        ? text("停用", 10, C.muted, "medium")
        : null;

  const meter = (label, pct) =>
    row(
      [
        mono(label, 10, C.muted, "medium"),
        stack("row", [progressBar(pct, barColor(pct, acc.status), 4.5)], { flex: 1, height: 4.5 }),
        row([spacer(), mono(formatPct(pct, true), 10, valueColor(pct, acc.status), "semibold")], { width: 31 }),
      ],
      { width: 84, height: 16, gap: 3 }
    );

  return row(
    [
      dot(st.dot, 6),
      platformBadge(acc.platform, true),
      text(acc.name, 11, C.ink, "semibold", { minScale: 0.65 }),
      spacer(),
      statusChip,
      meter("5h", acc.fiveHour),
      meter("7d", acc.sevenDay),
    ],
    { gap: 5 }
  );
}

function renderMedium(title, accounts, stats, _updated, makeWidget) {
  const tone = overallTone(stats);
  const visible = accounts.length <= 3 ? accounts : accounts.slice(0, 4);
  const overflow = accounts.length - visible.length;
  const baseSummary = platformSummaryText(stats, false);
  const summaryText = overflow > 0
    ? (baseSummary ? `${baseSummary} · +${overflow}` : `+${overflow} 更多`)
    : baseSummary;

  const header = row(
    [
      text(title, 14, C.ink, "bold"),
      summaryText ? text(summaryText, 11, C.secondary, "medium", { minScale: 0.7 }) : null,
      spacer(),
      pill(`${stats.available}/${stats.total} 可用`, tone.color, tone.bg, {
        size: 10.5,
        weight: "bold",
        isMono: true,
        padding: [2, 8, 2, 8],
      }),
    ],
    { gap: 6 }
  );

  if (accounts.length <= 3) {
    const grid = row(accounts.map(mediumVerticalCard), { flex: 1, gap: 8 });
    return makeWidget([header, grid], {
      backgroundColor: C.bg,
      padding: [14, 15, 11, 15],
      gap: 8,
    });
  }

  const rowsWithDividers = [];
  visible.forEach((acc, i) => {
    if (i > 0) rowsWithDividers.push(divider(C.borderSoft));
    rowsWithDividers.push(mediumTelemetryRow(acc));
  });

  const listCard = surfaceCard(rowsWithDividers, {
    flex: 1,
    borderRadius: "auto",
    padding: [8, 11, 8, 11],
    gap: 5,
  });

  return makeWidget([header, listCard], {
    backgroundColor: C.bg,
    padding: [14, 15, 11, 15],
    gap: 8,
  });
}

function kpiCard(
  label,
  value,
  sub,
  { valueColor: valColor = C.ink, accentDot = null, isMonoVal = true, height = 60, padding = [7, 9, 7, 9], valueSize = 14 } = {}
) {
  return surfaceCard(
    [
      row(
        [
          accentDot ? dot(accentDot, 6) : null,
          text(label, 10.5, C.secondary, "medium"),
          spacer(),
        ],
        { gap: 4 }
      ),
      isMonoVal
        ? mono(value, valueSize, valColor, "bold", { minScale: 0.65 })
        : text(value, valueSize, valColor, "bold", { minScale: 0.65 }),
      mono(sub, 10, C.muted, "regular", { minScale: 0.7 }),
    ],
    {
      flex: 1,
      height,
      borderRadius: 12,
      padding,
      gap: 2,
    }
  );
}

function platformBestKpi(stats, platformKey, cardOpts) {
  const p = PLATFORMS[platformKey] || PLATFORMS.other;
  const g = stats.byPlatform[platformKey];
  const label = `${p.label} 最优`;
  if (!g || g.total === 0) {
    return kpiCard(label, "无账号", "0/0", { ...cardOpts, valueColor: C.muted, accentDot: p.color, isMonoVal: false });
  }
  if (!g.best) {
    return kpiCard(label, "无可用", `0/${g.total} 可用`, { ...cardOpts, valueColor: C.amber, accentDot: p.color, isMonoVal: false });
  }
  const val = `${formatPct(g.best.fiveHour)} / ${formatPct(g.best.sevenDay)}`;
  return kpiCard(label, val, `5h / 7d · ${g.available}/${g.total}`, {
    ...cardOpts,
    valueColor: valueColor(g.best.peak, g.best.status),
    accentDot: p.color,
    isMonoVal: true,
  });
}

function buildKpiStrip(
  stats,
  { includePoolCard = false, height = 60, gap = 7, padding = [7, 9, 7, 9], valueSize = 14 } = {}
) {
  const tone = overallTone(stats);
  const cardOpts = { height, padding, valueSize };
  const availCard = kpiCard("可用账号", `${stats.available} / ${stats.total}`, platformSummaryText(stats, true) || "—", {
    ...cardOpts,
    valueColor: tone.color,
    accentDot: tone.color,
    isMonoVal: true,
  });

  const claudeCard = platformBestKpi(stats, "claude", cardOpts);
  const thirdKey = stats.byPlatform.gemini.total === 0 && stats.byPlatform.other.total > 0 ? "other" : "gemini";
  const thirdCard = platformBestKpi(stats, thirdKey, cardOpts);

  const cards = [availCard, claudeCard, thirdCard];

  if (includePoolCard) {
    const issueLabel =
      stats.cooling === 0 && stats.disabled === 0
        ? "全部正常"
        : `${stats.cooling} 冷却 · ${stats.disabled} 停用`;
    const issueColor = stats.cooling > 0 ? C.amber : stats.disabled > 0 ? C.secondary : C.green;
    cards.push(
      kpiCard("池状态", issueLabel, `总计 ${stats.total} 账号`, {
        ...cardOpts,
        valueColor: issueColor,
        accentDot: issueColor,
        isMonoVal: false,
      })
    );
  }

  return row(cards, { height, gap });
}

function detailedMetricBlock(label, pct, resetObj, status, dense = false) {
  const resetText = resetObj ? resetObj.text : "—";
  const resetColor = resetObj && resetObj.expired ? C.muted : C.secondary;
  const blockH = dense ? 25 : 29;
  return column(
    [
      row(
        [
          mono(label, 10.5, C.secondary, "semibold"),
          mono(formatPct(pct), dense ? 12 : 13.5, valueColor(pct, status), "bold"),
          spacer(),
          mono(resetText, 10, resetColor, "regular"),
        ],
        { gap: 4 }
      ),
      progressBar(pct, barColor(pct, status), 5),
    ],
    { flex: 1, height: blockH, gap: dense ? 3 : 4 }
  );
}

function fableMetricRow(acc) {
  const resetText = acc.fableReset ? acc.fableReset.text : "—";
  return row(
    [
      mono("Fable", 10, C.secondary, "semibold"),
      mono(formatPct(acc.fable), 10, valueColor(acc.fable, acc.status), "bold"),
      stack("row", [progressBar(acc.fable, barColor(acc.fable, acc.status), 4.5)], { flex: 1, height: 4.5 }),
      mono(resetText, 10, C.muted, "regular"),
    ],
    { height: 17, gap: 5 }
  );
}

function detailedAccountCard(acc, { dense = false, showSample = true, cardFlex = false } = {}) {
  const st = statusMeta(acc);
  const topRow = row(
    [
      platformBadge(acc.platform, false),
      text(acc.name, dense ? 11.5 : 13, C.ink, "semibold", { minScale: 0.65 }),
      spacer(),
      pill(st.label, st.color, st.bg, {
        size: 10.5,
        isMono: acc.status === "cooling",
        dotColor: st.dot,
        padding: dense ? [1.5, 6, 1.5, 6] : [2, 7, 2, 7],
      }),
    ],
    { gap: 6 }
  );

  const metricsRow = row(
    [
      detailedMetricBlock("5h", acc.fiveHour, acc.fiveHourReset, acc.status, dense),
      detailedMetricBlock("7d", acc.sevenDay, acc.sevenDayReset, acc.status, dense),
    ],
    { height: dense ? 25 : 29, gap: 12 }
  );

  const children = [topRow, metricsRow];
  if (acc.hasFable) {
    children.push(fableMetricRow(acc));
  }
  if (showSample && acc.sampleMeta && !(dense && acc.hasFable)) {
    if (cardFlex && !dense) children.push(spacer());
    children.push(
      row(
        [
          mono(acc.sampleMeta, 10, C.muted, "regular"),
          spacer(),
        ],
        { gap: 4 }
      )
    );
  }

  return surfaceCard(children, {
    ...(cardFlex ? { flex: 1 } : {}),
    borderRadius: 14,
    padding: dense ? [6, 10, 6, 10] : [8, 12, 8, 12],
    gap: dense ? 4 : 5,
  });
}

function renderLarge(title, scope, host, accounts, stats, updated, makeWidget) {
  const tone = overallTone(stats);
  const visible = accounts.slice(0, 4);
  const overflow = accounts.length - visible.length;
  const hasAnySample = visible.some(a => Boolean(a.sampleMeta));
  const hasAnyFable = visible.some(a => a.hasFable);
  const dense = visible.length >= 4 || (visible.length === 3 && (hasAnySample || hasAnyFable));
  const showSample = visible.length <= 3;

  const header = row(
    [
      text(title, 16, C.ink, "bold"),
      pill(scope.toUpperCase(), C.secondary, C.surfaceAlt, {
        size: 10,
        isMono: true,
        padding: [2, 6, 2, 6],
        borderRadius: 5,
        borderColor: C.border,
      }),
      spacer(),
      pill(`${stats.available}/${stats.total} 可用`, tone.color, tone.bg, {
        size: 11,
        weight: "bold",
        isMono: true,
        dotColor: tone.color,
        padding: [2, 8, 2, 8],
      }),
    ],
    { gap: 6 }
  );

  const kpiStrip = buildKpiStrip(stats, {
    includePoolCard: false,
    height: 60,
    gap: 7,
    padding: [7, 9, 7, 9],
    valueSize: 14,
  });
  const accountList = column(
    visible.map(acc => detailedAccountCard(acc, { dense, showSample, cardFlex: visible.length <= 3 })),
    { flex: 1, gap: visible.length >= 4 ? 5 : dense ? 6 : 8 }
  );

  const footer = row(
    [
      mono(overflow > 0 ? `${host} · +${overflow} 更多` : host, 10, C.muted, "regular"),
      spacer(),
      timeDate(updated, 10, C.muted),
    ],
    { gap: 6 }
  );

  return makeWidget([header, kpiStrip, accountList, footer], {
    backgroundColor: C.bg,
    padding: [16, 16, 14, 16],
    gap: visible.length >= 4 ? 6 : 8,
  });
}

function renderExtraLarge(title, scope, host, accounts, stats, updated, makeWidget) {
  const tone = overallTone(stats);
  const visible = accounts.slice(0, 6);
  const overflow = accounts.length - visible.length;
  const dense = visible.length > 4;
  const showSample = visible.length <= 4;
  const summary = platformSummaryText(stats, false);

  const header = row(
    [
      text(title, 17, C.ink, "bold"),
      pill(scope.toUpperCase(), C.secondary, C.surfaceAlt, {
        size: 10,
        isMono: true,
        padding: [2, 6, 2, 6],
        borderRadius: 5,
        borderColor: C.border,
      }),
      summary ? text(summary, 11, C.secondary, "medium") : null,
      spacer(),
      pill(`${stats.available}/${stats.total} 可用`, tone.color, tone.bg, {
        size: 11,
        weight: "bold",
        isMono: true,
        dotColor: tone.color,
        padding: [3, 9, 3, 9],
      }),
    ],
    { gap: 8 }
  );

  const kpiStrip = buildKpiStrip(stats, {
    includePoolCard: true,
    height: 62,
    gap: 8,
    padding: [8, 10, 8, 10],
    valueSize: 14.5,
  });

  const gridRows = [];
  for (let i = 0; i < visible.length; i += 2) {
    const leftCard = detailedAccountCard(visible[i], { dense, showSample, cardFlex: true });
    const rightCard = visible[i + 1]
      ? detailedAccountCard(visible[i + 1], { dense, showSample, cardFlex: true })
      : column([spacer()], { flex: 1 });
    gridRows.push(row([leftCard, rightCard], { flex: 1, gap: 8, alignItems: "center" }));
  }

  const footer = row(
    [
      mono(overflow > 0 ? `${host} · +${overflow} 更多` : host, 10, C.muted, "regular"),
      spacer(),
      timeDate(updated, 10, C.muted),
    ],
    { gap: 6 }
  );

  return makeWidget([header, kpiStrip, column(gridRows, { flex: 1, gap: dense ? 6 : 8 }), footer], {
    backgroundColor: C.bg,
    padding: [18, 18, 16, 18],
    gap: 10,
  });
}

// ---------------------------------------------------------------------------
// Lock Screen (Accessory) Views
// ---------------------------------------------------------------------------

function renderAccessoryRectangular(accounts, makeWidget) {
  const visible = accounts.slice(0, 3);
  const rows = visible.map(acc => {
    const st = statusMeta(acc);
    const p = PLATFORMS[acc.platform] || PLATFORMS.other;
    const rightText =
      acc.status === "cooling"
        ? st.shortLabel
        : acc.status === "disabled"
          ? "停用"
          : `${formatPct(acc.fiveHour, true)}/${formatPct(acc.sevenDay, true)}`;

    return row(
      [
        symbol(st.symbol, 9, st.dot),
        mono(p.short, 10, p.color, "bold"),
        text(acc.name, 10.5, C.ink, "medium", { minScale: 0.6 }),
        spacer(),
        mono(rightText, 10, acc.status === "cooling" ? C.amber : C.ink, "semibold"),
      ],
      { gap: 4 }
    );
  });

  return makeWidget([spacer(), column(rows, { gap: 3 }), spacer()], { padding: [2, 2, 2, 2] });
}

function renderAccessoryInline(stats, makeWidget) {
  const parts = [`账号 ${stats.available}/${stats.total}`];
  for (const key of ["claude", "gemini", "other"]) {
    const g = stats.byPlatform[key];
    if (!g || g.total === 0) continue;
    const p = PLATFORMS[key];
    if (g.best) {
      parts.push(`${p.short} ${formatPct(g.best.fiveHour, true)}/${formatPct(g.best.sevenDay, true)}`);
    } else if (g.cooling > 0) {
      parts.push(`${p.short} 冷却`);
    } else {
      parts.push(`${p.short} 停用`);
    }
  }
  return makeWidget([text(parts.join(" · "), 12, C.ink, "medium")]);
}

function renderAccessoryCircular(stats, makeWidget) {
  const tone = overallTone(stats);
  return makeWidget(
    [
      spacer(),
      row([
        spacer(),
        column(
          [
            mono(`${stats.available}/${stats.total}`, 17, tone.color, "bold", { minScale: 0.6 }),
            text("可用", 10, C.secondary, "medium"),
          ],
          { alignItems: "center", gap: 1 }
        ),
        spacer(),
      ]),
      spacer(),
    ],
    { padding: 4 }
  );
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------

export default async function (ctx) {
  const env = ctx?.env || {};
  const family = ctx?.widgetFamily || "systemMedium";
  const baseUrl = String(env.BASE_URL || "").trim().replace(/\/+$/, "");
  const apiKey = String(env.API_KEY || "").trim();
  const policy = String(env.POLICY || "").trim();
  const title = String(env.TITLE || "").trim() || DEFAULT_TITLE;
  const refreshMinutes = parseRefreshMinutes(env.REFRESH_MINUTES);

  const updated = new Date();
  const nowMs = updated.getTime();
  const refreshAfter = new Date(nowMs + refreshMinutes * 60 * 1000).toISOString();
  const makeWidget = (children, props = {}) => ({
    type: "widget",
    children: (children || []).filter(Boolean),
    refreshAfter,
    ...props,
  });

  if (!baseUrl || !apiKey) {
    return renderErrorWidget(
      family,
      title,
      {
        title: "未配置",
        message: "在模块 env 填写 BASE_URL 与 API_KEY",
        tone: C.amber,
        bg: C.amberBg,
        icon: "slider.horizontal.3",
      },
      "",
      updated,
      makeWidget
    );
  }

  const host = extractHost(baseUrl);
  const result = await fetchQuota(ctx, baseUrl, apiKey, policy);
  if (!result.ok) {
    return renderErrorWidget(family, title, result, host, updated, makeWidget);
  }

  const accounts = normalizeAccounts(result.rawAccounts, nowMs);
  const stats = computeStats(accounts);

  if (family === "accessoryInline") return renderAccessoryInline(stats, makeWidget);
  if (family === "accessoryCircular") return renderAccessoryCircular(stats, makeWidget);
  if (family === "accessoryRectangular") return renderAccessoryRectangular(accounts, makeWidget);
  if (family === "systemSmall") return renderSmall(title, accounts, stats, updated, makeWidget);
  if (family === "systemLarge") return renderLarge(title, result.scope, host, accounts, stats, updated, makeWidget);
  if (family === "systemExtraLarge") return renderExtraLarge(title, result.scope, host, accounts, stats, updated, makeWidget);
  return renderMedium(title, accounts, stats, updated, makeWidget);
}
