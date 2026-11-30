// Egern generic widget: ClaudeProxy Key usage, quotas, 24h traffic & recent requests.
// env: BASE_URL (required), API_KEY (required), POLICY (optional), TITLE (optional), REFRESH_MINUTES (optional, 1-60, default 5).

const HTTP_TIMEOUT = 10000;
const DEFAULT_REFRESH_MINUTES = 5;
const BAR_COUNT = 24;

const WINDOW_LABELS = {
  "5h": "5h",
  day: "今日",
  week: "本周",
  month: "本月",
  total: "总额",
};

const WINDOW_SHORT = {
  "5h": "5h",
  day: "日",
  week: "周",
  month: "月",
  total: "总",
};

const WINDOW_ORDER = {
  "5h": 0,
  day: 1,
  week: 2,
  month: 3,
  total: 4,
};

const pair = (light, dark) => ({ light, dark });
const C = {
  bg: pair("#FAFAFA", "#000000"),
  surface: pair("#FFFFFF", "#0A0A0A"),
  surfaceAlt: pair("#F4F4F5", "#111111"),
  border: pair("#EAEAEA", "#1F1F1F"),
  borderSoft: pair("#F0F0F0", "#171717"),
  track: pair("#EAEAEA", "#1E1E1E"),
  barFill: pair("#171717", "#EDEDED"),
  barEmpty: pair("#EAEAEA", "#1A1A1A"),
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

// ── DSL Primitives ──────────────────────────────────────────────────────────

const clean = items => (items || []).filter(Boolean);

const stack = (direction, children, props = {}) => ({
  type: "stack",
  direction,
  alignItems: "center",
  children: clean(children),
  ...props,
});

const row = (children, props = {}) => stack("row", children, props);
const column = (children, props = {}) => stack("column", children, { alignItems: "start", ...props });
const spacer = () => ({ type: "spacer" });

const text = (value, size, color, weight = "regular", props = {}) => ({
  type: "text",
  text: String(value),
  font: { size: Number(size), weight },
  textColor: color,
  maxLines: 1,
  minScale: 0.7,
  ...props,
});

const mono = (value, size, color, weight = "regular", props = {}) => ({
  type: "text",
  text: String(value),
  font: { family: "Menlo", size: Number(size), weight },
  textColor: color,
  maxLines: 1,
  minScale: 0.7,
  ...props,
});

function formatClock(iso) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const timeDate = (iso, size, color) => mono(formatClock(iso), size, color, "regular");

const symbol = (name, size, color) => ({
  type: "image",
  src: `sf-symbol:${name}`,
  width: Number(size),
  height: Number(size),
  color,
});

const dot = (size, color) => symbol("circle.fill", size, color);

const hDivider = (color = C.borderSoft) => row([spacer()], { height: 1, backgroundColor: color });
const vDivider = (height = 22, color = C.borderSoft) => column([spacer()], { width: 1, height, backgroundColor: color });

const pill = (label, color, bg, size = 10, useMono = false, weight = "bold", props = {}) =>
  row([(useMono ? mono : text)(label, size, color, weight)], {
    padding: [2, 6, 2, 6],
    backgroundColor: bg,
    borderRadius: 6,
    ...props,
  });

const card = (children, props = {}) =>
  column(children, {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 14,
    ...props,
  });

// ── Formatters ──────────────────────────────────────────────────────────────

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function stripZero(str) {
  return str.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}

function fmtUsd(value, mode = "compact") {
  const v = num(value, 0);
  if (v <= 0) return mode === "full" ? "$0.00" : "$0";
  if (v < 0.005) return "<$0.01";
  if (v < 1) return `$${v.toFixed(2)}`;
  if (mode === "full") return `$${v.toFixed(2)}`;
  if (mode === "hero") {
    if (v >= 10000) return `$${stripZero((v / 1000).toFixed(1))}K`;
    if (v >= 1000) return `$${Math.round(v)}`;
    return `$${stripZero(v.toFixed(1))}`;
  }
  if (v >= 10000) return `$${stripZero((v / 1000).toFixed(1))}K`;
  if (v >= 100) return `$${Math.round(v)}`;
  return `$${stripZero(v.toFixed(1))}`;
}

function fmtNum(value) {
  const v = Math.max(0, num(value, 0));
  if (v < 1000) return String(Math.round(v));
  if (v < 999500) {
    const k = v / 1e3;
    return k >= 100 ? `${Math.round(k)}K` : `${stripZero(k.toFixed(1))}K`;
  }
  if (v < 999500000) {
    const m = v / 1e6;
    return m >= 100 ? `${Math.round(m)}M` : `${stripZero(m.toFixed(1))}M`;
  }
  const b = v / 1e9;
  return b >= 100 ? `${Math.round(b)}B` : `${stripZero(b.toFixed(1))}B`;
}

function fmtDuration(ms) {
  if (ms === null || ms === undefined) return "—";
  const v = Number(ms);
  if (!Number.isFinite(v) || v < 0) return "—";
  if (v < 1000) return `${Math.round(v)}ms`;
  if (v < 59950) return `${stripZero((v / 1000).toFixed(1))}s`;
  const totalSec = Math.round(v / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return s > 0 ? `${m}m${s}s` : `${m}m`;
}

function fmtRelative(iso, nowMs) {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "刚刚";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return `${Math.floor(diffSec / 86400)}d`;
}

function fmtReset(iso, windowKey, nowMs, compact = true) {
  if (!iso) {
    if (windowKey === "5h") return compact ? "空闲" : "未开启";
    return "";
  }
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diffMs = ts - nowMs;
  if (diffMs <= 0) return "即将重置";
  if (diffMs < 60000) return "<1m";
  if (diffMs < 3600000) return `${Math.ceil(diffMs / 60000)}m`;
  if (diffMs < 86400000) {
    const h = Math.floor(diffMs / 3600000);
    const m = Math.floor((diffMs % 3600000) / 60000);
    return m > 0 ? `${h}h${m}m` : `${h}h`;
  }
  const d = Math.floor(diffMs / 86400000);
  const h = Math.floor((diffMs % 86400000) / 3600000);
  return h > 0 ? `${d}d${h}h` : `${d}d`;
}

function fmtSuccessRate(rate, errors) {
  if (rate === null || !Number.isFinite(rate)) return "—";
  if (errors === 0) return "100%";
  const rounded = rate.toFixed(1);
  if (rounded === "100.0") return "99.9%";
  return `${rounded}%`;
}

function fmtMeter(value, meter, mode = "compact") {
  if (meter === "tokens") return fmtNum(value);
  if (meter === "requests") return `${fmtNum(value)}次`;
  return fmtUsd(value, mode);
}

function shortModel(model, compact = false) {
  const raw = String(model || "").trim().replace(/^models\//i, "");
  if (!raw) return "—";
  if (!compact) return raw;
  return raw
    .replace(/^claude-(?=(sonnet|opus|haiku))/i, "")
    .replace(/-202\d{5}$/, "");
}

function extractHost(baseUrl) {
  return String(baseUrl || "")
    .replace(/^https?:\/\//i, "")
    .split("/")[0];
}

function parseRefreshMinutes(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return DEFAULT_REFRESH_MINUTES;
  const n = Number(s);
  if (!Number.isFinite(n)) return DEFAULT_REFRESH_MINUTES;
  return Math.min(60, Math.max(1, Math.round(n)));
}

// ── Scope & Tone Helpers ────────────────────────────────────────────────────

function scopeMeta(scope) {
  const key = String(scope || "").trim().toLowerCase();
  if (!key) return { key: "", label: "", badge: "全局", short: "", color: C.secondary, bg: C.surfaceAlt };
  if (key === "claude" || key === "anthropic") {
    return { key, label: "Claude", badge: "CLAUDE", short: "C", color: C.claude, bg: C.claudeBg };
  }
  if (key === "gemini" || key === "google") {
    return { key, label: "Gemini", badge: "GEMINI", short: "G", color: C.blue, bg: C.blueBg };
  }
  if (key === "openai" || key === "codex" || key === "gpt") {
    return { key, label: "OpenAI", badge: key.toUpperCase(), short: "O", color: C.green, bg: C.greenBg };
  }
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  return { key, label, badge: key.toUpperCase(), short: label.charAt(0), color: C.secondary, bg: C.surfaceAlt };
}

function quotaTone(ratio) {
  if (ratio === null) return { color: C.secondary, bg: C.surfaceAlt, bar: C.barFill };
  if (ratio >= 0.9) return { color: C.red, bg: C.redBg, bar: C.red };
  if (ratio >= 0.7) return { color: C.amber, bg: C.amberBg, bar: C.amber };
  if (ratio > 0) return { color: C.green, bg: C.greenBg, bar: C.green };
  return { color: C.muted, bg: C.surfaceAlt, bar: C.green };
}

function successTone(rate) {
  if (rate === null) return { color: C.muted, bg: C.surfaceAlt };
  if (rate >= 98) return { color: C.green, bg: C.greenBg };
  if (rate >= 90) return { color: C.amber, bg: C.amberBg };
  return { color: C.red, bg: C.redBg };
}

function concurrencyBadge(conc, keyStatus, compact = false) {
  if (keyStatus !== "active") {
    const label = keyStatus === "expired" ? "已过期" : keyStatus === "revoked" ? "已吊销" : "已禁用";
    return { label, color: C.red, bg: C.redBg };
  }
  if (conc.queued > 0) {
    const label = conc.limit > 0 ? `${conc.inflight}/${conc.limit} +${conc.queued}` : `排队 ${conc.queued}`;
    return { label, color: C.amber, bg: C.amberBg };
  }
  if (conc.limit > 0) {
    const saturated = conc.inflight >= conc.limit;
    const active = conc.inflight > 0;
    const label = compact ? `${conc.inflight}/${conc.limit}` : active ? `${conc.inflight}/${conc.limit} 并发` : `0/${conc.limit} 空闲`;
    return {
      label,
      color: saturated ? C.amber : active ? C.blue : C.muted,
      bg: saturated ? C.amberBg : active ? C.blueBg : C.surfaceAlt,
    };
  }
  if (conc.inflight > 0) {
    return { label: compact ? `${conc.inflight}活跃` : `${conc.inflight} 并发`, color: C.blue, bg: C.blueBg };
  }
  return { label: "空闲", color: C.muted, bg: C.surfaceAlt };
}

function overallDotColor(state) {
  if (state.keyStatus !== "active") return C.red;
  if (state.quotas.some(q => q.ratio !== null && q.ratio >= 1)) return C.red;
  if (state.concurrency.queued > 0) return C.amber;
  if (state.concurrency.limit > 0 && state.concurrency.inflight >= state.concurrency.limit) return C.amber;
  if (state.quotas.some(q => q.ratio !== null && q.ratio >= 0.85)) return C.amber;
  return C.green;
}

// ── Network & Data Processing ───────────────────────────────────────────────

async function fetchJson(ctx, url, headers, policy) {
  try {
    const opts = { timeout: HTTP_TIMEOUT, headers };
    if (policy) opts.policy = policy;
    const res = await ctx.http.get(url, opts);
    const status = num(res.status, 0);
    let data = null;
    try {
      const body = await res.text();
      if (body) data = JSON.parse(body);
    } catch (_) {
      data = null;
    }
    if (status >= 200 && status < 300) {
      if (data && typeof data === "object") return { ok: true, status, data };
      return { ok: false, status, code: "invalid_json", message: "响应数据格式异常" };
    }
    const rawErr = data?.error?.message || data?.message || (typeof data?.error === "string" ? data.error : "");
    return { ok: false, status, code: `http_${status}`, message: String(rawErr || "") };
  } catch (err) {
    return { ok: false, status: 0, code: "network", message: String(err?.message || err || "") };
  }
}

function normalizeQuotas(rawList, nowMs) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter(item => item && typeof item === "object")
    .map((item, idx) => {
      const windowKey = String(item.window || "total");
      const scope = scopeMeta(item.scope);
      const meter = String(item.meter || "cost_usd");
      const used = Math.max(0, num(item.used, 0));
      const limit = Math.max(0, num(item.limit, 0));
      const unlimited = limit <= 0;
      const remaining = unlimited
        ? null
        : item.remaining !== null && item.remaining !== undefined
          ? Math.max(0, num(item.remaining, 0))
          : Math.max(0, limit - used);
      const ratio = unlimited ? null : used / limit;
      const pct = ratio === null ? null : Math.min(999, Math.round(ratio * 100));
      const winLabel = WINDOW_LABELS[windowKey] || windowKey;
      const winShort = WINDOW_SHORT[windowKey] || windowKey;
      const title = scope.label ? `${scope.label} ${winLabel}` : `${winLabel} 额度`;
      const compactTitle = scope.label ? `${scope.label} ${winLabel}` : winLabel;
      const shortTag = scope.short ? `${scope.short}${winShort}` : winShort;
      const usedStr = fmtMeter(used, meter, "compact");
      const limitStr = unlimited ? "不限" : fmtMeter(limit, meter, "compact");
      const remStr = remaining === null ? "" : fmtMeter(remaining, meter, "compact");
      return {
        idx,
        windowKey,
        winLabel,
        winShort,
        scope,
        meter,
        used,
        limit,
        unlimited,
        remaining,
        ratio,
        pct,
        pctLabel: pct === null ? "无上限" : `${pct}%`,
        title,
        compactTitle,
        shortTag,
        pairText: unlimited ? usedStr : `${usedStr}/${limitStr}`,
        spacedPairText: unlimited ? `已用 ${usedStr}` : `${usedStr} / ${limitStr}`,
        remStr,
        resetCompact: fmtReset(item.reset_at, windowKey, nowMs, true),
        resetFull: fmtReset(item.reset_at, windowKey, nowMs, false),
        tone: quotaTone(ratio),
      };
    })
    .sort((a, b) => {
      if (a.unlimited !== b.unlimited) return a.unlimited ? 1 : -1;
      const ra = a.ratio ?? -1;
      const rb = b.ratio ?? -1;
      if (Math.abs(rb - ra) > 0.0001) return rb - ra;
      const wa = WINDOW_ORDER[a.windowKey] ?? 99;
      const wb = WINDOW_ORDER[b.windowKey] ?? 99;
      if (wa !== wb) return wa - wb;
      return a.idx - b.idx;
    });
}

function parseUsage(data) {
  const seriesList = Array.isArray(data?.series) ? data.series : [];
  const target = seriesList.find(s => s?.name === "total") || seriesList[0];
  const points = Array.isArray(target?.points) ? target.points : [];

  let totalCost = 0;
  let totalRequests = 0;
  let totalErrors = 0;
  let totalTokens = 0;
  let latestP50 = null;
  let latestTtfbP95 = null;

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const bucket = Array.isArray(pt) ? pt[1] : null;
    if (!bucket || typeof bucket !== "object") continue;
    totalCost += Math.max(0, num(bucket.cost, 0));
    totalRequests += Math.max(0, num(bucket.requests, 0));
    totalErrors += Math.max(0, num(bucket.errors, 0));
    totalTokens += Math.max(0, num(bucket.tokens, 0));
  }

  for (let i = points.length - 1; i >= 0; i--) {
    const pt = points[i];
    const bucket = Array.isArray(pt) ? pt[1] : null;
    if (!bucket || typeof bucket !== "object") continue;
    if (num(bucket.requests, 0) > 0) {
      if (bucket.latency_p50 !== null && bucket.latency_p50 !== undefined) latestP50 = num(bucket.latency_p50, null);
      if (bucket.ttfb_p95 !== null && bucket.ttfb_p95 !== undefined) latestTtfbP95 = num(bucket.ttfb_p95, null);
      break;
    }
  }

  const successRate = totalRequests > 0
    ? Math.max(0, Math.min(100, ((totalRequests - totalErrors) / totalRequests) * 100))
    : null;

  const sliced = points.slice(-BAR_COUNT).map(pt => {
    const ts = Array.isArray(pt) ? num(pt[0], 0) : 0;
    const b = Array.isArray(pt) && pt[1] && typeof pt[1] === "object" ? pt[1] : {};
    return {
      ts,
      cost: Math.max(0, num(b.cost, 0)),
      requests: Math.max(0, num(b.requests, 0)),
      errors: Math.max(0, num(b.errors, 0)),
      tokens: Math.max(0, num(b.tokens, 0)),
    };
  });

  const padLen = Math.max(0, BAR_COUNT - sliced.length);
  const bars = [
    ...Array.from({ length: padLen }, () => ({ ts: 0, cost: 0, requests: 0, errors: 0, tokens: 0 })),
    ...sliced,
  ];

  const maxCost = bars.reduce((m, b) => Math.max(m, b.cost), 0);
  const maxReq = bars.reduce((m, b) => Math.max(m, b.requests), 0);
  const barMetric = maxCost > 0 ? "cost" : "requests";
  const barMax = maxCost > 0 ? maxCost : maxReq;

  let lastActiveIdx = -1;
  for (let i = bars.length - 1; i >= 0; i--) {
    if (bars[i].requests > 0 || bars[i].cost > 0) {
      lastActiveIdx = i;
      break;
    }
  }

  return {
    totalCost,
    totalRequests,
    totalErrors,
    totalTokens,
    successRate,
    successLabel: fmtSuccessRate(successRate, totalErrors),
    successTone: successTone(successRate),
    latestP50,
    latestTtfbP95,
    bars,
    barMetric,
    barMax,
    lastActiveIdx,
  };
}

function parseRequests(data, nowMs) {
  const raw = Array.isArray(data?.items) ? data.items : [];
  return raw.slice(0, 5).map(item => {
    const status = num(item?.status, 0);
    const outcome = String(item?.outcome || "").toLowerCase();
    let tone = C.green;
    if (outcome === "ok" || (!outcome && status >= 200 && status < 300)) {
      tone = C.green;
    } else if (status === 429 || outcome === "rate_limited" || outcome === "timeout" || outcome === "cancelled") {
      tone = C.amber;
    } else {
      tone = C.red;
    }
    const tokens =
      Math.max(0, num(item?.input_tokens, 0)) +
      Math.max(0, num(item?.output_tokens, 0)) +
      Math.max(0, num(item?.cache_read_tokens, 0)) +
      Math.max(0, num(item?.cache_creation_tokens, 0));
    const proto = scopeMeta(item?.protocol);
    return {
      statusLabel: status > 0 ? String(status) : (outcome || "ERR").toUpperCase(),
      tone,
      model: String(item?.model || "—"),
      compactModel: shortModel(item?.model, true),
      fullModel: shortModel(item?.model, false),
      proto,
      ttfbMs: item?.ttfb_ms !== undefined && item?.ttfb_ms !== null ? num(item.ttfb_ms, null) : null,
      durationMs: item?.duration_ms !== undefined && item?.duration_ms !== null ? num(item.duration_ms, null) : null,
      tokens,
      costUsd: Math.max(0, num(item?.cost_usd, 0)),
      ago: fmtRelative(item?.finished_at || item?.started_at, nowMs),
    };
  });
}

// ── Visual Components ───────────────────────────────────────────────────────

function progressBar(ratio, tone, height = 4, props = {}) {
  const radius = height / 2;
  if (ratio === null || !Number.isFinite(ratio) || ratio <= 0) {
    return row([spacer()], {
      height,
      backgroundColor: C.track,
      borderRadius: radius,
      ...props,
    });
  }
  const clamped = Math.min(1, Math.max(0, ratio));
  if (clamped >= 0.995) {
    return row([spacer()], {
      height,
      backgroundColor: tone,
      borderRadius: radius,
      ...props,
    });
  }
  const filled = Math.max(25, Math.min(975, Math.round(clamped * 1000)));
  const rest = 1000 - filled;
  return row(
    [
      row([spacer()], { flex: filled, height, backgroundColor: tone, borderRadius: radius }),
      row([spacer()], { flex: rest, height }),
    ],
    {
      height,
      gap: 0,
      backgroundColor: C.track,
      borderRadius: radius,
      ...props,
    },
  );
}

function usageBarChart(usage, height = 30, gap = 2, barRadius = 1) {
  const bars = usage?.bars || Array.from({ length: BAR_COUNT }, () => ({ cost: 0, requests: 0, errors: 0 }));
  const metric = usage?.barMetric || "cost";
  const maxVal = usage?.barMax || 0;
  const lastIdx = usage?.lastActiveIdx ?? -1;

  const cols = bars.map((bar, idx) => {
    const val = metric === "cost" ? bar.cost : bar.requests;
    const active = bar.requests > 0 || bar.cost > 0;
    const barH = active && maxVal > 0
      ? Math.min(height, Math.max(4, Math.round((val / maxVal) * height)))
      : 2;
    const topH = Math.max(0, height - barH);

    let color = C.barEmpty;
    if (active) {
      const errRate = bar.requests > 0 ? bar.errors / bar.requests : 0;
      if (idx === lastIdx) {
        color = errRate >= 0.25 ? C.amber : C.blue;
      } else if (errRate >= 0.05) {
        color = C.amber;
      } else {
        color = C.barFill;
      }
    }

    const r = Math.min(barRadius, barH / 2);
    const parts = [];
    if (topH > 0) parts.push(row([spacer()], { height: topH }));
    parts.push(row([spacer()], { height: barH, backgroundColor: color, borderRadius: r }));
    return column(parts, { flex: 1, height, gap: 0 });
  });

  return row(cols, { height, gap, alignItems: "end" });
}

function kpiCell(label, value, color = C.ink) {
  return column(
    [
      text(label, 10, C.muted, "medium"),
      mono(value, 14.5, color, "bold", { minScale: 0.65 }),
    ],
    { flex: 1, height: 32, alignItems: "center", gap: 1 },
  );
}

function kpiStrip(state) {
  const conc = state.concurrency;
  const concVal = conc.limit > 0 ? `${conc.inflight}/${conc.limit}` : String(conc.inflight);
  const concColor = conc.queued > 0 || (conc.limit > 0 && conc.inflight >= conc.limit)
    ? C.amber
    : conc.inflight > 0
      ? C.blue
      : C.ink;

  const fourthLabel = state.usage ? "24h 成功" : "状态";
  const fourthVal = state.usage
    ? state.usage.successLabel
    : state.keyStatus === "active"
      ? "正常"
      : "异常";
  const fourthColor = state.usage
    ? state.usage.successTone.color
    : state.keyStatus === "active"
      ? C.green
      : C.red;

  return card(
    [
      row(
        [
          kpiCell("并发", concVal, concColor),
          vDivider(24),
          kpiCell("RPM", fmtNum(state.live.rpm), state.live.rpm > 0 ? C.ink : C.secondary),
          vDivider(24),
          kpiCell("TPM", fmtNum(state.live.tpm), state.live.tpm > 0 ? C.ink : C.secondary),
          vDivider(24),
          kpiCell(fourthLabel, fourthVal, fourthColor),
        ],
        { height: 32, gap: 2 },
      ),
    ],
    { padding: [5, 4, 5, 4], borderRadius: 12 },
  );
}

function quotaRowSmall(q) {
  const topLine = row(
    [
      dot(6, q.scope.key ? q.scope.color : C.secondary),
      text(q.compactTitle, 11.5, C.ink, "semibold", { minScale: 0.7 }),
      spacer(),
      mono(q.pctLabel, 12.5, q.tone.color, "bold"),
    ],
    { gap: 4 },
  );
  const bar = progressBar(q.ratio, q.tone.bar, 5);
  const subLine = row(
    [
      mono(q.spacedPairText, 10, C.secondary, "regular", { minScale: 0.7 }),
      spacer(),
      q.resetCompact ? mono(q.resetCompact, 10, C.muted) : null,
    ],
    { gap: 4 },
  );
  return column([topLine, bar, subLine], { gap: 2 });
}

function quotaRowMedium(q, showSubline = true) {
  const bar = progressBar(q.ratio, q.tone.bar, 4.5);
  if (!showSubline) {
    return column(
      [
        row(
          [
            dot(5.5, q.scope.key ? q.scope.color : C.secondary),
            text(q.compactTitle, 11, C.ink, "semibold", { minScale: 0.65 }),
            spacer(),
            mono(q.pairText, 10, C.secondary, "regular", { minScale: 0.65 }),
            mono(q.pctLabel, 11.5, q.tone.color, "bold"),
          ],
          { gap: 4 },
        ),
        bar,
      ],
      { gap: 2.5 },
    );
  }
  const topLine = row(
    [
      dot(5.5, q.scope.key ? q.scope.color : C.secondary),
      text(q.compactTitle, 11.5, C.ink, "semibold", { minScale: 0.7 }),
      spacer(),
      mono(q.pctLabel, 12, q.tone.color, "bold"),
    ],
    { gap: 4 },
  );
  const subLine = row(
    [
      mono(q.pairText, 10, C.secondary, "regular", { minScale: 0.7 }),
      spacer(),
      q.resetCompact ? mono(q.resetCompact, 10, C.muted) : null,
    ],
    { gap: 4 },
  );
  return column([topLine, bar, subLine], { gap: 2 });
}

function quotaRowWide(q, barHeight = 5.5) {
  const metaParts = [q.spacedPairText, q.resetCompact].filter(Boolean);

  return column(
    [
      row(
        [
          pill(q.scope.badge, q.scope.color, q.scope.bg, 9.5, true, "bold", {
            padding: [2, 5, 2, 5],
            borderRadius: 5,
          }),
          text(q.winLabel, 11.5, C.ink, "semibold"),
          spacer(),
          mono(metaParts.join(" · "), 10.5, C.secondary, "regular", { minScale: 0.65 }),
          mono(q.pctLabel, 12.5, q.tone.color, "bold"),
        ],
        { gap: 5 },
      ),
      progressBar(q.ratio, q.tone.bar, barHeight),
    ],
    { gap: 3 },
  );
}

function quotasCard(state, maxRows = 4, barHeight = 5.5) {
  const shown = state.quotas.slice(0, maxRows);
  const extra = Math.max(0, state.quotas.length - shown.length);

  if (!shown.length) {
    return card(
      [
        row([
          text("额度窗口", 11.5, C.secondary, "semibold"),
          spacer(),
          text("未配置额度上限", 10.5, C.muted),
        ]),
      ],
      { padding: [9, 12, 9, 12], borderRadius: 14 },
    );
  }

  return card(
    [
      extra > 0
        ? row([
            text("额度窗口", 11, C.secondary, "semibold"),
            spacer(),
            mono(`+${extra} 项`, 10, C.muted),
          ])
        : null,
      ...shown.map(q => quotaRowWide(q, barHeight)),
    ],
    { padding: [7, 12, 7, 12], gap: 5, borderRadius: 14 },
  );
}

function trendCard(state, chartHeight = 24, barGap = 3) {
  if (!state.usage) {
    const reason = state.usageStatus === "forbidden" ? "未开启 usage 权限" : "24h 用量暂不可用";
    const rpmCap = state.live.rpmLimit > 0 ? `${fmtNum(state.live.rpmLimit)} RPM` : "RPM 不限";
    const tpmCap = state.live.tpmLimit > 0 ? `${fmtNum(state.live.tpmLimit)} TPM` : "TPM 不限";
    return card(
      [
        row([
          text("24h 流量趋势", 11.5, C.secondary, "semibold"),
          spacer(),
          pill(reason, C.muted, C.surfaceAlt, 10, false, "semibold"),
        ]),
        row([
          mono(`限流配置: ${rpmCap} · ${tpmCap}`, 10, C.muted),
          spacer(),
        ]),
      ],
      { padding: [8, 12, 8, 12], gap: 4, borderRadius: 14 },
    );
  }

  const u = state.usage;
  const stats = [
    fmtUsd(u.totalCost, "full"),
    `${fmtNum(u.totalRequests)}次`,
    fmtNum(u.totalTokens),
    u.latestP50 !== null ? `P50 ${fmtDuration(u.latestP50)}` : null,
  ].filter(Boolean).join(" · ");

  return card(
    [
      row(
        [
          text("24h 趋势", 11.5, C.secondary, "semibold"),
          spacer(),
          mono(stats, 10.5, C.ink, "medium", { minScale: 0.65 }),
        ],
        { gap: 6 },
      ),
      usageBarChart(u, chartHeight, barGap, 2),
      row([
        mono("-24h", 9.5, C.muted),
        spacer(),
        mono("-12h", 9.5, C.muted),
        spacer(),
        mono("现在", 9.5, C.muted),
      ]),
    ],
    { padding: [7, 12, 6, 12], gap: 4, borderRadius: 14 },
  );
}

function requestRowCompact(item) {
  return row(
    [
      dot(5.5, item.tone),
      mono(item.statusLabel, 10.5, item.tone, "semibold"),
      mono(item.compactModel, 10.5, C.ink, "regular", { minScale: 0.65 }),
      spacer(),
      mono(fmtDuration(item.durationMs), 10.5, C.secondary),
      mono(fmtUsd(item.costUsd, "compact"), 10.5, C.ink, "semibold"),
    ],
    { gap: 5 },
  );
}

function requestRowDetailed(item) {
  const detailParts = [
    item.ttfbMs !== null ? `TTFB ${fmtDuration(item.ttfbMs)}` : null,
    item.durationMs !== null ? `耗时 ${fmtDuration(item.durationMs)}` : null,
    item.tokens > 0 ? `${fmtNum(item.tokens)} tok` : null,
  ].filter(Boolean).join(" · ");

  return column(
    [
      row(
        [
          dot(5.5, item.tone),
          mono(item.statusLabel, 11, item.tone, "semibold"),
          item.proto.key
            ? pill(item.proto.badge, item.proto.color, item.proto.bg, 9.5, true, "bold", {
                padding: [1.5, 5, 1.5, 5],
                borderRadius: 4,
              })
            : null,
          mono(item.fullModel, 11.5, C.ink, "semibold", { minScale: 0.65 }),
          spacer(),
          mono(fmtUsd(item.costUsd, "compact"), 11.5, C.ink, "bold"),
          mono(item.ago, 10.5, C.muted),
        ],
        { gap: 5 },
      ),
      row([
        mono(detailParts || "—", 10.5, C.secondary, "regular", { minScale: 0.7 }),
        spacer(),
      ]),
    ],
    { gap: 3 },
  );
}

function mediumFallbackRightPanel(state) {
  const conc = state.concurrency;
  const live = state.live;
  const statusTag = state.usageStatus === "forbidden" ? "未开用量" : "实时负载";
  const concStr = conc.limit > 0 ? `${conc.inflight} / ${conc.limit}` : `${conc.inflight} / 不限`;
  const rpmCapStr = live.rpmLimit > 0
    ? `${fmtNum(live.rpmRemaining ?? Math.max(0, live.rpmLimit - live.rpm))} / ${fmtNum(live.rpmLimit)}`
    : "不限";
  const tpmCapStr = live.tpmLimit > 0
    ? `${fmtNum(live.tpmRemaining ?? Math.max(0, live.tpmLimit - live.tpm))} / ${fmtNum(live.tpmLimit)}`
    : "不限";

  return card(
    [
      row([
        text("实时负载", 11.5, C.secondary, "semibold"),
        spacer(),
        pill(statusTag, C.blue, C.blueBg, 10, false, "semibold"),
      ]),
      row(
        [
          mono(fmtNum(live.rpm), 22, C.ink, "bold"),
          text("RPM", 11, C.muted, "semibold"),
          spacer(),
        ],
        { gap: 4, alignItems: "end" },
      ),
      spacer(),
      column(
        [
          row([text("并发", 10.5, C.muted), spacer(), mono(concStr, 10.5, C.ink, "semibold")]),
          row([text("RPM 额", 10.5, C.muted), spacer(), mono(rpmCapStr, 10.5, C.secondary)]),
          row([text("TPM 额", 10.5, C.muted), spacer(), mono(tpmCapStr, 10.5, C.secondary)]),
        ],
        { gap: 3 },
      ),
      row([
        mono(state.protocols.length ? state.protocols.map(p => p.toUpperCase()).join("/") : "KEY", 10, C.muted),
        spacer(),
        timeDate(state.updatedIso, 10, C.muted),
      ]),
    ],
    { flex: 10, padding: [11, 12, 11, 12], gap: 4, borderRadius: "auto" },
  );
}

// ── Layout Renderers (All 7 Families) ───────────────────────────────────────

function renderSmall(state) {
  const badge = concurrencyBadge(state.concurrency, state.keyStatus, true);
  const topBar = row(
    [
      dot(7, overallDotColor(state)),
      text(state.title, 15, C.ink, "bold", { minScale: 0.7 }),
      spacer(),
      pill(badge.label, badge.color, badge.bg, 11, true, "bold", { padding: [2, 7, 2, 7] }),
    ],
    { gap: 5 },
  );

  let middle;
  const shown = state.quotas.slice(0, 2);
  if (shown.length >= 2) {
    middle = column([quotaRowSmall(shown[0]), quotaRowSmall(shown[1])], { gap: 7 });
  } else if (shown.length === 1) {
    const q = shown[0];
    middle = column(
      [
        row(
          [
            dot(6, q.scope.key ? q.scope.color : C.secondary),
            text(q.title, 11.5, C.secondary, "semibold", { minScale: 0.7 }),
            spacer(),
            q.remStr ? mono(`剩 ${q.remStr}`, 10.5, C.muted) : null,
          ],
          { gap: 4 },
        ),
        mono(
          q.pct !== null ? q.pctLabel : fmtMeter(q.used, q.meter, "hero"),
          24,
          q.pct !== null ? q.tone.color : C.ink,
          "bold",
        ),
        progressBar(q.ratio, q.tone.bar, 5.5),
        row(
          [
            mono(q.spacedPairText, 11, C.secondary, "regular", { minScale: 0.7 }),
            spacer(),
            q.resetCompact ? mono(q.resetCompact, 10.5, C.muted) : null,
          ],
          { gap: 4 },
        ),
      ],
      { gap: 4 },
    );
  } else if (state.usage) {
    const u = state.usage;
    middle = column(
      [
        row([
          text("24h 消费", 11.5, C.secondary, "semibold"),
          spacer(),
          mono(fmtNum(u.totalTokens), 10.5, C.muted),
        ]),
        mono(fmtUsd(u.totalCost, "hero"), 24, C.ink, "bold"),
        mono(`${fmtNum(u.totalRequests)}次 · ${u.successLabel}`, 11, C.secondary, "medium"),
      ],
      { gap: 5 },
    );
  } else {
    middle = column(
      [
        text("实时负载", 11.5, C.secondary, "semibold"),
        row(
          [
            mono(fmtNum(state.live.rpm), 24, C.ink, "bold"),
            text("RPM", 11.5, C.muted, "semibold"),
          ],
          { gap: 5, alignItems: "end" },
        ),
        mono(`TPM ${fmtNum(state.live.tpm)}`, 11, C.secondary),
      ],
      { gap: 5 },
    );
  }

  let footerLeft;
  if (shown.length === 0 && state.usage) {
    footerLeft = state.usage.latestP50 !== null
      ? `P50 ${fmtDuration(state.usage.latestP50)}`
      : `TPM ${fmtNum(state.live.tpm)}`;
  } else if (state.usage) {
    footerLeft = `24h ${fmtUsd(state.usage.totalCost, "compact")}`;
  } else {
    footerLeft = `TPM ${fmtNum(state.live.tpm)}`;
  }

  const footer = row(
    [
      mono(footerLeft, 11, C.secondary, "semibold"),
      spacer(),
      mono(`${fmtNum(state.live.rpm)} RPM`, 11, state.live.rpm > 0 ? C.ink : C.secondary, "bold"),
    ],
    { gap: 4 },
  );

  return {
    backgroundColor: C.bg,
    padding: 15,
    children: [
      column([topBar, middle, spacer(), hDivider(), footer], { flex: 1, gap: 6 }),
    ],
  };
}

function renderMedium(state) {
  const badge = concurrencyBadge(state.concurrency, state.keyStatus, false);
  const shown = state.quotas.slice(0, 3);

  let quotaBody;
  if (shown.length === 0) {
    quotaBody = column(
      [
        text("额度窗口", 10.5, C.muted, "medium"),
        text("无额度限制", 14, C.ink, "semibold"),
        mono(
          state.protocols.length ? state.protocols.map(p => p.toUpperCase()).join(" · ") : "所有协议可用",
          10,
          C.secondary,
        ),
      ],
      { gap: 4 },
    );
  } else if (shown.length <= 2) {
    quotaBody = column(shown.map(q => quotaRowMedium(q, true)), { gap: 5 });
  } else {
    quotaBody = column(shown.map(q => quotaRowMedium(q, false)), { gap: 5 });
  }

  const leftPanel = card(
    [
      row(
        [
          dot(6.5, overallDotColor(state)),
          text(state.title, 14, C.ink, "bold", { minScale: 0.7 }),
          spacer(),
          pill(badge.label, badge.color, badge.bg, 10.5, true, "bold", { padding: [2, 6, 2, 6] }),
        ],
        { gap: 4 },
      ),
      quotaBody,
      spacer(),
      hDivider(),
      row(
        [
          row([text("RPM", 10, C.muted, "medium"), mono(fmtNum(state.live.rpm), 11.5, C.ink, "bold")], { gap: 4 }),
          spacer(),
          row([text("TPM", 10, C.muted, "medium"), mono(fmtNum(state.live.tpm), 11.5, C.ink, "bold")], { gap: 4 }),
        ],
        { gap: 4 },
      ),
    ],
    { flex: 11, padding: [11, 12, 11, 12], gap: 4, borderRadius: "auto" },
  );

  let rightPanel;
  if (state.usage) {
    const u = state.usage;
    const heroValue = u.totalCost > 0 || u.totalRequests === 0
      ? fmtUsd(u.totalCost, "hero")
      : `${fmtNum(u.totalRequests)}次`;
    const subMetric = `${fmtNum(u.totalRequests)}次 · ${fmtNum(u.totalTokens)}`;
    const p50Str = u.latestP50 !== null ? `P50 ${fmtDuration(u.latestP50)}` : "24h";

    rightPanel = card(
      [
        row([
          text("24h 流量", 11.5, C.secondary, "semibold"),
          spacer(),
          pill(u.successLabel, u.successTone.color, u.successTone.bg, 10.5, true, "bold", {
            padding: [2, 6, 2, 6],
          }),
        ]),
        column(
          [
            mono(heroValue, 23, C.ink, "bold"),
            mono(subMetric, 10.5, C.secondary),
          ],
          { gap: 2 },
        ),
        spacer(),
        usageBarChart(u, 28, 2, 1),
        row(
          [
            mono(p50Str, 10, C.muted),
            spacer(),
            timeDate(state.updatedIso, 10, C.muted),
          ],
          { gap: 4 },
        ),
      ],
      { flex: 10, padding: [11, 12, 11, 12], gap: 4, borderRadius: "auto" },
    );
  } else {
    rightPanel = mediumFallbackRightPanel(state);
  }

  return {
    backgroundColor: C.bg,
    padding: 11,
    children: [row([leftPanel, rightPanel], { flex: 1, gap: 9 })],
  };
}

function renderLarge(state) {
  const badge = concurrencyBadge(state.concurrency, state.keyStatus, false);
  const protoTags = state.protocols.slice(0, 3).map(p => {
    const m = scopeMeta(p);
    return pill(m.badge, m.color, m.bg, 9.5, true, "bold", { padding: [2, 5, 2, 5], borderRadius: 5 });
  });

  const header = row(
    [
      dot(7, overallDotColor(state)),
      text(state.title, 16, C.ink, "bold", { minScale: 0.75 }),
      ...protoTags,
      spacer(),
      pill(badge.label, badge.color, badge.bg, 11, true, "bold", { padding: [2, 7, 2, 7] }),
    ],
    { gap: 5 },
  );

  const requestsDisabled = state.requestsStatus === "forbidden" || state.requestsStatus === "error";
  const maxQuotas = requestsDisabled ? 4 : 3;
  const shownQuotasCount = Math.min(state.quotas.length, maxQuotas);
  const hasExtraQuotas = state.quotas.length > maxQuotas;
  const maxReqRows = shownQuotasCount >= 3 ? (hasExtraQuotas ? 1 : 2) : 3;
  const chartHeight = requestsDisabled
    ? (shownQuotasCount >= 4 && state.requestsStatus === "forbidden" ? 24 : 42)
    : (shownQuotasCount >= 3 ? 18 : 24);

  let requestsSection;
  if (state.requestsStatus === "ok") {
    const rows = state.requests.slice(0, maxReqRows);
    const ttfbText = state.usage?.latestTtfbP95 !== null && state.usage?.latestTtfbP95 !== undefined
      ? `TTFB P95 ${fmtDuration(state.usage.latestTtfbP95)}`
      : `${rows.length} 条`;

    requestsSection = card(
      [
        row([
          text("最近请求", 11.5, C.secondary, "semibold"),
          spacer(),
          mono(ttfbText, 10, C.muted),
        ]),
        ...(rows.length
          ? rows.map(requestRowCompact)
          : [text("暂无近期请求记录", 10.5, C.muted)]),
      ],
      { padding: [7, 12, 7, 12], gap: 3, borderRadius: 14 },
    );
  } else if (state.requestsStatus === "forbidden") {
    requestsSection = card(
      [
        row([
          text("最近请求", 11.5, C.secondary, "semibold"),
          spacer(),
          text("未开启 requests 权限", 10, C.muted),
        ]),
      ],
      { padding: [7, 12, 7, 12], borderRadius: 14 },
    );
  } else {
    requestsSection = null;
  }

  const footer = row(
    [
      mono(state.host || "ClaudeProxy", 10, C.muted),
      spacer(),
      timeDate(state.updatedIso, 10, C.muted),
    ],
    { gap: 4 },
  );

  const body = column(
    [
      header,
      kpiStrip(state),
      quotasCard(state, maxQuotas, 5),
      trendCard(state, chartHeight, 3),
      requestsSection,
    ],
    { gap: 5.5 },
  );

  return {
    backgroundColor: C.bg,
    padding: [16, 16, 14, 16],
    children: [
      column([body, spacer(), footer], { flex: 1, gap: 2 }),
    ],
  };
}

function renderExtraLarge(state) {
  const badge = concurrencyBadge(state.concurrency, state.keyStatus, false);
  const protoTags = state.protocols.slice(0, 4).map(p => {
    const m = scopeMeta(p);
    return pill(m.badge, m.color, m.bg, 10, true, "bold", { padding: [2, 6, 2, 6], borderRadius: 5 });
  });

  const header = row(
    [
      dot(7.5, overallDotColor(state)),
      text(state.title, 17, C.ink, "bold"),
      ...protoTags,
      state.host ? mono(state.host, 11, C.muted) : null,
      spacer(),
      pill(badge.label, badge.color, badge.bg, 11, true, "bold", { padding: [2, 7, 2, 7] }),
      row([text("更新", 10.5, C.muted), timeDate(state.updatedIso, 10.5, C.muted)], { gap: 4 }),
    ],
    { gap: 7 },
  );

  const xlChartHeight = state.quotas.length >= 5 ? 28 : state.quotas.length >= 4 ? 36 : 44;

  const leftCol = column(
    [
      kpiStrip(state),
      quotasCard(state, 5, 5.5),
      trendCard(state, xlChartHeight, 3),
      spacer(),
    ],
    { flex: 11, gap: 8 },
  );

  let rightChildren;
  if (state.requestsStatus === "ok") {
    const items = state.requests.slice(0, 5);
    const ttfbText = state.usage?.latestTtfbP95 !== null && state.usage?.latestTtfbP95 !== undefined
      ? `TTFB P95 ${fmtDuration(state.usage.latestTtfbP95)}`
      : `最近 ${items.length} 条`;

    const listNodes = [];
    items.forEach((item, idx) => {
      if (idx > 0) listNodes.push(hDivider());
      listNodes.push(requestRowDetailed(item));
    });

    rightChildren = [
      row([
        text("最近请求", 12.5, C.ink, "semibold"),
        spacer(),
        mono(ttfbText, 10.5, C.muted),
      ]),
      hDivider(C.border),
      ...(listNodes.length
        ? listNodes
        : [spacer(), row([spacer(), text("暂无近期请求记录", 11, C.muted), spacer()]), spacer()]),
      spacer(),
    ];
  } else {
    const reason = state.requestsStatus === "forbidden" ? "Key 未开启 requests 权限" : "请求日志暂不可用";
    const rpmCap = state.live.rpmLimit > 0 ? `${fmtNum(state.live.rpmLimit)} / min` : "不限";
    const tpmCap = state.live.tpmLimit > 0 ? `${fmtNum(state.live.tpmLimit)} / min` : "不限";
    const concCap = state.concurrency.limit > 0 ? `${state.concurrency.limit} 并发` : "不限";
    rightChildren = [
      row([
        text("最近请求", 12.5, C.ink, "semibold"),
        spacer(),
        pill("未开启", C.muted, C.surfaceAlt, 10, false, "semibold"),
      ]),
      hDivider(C.border),
      spacer(),
      column(
        [
          text(reason, 12, C.secondary, "medium"),
          row([text("RPM 上限", 11, C.muted), spacer(), mono(rpmCap, 11, C.ink)]),
          row([text("TPM 上限", 11, C.muted), spacer(), mono(tpmCap, 11, C.ink)]),
          row([text("并发上限", 11, C.muted), spacer(), mono(concCap, 11, C.ink)]),
          state.timezone ? row([text("时区", 11, C.muted), spacer(), mono(state.timezone, 11, C.ink)]) : null,
        ],
        { gap: 7 },
      ),
      spacer(),
    ];
  }

  const rightCol = card(rightChildren, {
    flex: 10,
    padding: [11, 14, 11, 14],
    gap: 6,
    borderRadius: 14,
  });

  return {
    backgroundColor: C.bg,
    padding: [18, 18, 16, 18],
    children: [
      column(
        [header, row([leftCol, rightCol], { flex: 1, gap: 10, alignItems: "start" })],
        { flex: 1, gap: 10 },
      ),
    ],
  };
}

function renderAccessoryRectangular(state) {
  const conc = state.concurrency;
  const rightMeta = conc.limit > 0
    ? `${conc.inflight}/${conc.limit} · ${fmtNum(state.live.rpm)}RPM`
    : `${fmtNum(state.live.rpm)} RPM`;

  const primary = state.quotas[0] || null;
  const line2 = primary
    ? primary.pct !== null
      ? `${primary.compactTitle} ${primary.pctLabel} · ${primary.pairText}`
      : `${primary.compactTitle} ${primary.pairText}`
    : "额度无限制";

  const line3 = state.usage
    ? `24h ${fmtUsd(state.usage.totalCost, "compact")} · ${fmtNum(state.usage.totalRequests)} · ${state.usage.successLabel}`
    : `TPM ${fmtNum(state.live.tpm)} · 并发 ${conc.limit > 0 ? `${conc.inflight}/${conc.limit}` : conc.inflight}`;

  return {
    padding: [2, 2, 2, 2],
    children: [
      spacer(),
      column(
        [
          row([text(state.title, 12.5, C.ink, "bold"), spacer(), mono(rightMeta, 10.5, C.secondary, "semibold")], { gap: 4 }),
          mono(line2, 11, C.ink, "medium"),
          mono(line3, 10.5, C.secondary, "regular"),
        ],
        { gap: 2 },
      ),
      spacer(),
    ],
  };
}

function renderAccessoryInline(state) {
  const primary = state.quotas[0] || null;
  const secondary = state.quotas[1] || null;
  const parts = [state.title];

  if (primary) {
    parts.push(`${primary.shortTag} ${primary.pct !== null ? primary.pctLabel : fmtMeter(primary.used, primary.meter, "compact")}`);
  }

  if (state.usage) {
    parts.push(`24h ${fmtUsd(state.usage.totalCost, "compact")}`);
  } else if (state.live.rpm > 0) {
    parts.push(`${fmtNum(state.live.rpm)}RPM`);
  } else if (secondary) {
    parts.push(`${secondary.shortTag} ${secondary.pct !== null ? secondary.pctLabel : fmtMeter(secondary.used, secondary.meter, "compact")}`);
  } else if (state.concurrency.limit > 0) {
    parts.push(`${state.concurrency.inflight}/${state.concurrency.limit}`);
  }

  return {
    children: [text(parts.join(" · "), 12, C.ink, "semibold")],
  };
}

function renderAccessoryCircular(state) {
  const limited = state.quotas.find(q => q.pct !== null) || null;
  const main = limited ? `${limited.pct}%` : fmtNum(state.live.rpm);
  const sub = limited ? limited.shortTag : "RPM";

  return {
    padding: 4,
    children: [
      spacer(),
      row([
        spacer(),
        column(
          [
            mono(main, 16, C.ink, "bold", { minScale: 0.6 }),
            text(sub, 10, C.secondary, "semibold", { minScale: 0.7 }),
          ],
          { alignItems: "center", gap: 1 },
        ),
        spacer(),
      ]),
      spacer(),
    ],
  };
}

// ── Error State Renderer ────────────────────────────────────────────────────

function describeError(info) {
  switch (info.kind) {
    case "missing_config":
      return {
        badge: "未配置",
        short: "CFG",
        color: C.amber,
        bg: C.amberBg,
        headline: info.headline || "请配置服务与密钥",
        detail: info.detail || "在 Egern 模块 env 填写 BASE_URL 与 API_KEY",
      };
    case "invalid_url":
      return {
        badge: "地址无效",
        short: "URL",
        color: C.red,
        bg: C.redBg,
        headline: "BASE_URL 格式错误",
        detail: "请填写完整 http:// 或 https:// 地址",
      };
    case "http_401":
      return {
        badge: "401",
        short: "401",
        color: C.red,
        bg: C.redBg,
        headline: "API Key 鉴权失败",
        detail: info.detail || "请检查 API_KEY 是否有效或已过期",
      };
    case "http_403":
      return {
        badge: "403",
        short: "403",
        color: C.amber,
        bg: C.amberBg,
        headline: "无权访问接口",
        detail: info.detail || "当前 Key 权限不足",
      };
    case "http_429":
      return {
        badge: "429",
        short: "429",
        color: C.amber,
        bg: C.amberBg,
        headline: "请求触发限流",
        detail: "服务繁忙，将在下次刷新自动重试",
      };
    case "http_5xx":
      return {
        badge: String(info.status || 500),
        short: String(info.status || "5XX"),
        color: C.red,
        bg: C.redBg,
        headline: "服务暂时不可用",
        detail: info.detail || "上游服务异常，请稍后重试",
      };
    default:
      return {
        badge: info.status > 0 ? String(info.status) : "网络异常",
        short: info.status > 0 ? String(info.status) : "ERR",
        color: C.red,
        bg: C.redBg,
        headline: info.status > 0 ? `请求失败 (${info.status})` : "无法连接服务",
        detail: info.detail || "请检查网络连接、策略组或服务地址",
      };
  }
}

function renderError(family, title, info, updatedIso) {
  const err = describeError(info);

  if (family === "accessoryCircular") {
    return {
      padding: 4,
      children: [
        spacer(),
        row([
          spacer(),
          column(
            [
              mono(err.short, 14, C.ink, "bold", { minScale: 0.65 }),
              text("Key", 10, C.secondary, "semibold"),
            ],
            { alignItems: "center", gap: 1 },
          ),
          spacer(),
        ]),
        spacer(),
      ],
    };
  }

  if (family === "accessoryInline") {
    return {
      children: [text(`${title} · ${err.headline}`, 12, C.ink, "semibold")],
    };
  }

  if (family === "accessoryRectangular") {
    return {
      padding: [2, 2, 2, 2],
      children: [
        spacer(),
        column(
          [
            row([text(title, 12.5, C.ink, "bold"), spacer(), mono(err.short, 10.5, C.secondary, "semibold")], { gap: 4 }),
            text(err.headline, 11, C.ink, "semibold"),
            text(err.detail, 10, C.secondary, "regular"),
          ],
          { gap: 2 },
        ),
        spacer(),
      ],
    };
  }

  const isSmall = family === "systemSmall";
  return {
    backgroundColor: C.bg,
    padding: isSmall ? 11 : 12,
    children: [
      card(
        [
          row(
            [
              dot(7, err.color),
              text(title, isSmall ? 14 : 15, C.ink, "bold", { minScale: 0.7 }),
              spacer(),
              pill(err.badge, err.color, err.bg, 10.5, true, "bold", { padding: [2, 7, 2, 7] }),
            ],
            { gap: 5 },
          ),
          spacer(),
          column(
            [
              text(err.headline, isSmall ? 14 : 16, C.ink, "bold", { maxLines: 2 }),
              text(err.detail, isSmall ? 11 : 12, C.secondary, "regular", { maxLines: 3 }),
            ],
            { gap: 4 },
          ),
          spacer(),
          row([
            mono(info.host || "ClaudeProxy", 10, C.muted),
            spacer(),
            timeDate(updatedIso, 10, C.muted),
          ]),
        ],
        {
          flex: 1,
          padding: isSmall ? [12, 13, 12, 13] : [14, 16, 14, 16],
          gap: 6,
          borderRadius: "auto",
        },
      ),
    ],
  };
}

// ── Main Entry ──────────────────────────────────────────────────────────────

export default async function (ctx) {
  const family = ctx?.widgetFamily || "systemMedium";
  const env = ctx?.env || {};
  const baseUrl = String(env.BASE_URL || "").trim().replace(/\/+$/, "");
  const apiKey = String(env.API_KEY || "").trim();
  const policy = String(env.POLICY || "").trim();
  const customTitle = String(env.TITLE || "").trim();
  const refreshMinutes = parseRefreshMinutes(env.REFRESH_MINUTES);

  const now = new Date();
  const nowMs = now.getTime();
  const updatedIso = now.toISOString();
  const refreshAfter = new Date(nowMs + refreshMinutes * 60 * 1000).toISOString();

  const buildWidget = spec => ({
    type: "widget",
    refreshAfter,
    ...(spec.backgroundColor ? { backgroundColor: spec.backgroundColor } : {}),
    ...(spec.padding !== undefined ? { padding: spec.padding } : {}),
    ...(spec.gap !== undefined ? { gap: spec.gap } : {}),
    children: clean(spec.children),
  });

  const fallbackTitle = customTitle || "ClaudeProxy";

  if (!baseUrl || !apiKey) {
    const headline = !baseUrl && !apiKey
      ? "请配置 BASE_URL 与 API_KEY"
      : !baseUrl
        ? "缺少 BASE_URL"
        : "缺少 API_KEY";
    return buildWidget(renderError(family, fallbackTitle, { kind: "missing_config", headline }, updatedIso));
  }

  if (!/^https?:\/\/[^/\s]+/i.test(baseUrl)) {
    return buildWidget(renderError(family, fallbackTitle, { kind: "invalid_url" }, updatedIso));
  }

  const host = extractHost(baseUrl);
  const headers = { "x-api-key": apiKey, Accept: "application/json" };

  const wantUsage = family !== "accessoryCircular" && family !== "accessoryInline";
  const wantRequests = family === "systemLarge" || family === "systemExtraLarge";

  const [meRes, quotaRes, usageRes, reqRes] = await Promise.all([
    fetchJson(ctx, `${baseUrl}/v1/gateway/me`, headers, policy),
    fetchJson(ctx, `${baseUrl}/v1/gateway/quota`, headers, policy),
    wantUsage ? fetchJson(ctx, `${baseUrl}/v1/gateway/usage?step=1h`, headers, policy) : Promise.resolve(null),
    wantRequests ? fetchJson(ctx, `${baseUrl}/v1/gateway/requests?limit=5`, headers, policy) : Promise.resolve(null),
  ]);

  if (!meRes.ok) {
    let kind = "network";
    if (meRes.status === 401) kind = "http_401";
    else if (meRes.status === 403) kind = "http_403";
    else if (meRes.status === 429) kind = "http_429";
    else if (meRes.status >= 500) kind = "http_5xx";
    else if (meRes.status > 0) kind = "http_other";

    const detail = meRes.message
      ? meRes.message
      : meRes.status === 0 && policy
        ? `请检查策略组「${policy}」或服务地址`
        : "";

    return buildWidget(
      renderError(family, fallbackTitle, { kind, status: meRes.status, detail, host }, updatedIso),
    );
  }

  const me = meRes.data || {};
  const quotaData = quotaRes?.ok ? quotaRes.data : null;
  const selfService = me.self_service || {};

  const rawQuotas = Array.isArray(quotaData?.quotas)
    ? quotaData.quotas
    : Array.isArray(me.quotas)
      ? me.quotas
      : [];

  const quotas = normalizeQuotas(rawQuotas, nowMs);

  const concurrency = {
    inflight: Math.max(0, num(quotaData?.concurrency?.inflight ?? me.live?.inflight, 0)),
    queued: Math.max(0, num(quotaData?.concurrency?.queued ?? me.live?.queued, 0)),
    limit: Math.max(0, num(quotaData?.concurrency?.limit ?? me.limits?.concurrency?.limit, 0)),
  };

  const live = {
    rpm: Math.max(0, num(me.live?.rpm, 0)),
    tpm: Math.max(0, num(me.live?.tpm, 0)),
    rpmLimit: Math.max(0, num(quotaData?.rate?.rpm?.limit ?? me.limits?.rpm?.limit, 0)),
    rpmRemaining: quotaData?.rate?.rpm?.remaining ?? null,
    tpmLimit: Math.max(0, num(quotaData?.rate?.tpm?.limit ?? me.limits?.tpm?.limit, 0)),
    tpmRemaining: quotaData?.rate?.tpm?.remaining ?? null,
  };

  let usage = null;
  let usageStatus = "skipped";
  if (wantUsage) {
    if (usageRes?.ok) {
      usage = parseUsage(usageRes.data);
      usageStatus = "ok";
    } else if (usageRes?.status === 403 || selfService.usage === false) {
      usageStatus = "forbidden";
    } else {
      usageStatus = "error";
    }
  }

  let requests = [];
  let requestsStatus = "skipped";
  if (wantRequests) {
    if (reqRes?.ok) {
      requests = parseRequests(reqRes.data, nowMs);
      requestsStatus = "ok";
    } else if (reqRes?.status === 403 || selfService.requests === false) {
      requestsStatus = "forbidden";
    } else {
      requestsStatus = "error";
    }
  }

  const state = {
    title: customTitle || String(me.key?.name || "").trim() || "ClaudeProxy",
    keyStatus: String(me.key?.status || "active").trim().toLowerCase(),
    protocols: Array.isArray(me.key?.protocols) ? me.key.protocols.filter(Boolean).map(String) : [],
    timezone: String(me.timezone || "").trim(),
    host,
    updatedIso,
    concurrency,
    live,
    quotas,
    usage,
    usageStatus,
    requests,
    requestsStatus,
  };

  let spec;
  switch (family) {
    case "systemSmall":
      spec = renderSmall(state);
      break;
    case "systemMedium":
      spec = renderMedium(state);
      break;
    case "systemLarge":
      spec = renderLarge(state);
      break;
    case "systemExtraLarge":
      spec = renderExtraLarge(state);
      break;
    case "accessoryRectangular":
      spec = renderAccessoryRectangular(state);
      break;
    case "accessoryInline":
      spec = renderAccessoryInline(state);
      break;
    case "accessoryCircular":
      spec = renderAccessoryCircular(state);
      break;
    default:
      spec = renderMedium(state);
      break;
  }

  return buildWidget(spec);
}
