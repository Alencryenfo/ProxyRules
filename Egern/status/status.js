// Egern widget: Vercel / Geist-styled proxy status dashboard.
// Supports all 7 widget families: systemSmall, systemMedium, systemLarge,
// systemExtraLarge, accessoryRectangular, accessoryInline, accessoryCircular.
// Env: POLICY_1/2, NAME_1/2, SERVICES_1/2, CHECK_URL, MASK_IP.

const PROXY_PING = "http://www.gstatic.com/generate_204";
const DIRECT_PING = "http://connect.rom.miui.com/generate_204";
const PING_COUNT = 3;
const PING_TIMEOUT = 4000;
const LOOKUP_TIMEOUT = 6000;
const SERVICE_TIMEOUT = 9000;
const REFRESH_MINUTES = 15;
const DEFAULT_SERVICES = "chatgpt,claude,gemini,youtube,netflix";
const MAX_SERVICES = 5;

const USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";
const GEMINI_CONSENT_COOKIE = "SOCS=CAESHAgBEhJnd3NfMjAyNDA4MTAtMF9SQzIaAmVuIAEaBgiA_LyaBg";
const GEMINI_BLOCKED_REGIONS = new Set([
  "CHN", "HKG", "MAC", "RUS", "BLR", "IRN", "PRK", "SYR", "CUB",
  "AFG", "SDN", "SSD", "VEN", "MMR", "ERI", "CAF", "LBY", "SOM", "YEM",
]);

function evaluateGemini(status, body) {
  if (status === 403 || status === 451 || status === 429) return "blocked";
  if (status >= 500) return "fail";

  const html = String(body || "");
  if (/sorry\/index|unusual traffic|g-recaptcha|isn['’]?t currently supported|not available in your country/i.test(html)) {
    return "blocked";
  }
  if (/45631641(?:\\?"?\s*:\s*false|,null,false)/.test(html)) {
    return "blocked";
  }

  const regionMatch = html.match(/,2,1,200,"([A-Z]{3})"/);
  const region = regionMatch ? regionMatch[1] : "";
  if (region && GEMINI_BLOCKED_REGIONS.has(region)) {
    return "blocked";
  }

  const hasFlag = /(?:45631641|45617354)(?:\\?"?\s*:\s*true|,null,true)/.test(html);
  const hasSupportedRegion = Boolean(region && !GEMINI_BLOCKED_REGIONS.has(region));
  if (status === 200 && (hasFlag || hasSupportedRegion)) {
    return "ok";
  }
  if (status === 200) {
    return /BardChatUi|gemini\.google\.com|consent\.google\.com/i.test(html) ? "blocked" : "fail";
  }
  return "fail";
}

function evaluateGeminiFallback(status, body) {
  if (status === 403 || status === 451 || status === 429) return "blocked";
  if (status >= 500) return "fail";

  const html = String(body || "");
  if (/available_regions|sorry\/index|unusual traffic|g-recaptcha|isn['’]?t currently supported|not available in your country/i.test(html)) {
    return "blocked";
  }
  if (status === 200 && /aistudio\.google\.com|makersuite/i.test(html)) {
    return "ok";
  }
  return "fail";
}

// chatgpt / claude / gemini inspect explicit access denial or regional support;
// other services only check HTTP reachability (< 500).
const SERVICES = {
  chatgpt: {
    label: "GPT",
    name: "ChatGPT",
    url: "https://api.openai.com/compliance/cookie_requirements",
    readBody: true,
    evaluate: (status, body) => {
      if (status === 403 || status === 451 || /unsupported_country/i.test(String(body || ""))) {
        return "blocked";
      }
      return status < 500 ? "ok" : "fail";
    },
  },
  claude: {
    label: "Claude",
    name: "Claude",
    url: "https://api.anthropic.com/",
    evaluate: status => {
      if (status === 403 || status === 451) return "blocked";
      return status < 500 ? "ok" : "fail";
    },
  },
  gemini: {
    label: "Gemini",
    name: "Gemini",
    url: "https://gemini.google.com/app",
    readBody: true,
    headers: {
      "User-Agent": BROWSER_USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
      Cookie: GEMINI_CONSENT_COOKIE,
    },
    evaluate: evaluateGemini,
    fallback: {
      url: "https://aistudio.google.com/",
      readBody: true,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept-Language": "en-US,en;q=0.9",
        Cookie: GEMINI_CONSENT_COOKIE,
      },
      evaluate: evaluateGeminiFallback,
    },
  },
  youtube: { label: "YT", name: "YouTube", url: "https://www.youtube.com/generate_204" },
  netflix: { label: "NF", name: "Netflix", url: "https://www.netflix.com/title/81215567" },
  disney: { label: "D+", name: "Disney+", url: "https://www.disneyplus.com/" },
  github: { label: "GH", name: "GitHub", url: "https://github.com/" },
};

// Vercel / Geist monochrome & semantic palette (Light / Dark adaptive).
const pair = (light, dark) => ({ light, dark });
const C = {
  bg:         pair("#FAFAFA", "#000000"),
  surface:    pair("#FFFFFF", "#0A0A0A"),
  surfaceAlt: pair("#F4F4F5", "#111111"),
  border:     pair("#EAEAEA", "#1F1F1F"),
  borderSoft: pair("#F0F0F0", "#171717"),
  track:      pair("#EAEAEA", "#1E1E1E"),
  ink:        pair("#171717", "#EDEDED"),
  secondary:  pair("#666666", "#A1A1A1"),
  muted:      pair("#8F8F8F", "#666666"),
  green:      pair("#0F8A4B", "#3ECF8E"),
  greenBg:    pair("#EBF9F1", "#0B2619"),
  amber:      pair("#B45309", "#F5A623"),
  amberBg:    pair("#FFF7E6", "#2B1E08"),
  red:        pair("#DC2626", "#FF5555"),
  redBg:      pair("#FEF2F2", "#2C0E10"),
  blue:       pair("#0070F3", "#3B9EFF"),
  blueBg:     pair("#EEF6FF", "#0A1E36"),
};

// Egern Widget DSL primitives (strictly legal node types & properties).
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
  font: { size: Number(size), weight, family: "Menlo" },
  textColor: color,
  maxLines: 1,
  minScale: 0.65,
  ...props,
});

function formatClock(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const timeNode = (date, size, color) => mono(formatClock(date), size, color, "regular");

const stack = (direction, children, props = {}) => ({
  type: "stack",
  direction,
  alignItems: "center",
  children: children.filter(Boolean),
  ...props,
});

const row = (children, props = {}) => stack("row", children, props);
const column = (children, props = {}) => stack("column", children, { alignItems: "start", ...props });
const spacer = () => ({ type: "spacer" });
const symbol = (name, size, color) => ({ type: "image", src: `sf-symbol:${name}`, width: size, height: size, color });
const dot = (size, color) => symbol("circle.fill", size, color);

const divider = () => ({
  type: "stack",
  direction: "row",
  height: 0.5,
  backgroundColor: C.borderSoft,
  children: [{ type: "spacer" }],
});

const vDivider = (height = 42) => ({
  type: "stack",
  direction: "column",
  width: 0.5,
  height,
  backgroundColor: C.borderSoft,
  children: [{ type: "spacer" }],
});

const card = (children, props = {}) =>
  column(children, {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    ...props,
  });

function badge(label, color, bg, opts = {}) {
  const size = opts.size || 10;
  const weight = opts.weight || "medium";
  const labelNode = opts.mono
    ? mono(label, size, color, weight, { minScale: 0.75 })
    : text(label, size, color, weight, { minScale: 0.75 });
  const content = [];
  if (opts.dotColor) content.push(dot(opts.dotSize || 5, opts.dotColor));
  if (opts.icon) content.push(symbol(opts.icon, opts.iconSize || 10.5, color));
  content.push(labelNode);
  return row(content, {
    gap: opts.gap ?? 3.5,
    padding: opts.padding || [2, 6, 2, 6],
    backgroundColor: bg,
    borderRadius: opts.borderRadius ?? 6,
    ...(opts.bordered ? { borderWidth: 0.5, borderColor: C.border } : {}),
  });
}

// Network & probe utilities.
const request = (ctx, url, policy, timeout, headers) =>
  ctx.http.get(url, { timeout, ...(policy ? { policy } : {}), ...(headers ? { headers } : {}) });

async function ping(ctx, url, policy) {
  const times = await Promise.all(
    Array.from({ length: PING_COUNT }, async () => {
      const start = Date.now();
      try {
        const response = await request(ctx, url, policy, PING_TIMEOUT);
        return response.status < 500 ? Date.now() - start : null;
      } catch (_) {
        return null;
      }
    }),
  );
  const ok = times.filter(t => t !== null).sort((a, b) => a - b);
  return { ms: ok.length ? ok[Math.floor(ok.length / 2)] : null, lost: PING_COUNT - ok.length };
}

async function lookupIpApi(ctx, policy) {
  const fields = "status,country,countryCode,regionName,city,isp,org,as,mobile,proxy,hosting,query";
  const response = await request(ctx, `http://ip-api.com/json/?lang=zh-CN&fields=${fields}`, policy, LOOKUP_TIMEOUT);
  const data = await response.json();
  if (response.status >= 300 || data.status !== "success" || !data.query) return null;
  return {
    ip: data.query,
    cc: data.countryCode,
    city: data.city || data.regionName || data.country,
    isp: data.isp || data.org,
    asn: String(data.as || "").split(" ")[0],
    kind: data.hosting ? "机房" : data.mobile ? "移动" : data.proxy ? "代理" : "非机房",
  };
}

async function lookupIpWho(ctx, policy) {
  const response = await request(ctx, "https://ipwho.is/?lang=zh-CN", policy, LOOKUP_TIMEOUT);
  const data = await response.json();
  if (response.status >= 300 || data.success === false || !data.ip) return null;
  const connection = data.connection || {};
  return {
    ip: data.ip,
    cc: data.country_code,
    city: data.city || data.region || data.country,
    isp: connection.org || connection.isp,
    asn: connection.asn ? `AS${connection.asn}` : "",
    kind: "",
  };
}

async function lookupIpify(ctx, policy) {
  const response = await request(ctx, "https://api64.ipify.org?format=json", policy, LOOKUP_TIMEOUT);
  const { ip } = await response.json();
  if (response.status >= 300 || !ip) return null;
  const info = await ctx.lookupIP(ip);
  return {
    ip,
    cc: info?.country,
    city: info?.country,
    isp: info?.organization,
    asn: info?.asn ? `AS${info.asn}` : "",
    kind: "",
  };
}

// ip-api includes hosting / mobile / proxy flags, so it takes precedence when both answer.
async function queryExit(ctx, policy) {
  const attempt = fn => fn(ctx, policy).catch(() => null);
  const [primary, secondary] = await Promise.all([attempt(lookupIpApi), attempt(lookupIpWho)]);
  return primary || secondary || (await attempt(lookupIpify));
}

async function probeServiceSpec(ctx, spec, policy) {
  const headers = { "User-Agent": USER_AGENT, ...(spec.headers || {}) };
  const response = await request(ctx, spec.url, policy, SERVICE_TIMEOUT, headers);
  const body = spec.readBody ? String((await response.text()) || "") : "";
  if (spec.evaluate) return spec.evaluate(response.status, body);
  return response.status < 500 ? "ok" : "fail";
}

async function checkService(ctx, key, policy) {
  const service = SERVICES[key];
  try {
    return await probeServiceSpec(ctx, service, policy);
  } catch (_) {
    if (service.fallback) {
      try {
        return await probeServiceSpec(ctx, service.fallback, policy);
      } catch (_) {
        return "fail";
      }
    }
    return "fail";
  }
}

function readRoute(ctx, index) {
  const env = ctx.env || {};
  const policy = (env[`POLICY_${index}`] || "").trim();
  const rawServices = (env[`SERVICES_${index}`] || "").trim() || DEFAULT_SERVICES;
  const unique = Array.from(
    new Set(
      rawServices
        .split(/[,，\s]+/)
        .map(key => key.toLowerCase())
        .filter(key => SERVICES[key]),
    ),
  );
  return {
    index,
    policy,
    name: (env[`NAME_${index}`] || "").trim() || policy || `策略组 ${index}`,
    services: unique.slice(0, MAX_SERVICES),
  };
}

async function probeRoute(ctx, route, wantExit, wantServices) {
  const [exit, states] = await Promise.all([
    wantExit ? queryExit(ctx, route.policy) : null,
    wantServices ? Promise.all(route.services.map(key => checkService(ctx, key, route.policy))) : [],
  ]);
  return { exit, states };
}

// Formatting & status helpers.
function flag(code) {
  if (!/^[A-Za-z]{2}$/.test(code || "")) return "";
  return String.fromCodePoint(...code.toUpperCase().split("").map(ch => 0x1f1a5 + ch.charCodeAt(0)));
}

function shortName(value) {
  const raw = String(value || "");
  const cleaned = raw
    .replace(/^AS\d+\s+/i, "")
    .replace(/[,.]?\s*\b(Corporation|Corp|Co|Ltd|Limited|Inc|LLC|GmbH|Company|Communications?)\b\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || raw).slice(0, 18);
}

function showIP(ip, mask) {
  if (!ip) return "—";
  if (ip.includes(":")) {
    const groups = ip.split(":");
    return mask
      ? `${groups.slice(0, 2).join(":")}:*`
      : groups.length > 5
        ? `${groups[0]}:${groups[1]}…${groups[groups.length - 1]}`
        : ip;
  }
  const parts = ip.split(".");
  return mask && parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip;
}

function radioGeneration(radio) {
  const tech = String(radio || "").replace(/^CTRadioAccessTechnology/, "");
  if (/^NR/.test(tech)) return "5G";
  if (/^LTE/.test(tech)) return "4G";
  if (/^(WCDMA|HSDPA|HSUPA|CDMAEVDO|eHRPD)/.test(tech)) return "3G";
  if (/^(GPRS|Edge|CDMA1x)/.test(tech)) return "2G";
  return tech;
}

function readLocal(ctx, direct) {
  const device = ctx.device || {};
  const ssid = device.wifi?.ssid;
  const carrier = device.cellular?.carrier;
  const generation = radioGeneration(device.cellular?.radio);
  const iface = device.ipv4?.interface || device.ipv6?.interface || "";
  const base = {
    ip: device.ipv4?.address || device.ipv6?.address || "—",
    ipv6: Boolean(device.ipv6?.address),
  };
  if (ssid || /^en\d/.test(iface)) {
    return { ...base, symbol: "wifi", title: "Wi-Fi", sub: ssid || "无线局域网" };
  }
  if (/^pdp_ip/.test(iface) || carrier || generation) {
    const sub = [carrier, generation].filter(Boolean).join(" ") || shortName(direct?.isp) || "移动数据";
    return { ...base, symbol: "antenna.radiowaves.left.and.right", title: "蜂窝网络", sub };
  }
  return { ...base, symbol: "network", title: "未知网络", sub: iface || "无接口信息" };
}

function latencyView(result) {
  if (!result || result.ms === null || result.ms === undefined) {
    return { label: "超时", shortLabel: "超时", color: C.red, bg: C.redBg };
  }
  const tier = result.ms < 250 ? (result.lost ? "amber" : "green") : result.ms < 600 ? "amber" : "red";
  const palette = tier === "green" ? [C.green, C.greenBg] : tier === "amber" ? [C.amber, C.amberBg] : [C.red, C.redBg];
  return {
    label: `${result.ms}ms${result.lost ? `·丢${result.lost}` : ""}`,
    shortLabel: `${result.ms}ms`,
    color: palette[0],
    bg: palette[1],
  };
}

function routeStatus(route) {
  if (!route.policy) return { label: "未配置", color: C.muted, bg: C.surfaceAlt };
  const hasPing = route.ping?.ms !== null && route.ping?.ms !== undefined;
  const hasExit = Boolean(route.exit);
  if (hasPing && hasExit) {
    return route.ping.lost
      ? { label: "异常", color: C.amber, bg: C.amberBg }
      : { label: "就绪", color: C.green, bg: C.greenBg };
  }
  if (hasPing || hasExit) return { label: "异常", color: C.amber, bg: C.amberBg };
  return { label: "超时", color: C.red, bg: C.redBg };
}

function serviceTone(state) {
  if (state === "ok") return { color: C.green, bg: C.greenBg, label: "可用" };
  if (state === "blocked") return { color: C.red, bg: C.redBg, label: "受限" };
  return { color: C.amber, bg: C.amberBg, label: "异常" };
}

function kindBadge(kind, size = 10, opts = {}) {
  if (!kind) return null;
  const style = {
    size,
    padding: opts.padding || [1.5, 5, 1.5, 5],
    borderRadius: opts.borderRadius ?? 5,
  };
  if (kind === "非机房") return badge(kind, C.green, C.greenBg, style);
  if (kind === "移动") return badge(kind, C.blue, C.blueBg, style);
  return badge(kind, C.amber, C.amberBg, style);
}

function serviceStats(route) {
  const total = route.states.length;
  if (!total) return null;
  const ok = route.states.filter(s => s === "ok").length;
  const color = ok === total ? C.green : ok === 0 ? C.red : C.amber;
  const bg = ok === total ? C.greenBg : ok === 0 ? C.redBg : C.amberBg;
  return { ok, total, ratio: `${ok}/${total}`, color, bg };
}

function locationText(exit) {
  if (!exit) return "";
  return [exit.city, shortName(exit.isp)].filter(Boolean).join(" · ");
}

function compactLocation(exit) {
  if (!exit) return "";
  return exit.city || exit.cc || "";
}

// Reusable UI blocks.
function emptyRouteCard(route, opts = {}) {
  const borderRadius = opts.borderRadius ?? 14;
  const padding = opts.padding || [10, 12, 10, 12];
  const titleSize = opts.titleSize || 12;
  const badgeSize = opts.badgeSize || 10;
  return card(
    [
      row(
        [
          dot(6, C.muted),
          text(route.name, titleSize, C.ink, "semibold"),
          spacer(),
          badge("未配置", C.muted, C.surfaceAlt, {
            size: badgeSize,
            padding: [1.5, 5.5, 1.5, 5.5],
            borderRadius: 5,
            bordered: true,
          }),
        ],
        { gap: 5 },
      ),
      spacer(),
      mono(`POLICY_${route.index}`, opts.codeSize || 11, C.secondary, "medium"),
      text("在模块 env 中配置策略组名称", opts.hintSize || 10, C.muted),
    ],
    { flex: 1, borderRadius, padding, gap: 3 },
  );
}

function kvMono(label, value, valueColor = C.ink, size = 10) {
  return row(
    [
      text(label, size, C.muted, "regular"),
      spacer(),
      mono(value, size, valueColor, "medium", { minScale: 0.7 }),
    ],
    { gap: 4 },
  );
}

function serviceMicroRow(route) {
  if (!route.services.length) return null;
  return row(
    route.services.map((key, idx) => {
      const state = route.states[idx];
      const tone = serviceTone(state);
      const prefix = state === "blocked" ? "×" : state === "fail" ? "?" : "";
      return badge(`${prefix}${SERVICES[key].label}`, tone.color, tone.bg, {
        size: 9.5,
        weight: "medium",
        padding: [1.5, 4.5, 1.5, 4.5],
        borderRadius: 4.5,
      });
    }),
    { gap: 3 },
  );
}

function serviceMatrixRow(route, useFullName = false) {
  if (!route.services.length) {
    return text("未启用服务检测", 10, C.muted);
  }
  return row(
    route.services.map((key, idx) => {
      const state = route.states[idx];
      const tone = serviceTone(state);
      const title = useFullName ? SERVICES[key].name : SERVICES[key].label;
      return badge(title, tone.color, tone.bg, {
        size: 10,
        weight: "medium",
        dotColor: tone.color,
        dotSize: 5,
        gap: 4,
        padding: [2.5, 6.5, 2.5, 6.5],
        borderRadius: 5.5,
      });
    }),
    { gap: 5 },
  );
}

function serviceGridExtraLarge(route) {
  if (!route.services.length) {
    return text("未启用服务检测", 11, C.muted);
  }
  const items = route.services.map((key, idx) => {
    const state = route.states[idx];
    const tone = serviceTone(state);
    return row(
      [
        dot(5.5, tone.color),
        text(SERVICES[key].name, 11, C.ink, "medium", { minScale: 0.7 }),
        spacer(),
        text(tone.label, 10.5, tone.color, "semibold"),
      ],
      {
        flex: 1,
        height: 28,
        gap: 4.5,
        padding: [5, 8, 5, 8],
        backgroundColor: C.surfaceAlt,
        borderRadius: 7,
        borderWidth: 0.5,
        borderColor: C.border,
      },
    );
  });

  const cols = items.length <= 2 ? items.length : 3;
  const rows = [];
  for (let i = 0; i < items.length; i += cols) {
    const slice = items.slice(i, i + cols);
    while (slice.length < cols) {
      slice.push(row([spacer()], { flex: 1, height: 28 }));
    }
    rows.push(row(slice, { height: 28, gap: 6 }));
  }
  return column(rows, { gap: 6 });
}

// 1. systemSmall: concentric dual route cards.
function smallRouteCard(route, mask) {
  if (!route.policy) {
    return emptyRouteCard(route, {
      borderRadius: "auto",
      padding: [8, 11, 8, 11],
      titleSize: 12,
      badgeSize: 10,
      codeSize: 11,
      hintSize: 10,
    });
  }
  const status = routeStatus(route);
  const latency = latencyView(route.ping);
  const exit = route.exit;
  const city = compactLocation(exit);
  const stats = serviceStats(route);
  const ccFlag = flag(exit?.cc);

  return card(
    [
      row(
        [
          dot(6, status.color),
          text(route.name, 12, C.ink, "semibold"),
          spacer(),
          mono(latency.label, 11, latency.color, "semibold"),
        ],
        { gap: 4.5 },
      ),
      row(
        [
          ccFlag ? text(ccFlag, 12, C.ink) : null,
          mono(exit ? showIP(exit.ip, mask) : "异常", 13, exit ? C.ink : C.secondary, "bold", { minScale: 0.65 }),
          spacer(),
        ],
        { gap: 4 },
      ),
      spacer(),
      row(
        [
          text(city || "未知", 10, C.secondary),
          spacer(),
          stats
            ? badge(stats.ratio, stats.color, stats.bg, {
                size: 10,
                weight: "bold",
                mono: true,
                padding: [1.5, 5.5, 1.5, 5.5],
                borderRadius: 5,
              })
            : null,
        ],
        { gap: 4 },
      ),
    ],
    { flex: 1, borderRadius: "auto", padding: [8, 11, 8, 11], gap: 2 },
  );
}

function renderSmall(results, mask) {
  return {
    backgroundColor: C.bg,
    padding: 10,
    gap: 7,
    children: results.map(route => smallRouteCard(route, mask)),
  };
}

// 2. systemMedium: concentric 1/3 local telemetry card + 2/3 two route cards.
function mediumLocalCard(local, direct, directPing, mask, updated) {
  const latency = latencyView(directPing);
  const titleLabel = local.title === "蜂窝网络" ? "蜂窝" : local.title;
  const where = direct ? [flag(direct.cc), direct.city || shortName(direct.isp) || direct.cc].filter(Boolean).join(" ") : "";

  const iconBox = row([spacer(), symbol(local.symbol, 11, C.blue), spacer()], {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: C.blueBg,
  });

  return card(
    [
      row(
        [
          iconBox,
          column(
            [
              text(titleLabel, 11.5, C.ink, "semibold"),
              text(local.sub, 9.5, C.secondary),
            ],
            { gap: 0.5 },
          ),
          spacer(),
        ],
        { gap: 5 },
      ),
      column(
        [
          text("直连", 9.5, C.muted, "medium"),
          mono(direct ? showIP(direct.ip, mask) : "异常", 11.5, direct ? C.ink : C.secondary, "bold", {
            minScale: 0.6,
          }),
          text(where || "未知", 9.5, C.secondary, "regular", { minScale: 0.65 }),
        ],
        { gap: 1.5 },
      ),
      divider(),
      column(
        [
          kvMono("延迟", latency.shortLabel, latency.color, 10),
          kvMono("IPv6", local.ipv6 ? "可用" : "无", local.ipv6 ? C.green : C.muted, 10),
        ],
        { gap: 2.5 },
      ),
      spacer(),
      row([text("本机", 9.5, C.muted), spacer(), timeNode(updated, 9.5, C.muted)], { gap: 4 }),
    ],
    { flex: 1, borderRadius: "auto", padding: [9, 10, 9, 10], gap: 3 },
  );
}

function mediumRouteCard(route, mask) {
  if (!route.policy) {
    return emptyRouteCard(route, {
      borderRadius: "auto",
      padding: [8, 11, 8, 11],
      titleSize: 12,
      badgeSize: 10,
      codeSize: 11,
      hintSize: 10,
    });
  }
  const status = routeStatus(route);
  const latency = latencyView(route.ping);
  const exit = route.exit;
  const city = compactLocation(exit);
  const ccFlag = flag(exit?.cc);

  return card(
    [
      row(
        [
          dot(6, status.color),
          text(route.name, 12, C.ink, "semibold", { minScale: 0.7 }),
          kindBadge(exit?.kind, 9.5, { padding: [1.5, 4.5, 1.5, 4.5], borderRadius: 4.5 }),
          spacer(),
          mono(latency.label, 11, latency.color, "semibold"),
        ],
        { gap: 4.5 },
      ),
      row(
        [
          ccFlag ? text(ccFlag, 12, C.ink) : null,
          mono(exit ? showIP(exit.ip, mask) : "异常", 13, exit ? C.ink : C.secondary, "bold", { minScale: 0.65 }),
          spacer(),
          exit?.asn ? mono(exit.asn, 10, C.muted, "regular") : null,
        ],
        { gap: 4 },
      ),
      spacer(),
      divider(),
      row(
        [
          text(city || "未知", 10, C.secondary, "regular", { minScale: 0.7 }),
          spacer(),
          serviceMicroRow(route),
        ],
        { gap: 5 },
      ),
    ],
    { flex: 1, borderRadius: "auto", padding: [8, 11, 8, 11], gap: 2 },
  );
}

function renderMedium(results, local, direct, directPing, mask, updated) {
  return {
    backgroundColor: C.bg,
    padding: 10,
    children: [
      row(
        [
          mediumLocalCard(local, direct, directPing, mask, updated),
          column(results.map(route => mediumRouteCard(route, mask)), { flex: 2, gap: 7 }),
        ],
        { flex: 1, gap: 7, alignItems: "center" },
      ),
    ],
  };
}

// 3. systemLarge: Apple HIG 16pt safe-margin Edge dashboard.
function dashboardHeader(local, updated, opts = {}) {
  const iconSize = opts.iconSize || 14;
  const titleSize = opts.titleSize || 15.5;
  const badgeSize = opts.badgeSize || 10.5;
  const timeSize = opts.timeSize || 11;
  const netLabel = local.sub && local.sub !== local.title ? `${local.title} · ${local.sub}` : local.title;
  return row(
    [
      symbol("network", iconSize, C.ink),
      text("代理状态", titleSize, C.ink, "bold"),
      badge(netLabel, C.blue, C.blueBg, {
        size: badgeSize,
        icon: local.symbol,
        iconSize: badgeSize,
        padding: [2.5, 7, 2.5, 7],
      }),
      spacer(),
      timeNode(updated, timeSize, C.muted),
    ],
    { gap: 6 },
  );
}

function directStripLarge(local, direct, directPing, mask) {
  const latency = latencyView(directPing);
  const ccFlag = flag(direct?.cc);
  const where = locationText(direct);

  return card(
    [
      row(
        [
          text("直连", 10.5, C.muted, "medium"),
          ccFlag ? text(ccFlag, 12, C.ink) : null,
          mono(direct ? showIP(direct.ip, mask) : "异常", 13, direct ? C.ink : C.secondary, "bold"),
          text(where || "未知", 10.5, C.secondary),
          spacer(),
          badge(latency.label, latency.color, latency.bg, {
            size: 10.5,
            weight: "bold",
            mono: true,
            padding: [2, 6.5, 2, 6.5],
          }),
        ],
        { gap: 5 },
      ),
      divider(),
      row(
        [
          row([text("内网", 10.5, C.muted), mono(local.ip, 10.5, C.ink, "medium")], { gap: 4.5 }),
          spacer(),
          row(
            [
              text("IPv6", 10.5, C.muted),
              text(local.ipv6 ? "可用" : "无", 10.5, local.ipv6 ? C.green : C.muted, "semibold"),
            ],
            { gap: 4.5 },
          ),
          spacer(),
          text(local.sub || local.title, 10.5, C.secondary),
        ],
        { gap: 6 },
      ),
    ],
    { borderRadius: 14, padding: [10, 12, 10, 12], gap: 6 },
  );
}

function largeRouteCard(route, mask) {
  if (!route.policy) {
    return emptyRouteCard(route, {
      borderRadius: 14,
      padding: [10, 13, 10, 13],
      titleSize: 13.5,
      badgeSize: 10,
      codeSize: 12,
      hintSize: 10.5,
    });
  }
  const status = routeStatus(route);
  const latency = latencyView(route.ping);
  const exit = route.exit;
  const where = locationText(exit);
  const ccFlag = flag(exit?.cc);
  const stats = serviceStats(route);

  return card(
    [
      row(
        [
          dot(6.5, status.color),
          text(route.name, 13.5, C.ink, "bold"),
          badge(status.label, status.color, status.bg, {
            size: 10,
            padding: [2, 6, 2, 6],
            borderRadius: 5,
          }),
          kindBadge(exit?.kind, 10, { padding: [2, 6, 2, 6], borderRadius: 5 }),
          spacer(),
          mono(latency.label, 13, latency.color, "bold"),
        ],
        { gap: 5.5 },
      ),
      row(
        [
          ccFlag ? text(ccFlag, 15, C.ink) : null,
          mono(exit ? showIP(exit.ip, mask) : "异常", 17, exit ? C.ink : C.secondary, "bold"),
          spacer(),
          exit?.asn
            ? badge(exit.asn, C.secondary, C.surfaceAlt, {
                size: 10,
                mono: true,
                padding: [2, 6, 2, 6],
                bordered: true,
              })
            : null,
        ],
        { gap: 5.5 },
      ),
      row(
        [
          text(where || "地区未知", 11, C.secondary),
          spacer(),
          stats ? mono(stats.ratio, 11, stats.color, "semibold") : null,
        ],
        { gap: 6 },
      ),
      spacer(),
      divider(),
      serviceMatrixRow(route, false),
    ],
    { flex: 1, borderRadius: 14, padding: [10, 13, 10, 13], gap: 4 },
  );
}

function renderLarge(results, local, direct, directPing, mask, updated) {
  return {
    backgroundColor: C.bg,
    padding: [16, 16, 14, 16],
    gap: 9,
    children: [
      dashboardHeader(local, updated),
      directStripLarge(local, direct, directPing, mask),
      column(results.map(route => largeRouteCard(route, mask)), { flex: 1, gap: 9 }),
    ],
  };
}

// 4. systemExtraLarge: top header & direct strip + two side-by-side detail cards.
function directStripExtraLarge(local, direct, directPing, mask) {
  const latency = latencyView(directPing);
  const ccFlag = flag(direct?.cc);
  const where = locationText(direct);

  return card(
    [
      row(
        [
          column(
            [
              text("直连出口", 10.5, C.muted, "medium"),
              row(
                [
                  ccFlag ? text(ccFlag, 14, C.ink) : null,
                  mono(direct ? showIP(direct.ip, mask) : "异常", 14.5, direct ? C.ink : C.secondary, "bold"),
                ],
                { gap: 5 },
              ),
              text(where || "地区未知", 10.5, C.secondary),
            ],
            { flex: 2, height: 50, gap: 2.5 },
          ),
          vDivider(42),
          column(
            [
              text("直连延迟", 10.5, C.muted, "medium"),
              mono(latency.label, 14.5, latency.color, "bold"),
              mono("DIRECT", 10.5, C.muted),
            ],
            { flex: 1, height: 50, gap: 2.5 },
          ),
          vDivider(42),
          column(
            [
              text("内网地址", 10.5, C.muted, "medium"),
              mono(local.ip, 13.5, C.ink, "semibold", { minScale: 0.65 }),
              text(local.sub || local.title, 10.5, C.secondary),
            ],
            { flex: 1, height: 50, gap: 2.5 },
          ),
          vDivider(42),
          column(
            [
              text("IPv6", 10.5, C.muted, "medium"),
              text(local.ipv6 ? "可用" : "无", 14, local.ipv6 ? C.green : C.muted, "bold"),
              text(local.title, 10.5, C.secondary),
            ],
            { flex: 1, height: 50, gap: 2.5 },
          ),
        ],
        { height: 50, gap: 14, alignItems: "center" },
      ),
    ],
    { borderRadius: 14, padding: [11, 16, 11, 16] },
  );
}

function extraLargeRouteCard(route, mask) {
  if (!route.policy) {
    return emptyRouteCard(route, {
      borderRadius: 14,
      padding: [14, 16, 14, 16],
      titleSize: 14,
      badgeSize: 10.5,
      codeSize: 13,
      hintSize: 11,
    });
  }
  const status = routeStatus(route);
  const latency = latencyView(route.ping);
  const exit = route.exit;
  const where = locationText(exit);
  const ccFlag = flag(exit?.cc);
  const stats = serviceStats(route);

  return card(
    [
      row(
        [
          dot(7, status.color),
          text(route.name, 14, C.ink, "bold"),
          badge(status.label, status.color, status.bg, { size: 10.5, padding: [2, 6.5, 2, 6.5] }),
          kindBadge(exit?.kind, 10.5, { padding: [2, 6.5, 2, 6.5] }),
          spacer(),
          mono(latency.label, 14, latency.color, "bold"),
        ],
        { gap: 6 },
      ),
      row(
        [
          ccFlag ? text(ccFlag, 17, C.ink) : null,
          mono(exit ? showIP(exit.ip, mask) : "异常", 19, exit ? C.ink : C.secondary, "bold"),
          spacer(),
          exit?.asn
            ? badge(exit.asn, C.secondary, C.surfaceAlt, {
                size: 10.5,
                mono: true,
                padding: [2, 6.5, 2, 6.5],
                bordered: true,
              })
            : null,
        ],
        { gap: 6 },
      ),
      row(
        [
          text(where || "地区未知", 11.5, C.secondary),
          spacer(),
          exit?.cc ? mono(exit.cc.toUpperCase(), 10.5, C.muted, "medium") : null,
        ],
        { gap: 6 },
      ),
      divider(),
      row(
        [
          text("服务可达性", 11, C.muted, "medium"),
          spacer(),
          stats
            ? badge(stats.ratio, stats.color, stats.bg, {
                size: 10.5,
                weight: "bold",
                mono: true,
                padding: [2, 6.5, 2, 6.5],
              })
            : null,
        ],
        { gap: 6 },
      ),
      serviceGridExtraLarge(route),
      spacer(),
    ],
    { flex: 1, borderRadius: 14, padding: [14, 16, 14, 16], gap: 7 },
  );
}

function renderExtraLarge(results, local, direct, directPing, mask, updated) {
  return {
    backgroundColor: C.bg,
    padding: [18, 18, 16, 18],
    gap: 11,
    children: [
      dashboardHeader(local, updated, { iconSize: 15, titleSize: 16, badgeSize: 11, timeSize: 11.5 }),
      directStripExtraLarge(local, direct, directPing, mask),
      row(results.map(route => extraLargeRouteCard(route, mask)), { flex: 1, gap: 11, alignItems: "center" }),
    ],
  };
}

// 5. accessoryRectangular: two compact telemetry rows.
function accessoryRectRow(route) {
  if (!route.policy) {
    return row(
      [
        dot(6, C.muted),
        text(route.name, 13, C.ink, "semibold"),
        spacer(),
        text("未配置", 11, C.muted),
      ],
      { gap: 5 },
    );
  }
  const status = routeStatus(route);
  const latency = latencyView(route.ping);
  const regionCode = route.exit?.cc ? route.exit.cc.toUpperCase() : "";

  return row(
    [
      dot(6, status.color),
      text(route.name, 13, C.ink, "semibold", { minScale: 0.7 }),
      regionCode ? mono(regionCode, 10.5, C.secondary, "medium") : null,
      spacer(),
      mono(latency.shortLabel, 12.5, latency.color, "bold"),
    ],
    { gap: 5 },
  );
}

function renderAccessoryRectangular(results) {
  return {
    padding: [2, 2, 2, 2],
    children: [
      spacer(),
      column([accessoryRectRow(results[0]), divider(), accessoryRectRow(results[1])], { gap: 6 }),
      spacer(),
    ],
  };
}

// 6. accessoryInline: compact single-line summary.
function renderAccessoryInline(results) {
  const configured = results.filter(r => r.policy);
  const list = configured.length ? configured : results;
  const summary = list
    .map(route => `${route.name} ${route.policy ? latencyView(route.ping).shortLabel : "未配置"}`)
    .join(" · ");
  return {
    children: [text(summary, 13, C.ink, "medium")],
  };
}

// 7. accessoryCircular: network icon + best latency & reachable count.
function renderAccessoryCircular(results) {
  const configured = results.filter(r => r.policy);
  const reachable = configured.filter(r => r.ping && r.ping.ms !== null && r.ping.ms !== undefined);
  const bestMs = reachable.length ? Math.min(...reachable.map(r => r.ping.ms)) : null;

  let tone = C.muted;
  let primary = text("未配置", 11, C.muted, "medium");
  if (configured.length) {
    if (bestMs !== null) {
      tone = bestMs < 250 ? C.green : bestMs < 600 ? C.amber : C.red;
      primary = mono(`${bestMs}ms`, 13.5, tone, "bold", { minScale: 0.65 });
    } else {
      tone = C.red;
      primary = text("超时", 12, C.red, "semibold");
    }
  }
  const secondary = configured.length
    ? mono(`${reachable.length}/${configured.length}`, 10, reachable.length === configured.length ? C.secondary : C.amber, "medium")
    : null;

  return {
    children: [
      spacer(),
      row([
        spacer(),
        column([symbol("network", 15, tone), primary, secondary], { alignItems: "center", gap: 2 }),
        spacer(),
      ]),
      spacer(),
    ],
  };
}

export default async function (ctx) {
  const family = ctx.widgetFamily || "systemMedium";
  const isInline = family === "accessoryInline";
  const isCircular = family === "accessoryCircular";
  const isRect = family === "accessoryRectangular";
  const isAccessory = isInline || isCircular || isRect;
  const isSmall = family === "systemSmall";

  const wantDirect = !isSmall && !isAccessory;
  const wantExit = !isInline && !isCircular;
  const wantServices = !isAccessory;

  const mask = /^(1|true|yes|on)$/i.test((ctx.env?.MASK_IP || "").trim());
  const pingUrl = (ctx.env?.CHECK_URL || "").trim() || PROXY_PING;
  const routes = [readRoute(ctx, 1), readRoute(ctx, 2)];

  // Run latency measurements first so concurrent lookups do not skew timings.
  const pings = await Promise.all([
    ...routes.map(route => (route.policy ? ping(ctx, pingUrl, route.policy) : null)),
    wantDirect ? ping(ctx, DIRECT_PING, "DIRECT") : null,
  ]);

  const probes = await Promise.all([
    ...routes.map(route => (route.policy && (wantExit || wantServices) ? probeRoute(ctx, route, wantExit, wantServices) : null)),
    wantDirect ? queryExit(ctx, "DIRECT") : null,
  ]);

  const results = routes.map((route, idx) => ({
    ...route,
    ping: pings[idx],
    exit: probes[idx]?.exit || null,
    states: probes[idx]?.states || [],
  }));
  const direct = probes[2] || null;
  const directPing = pings[2] || null;
  const updated = new Date();
  const refreshAfter = new Date(updated.getTime() + REFRESH_MINUTES * 60 * 1000).toISOString();

  let spec;
  if (isInline) {
    spec = renderAccessoryInline(results);
  } else if (isCircular) {
    spec = renderAccessoryCircular(results);
  } else if (isRect) {
    spec = renderAccessoryRectangular(results);
  } else if (isSmall) {
    spec = renderSmall(results, mask);
  } else if (family === "systemLarge") {
    spec = renderLarge(results, readLocal(ctx, direct), direct, directPing, mask, updated);
  } else if (family === "systemExtraLarge") {
    spec = renderExtraLarge(results, readLocal(ctx, direct), direct, directPing, mask, updated);
  } else {
    spec = renderMedium(results, readLocal(ctx, direct), direct, directPing, mask, updated);
  }

  return {
    type: "widget",
    refreshAfter,
    ...spec,
    children: (spec.children || []).filter(Boolean),
  };
}
