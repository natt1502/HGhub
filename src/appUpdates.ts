const RELEASE_API = "https://api.github.com/repos/natt1502/HGhub/releases/latest";
const RELEASE_PREFIX = "https://github.com/natt1502/HGhub/releases/tag/";

export type AppRelease = { tag: string; url: string; available: boolean };

function headerSeconds(value: string | null): number {
  if (!value || !/^[0-9]+$/.test(value)) return 0;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : 0;
}

function compareNumeric(left: string, right: string): number {
  if (left.length !== right.length) return left.length > right.length ? 1 : -1;
  return left === right ? 0 : left > right ? 1 : -1;
}

function versionParts(value: string) {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/.exec(value);
  const prerelease = match?.[4]?.split(".") ?? [];
  if (!match || prerelease.some(part => /^0\d+$/.test(part))) throw new Error("Không nhận diện được phiên bản, vui lòng thử lại sau");
  return { core: match.slice(1, 4), prerelease };
}

// SemVer precedence: numeric components, then prerelease identifiers; ignore build metadata.
export function compareVersions(left: string, right: string): number {
  const a = versionParts(left), b = versionParts(right);
  for (let i = 0; i < 3; i++) {
    const diff = compareNumeric(a.core[i], b.core[i]);
    if (diff !== 0) return diff;
  }
  if (!a.prerelease.length || !b.prerelease.length) return Number(!a.prerelease.length) - Number(!b.prerelease.length);
  for (let i = 0; i < Math.max(a.prerelease.length, b.prerelease.length); i++) {
    const x = a.prerelease[i], y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny) return compareNumeric(x, y);
    if (nx !== ny) return nx ? -1 : 1;
    return x > y ? 1 : -1;
  }
  return 0;
}

export async function checkAppUpdate(currentVersion: string, signal: AbortSignal): Promise<AppRelease | null> {
  let response: Response;
  try {
    response = await fetch(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      credentials: "omit", cache: "no-store", signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Không thể kết nối GitHub, vui lòng kiểm tra mạng và thử lại");
  }
  if (response.status === 404) return null;
  const exhausted = response.headers.get("x-ratelimit-remaining") === "0";
  if (response.status === 429 || (response.status === 403 && (exhausted || response.headers.has("retry-after")))) {
    const retryAfter = headerSeconds(response.headers.get("retry-after"));
    // GitHub 的 reset 是 UTC epoch 秒，只有主配额耗尽时才是重试限制。
    const resetAt = exhausted ? headerSeconds(response.headers.get("x-ratelimit-reset")) : 0;
    const wait = Math.max(retryAfter, resetAt - Math.floor(Date.now() / 1000));
    throw new Error(wait > 0
      ? `Đã đạt giới hạn yêu cầu GitHub, vui lòng thử lại sau khoảng ${wait} giây`
      : "Đã đạt giới hạn yêu cầu GitHub, vui lòng thử lại sau");
  }
  if (!response.ok) throw new Error(`Kiểm tra cập nhật thất bại (HTTP ${response.status}), vui lòng thử lại sau`);
  let data;
  try { data = await response.json(); }
  catch { throw new Error("Thông tin phát hành từ GitHub không hợp lệ, vui lòng thử lại sau"); }
  if (!data || typeof data.tag_name !== "string" || typeof data.html_url !== "string" || data.draft !== false || data.prerelease !== false) {
    throw new Error("Thông tin phát hành từ GitHub không hợp lệ, vui lòng thử lại sau");
  }
  const available = compareVersions(data.tag_name, currentVersion) > 0;
  // Only offer the release page belonging to this repository and this exact tag.
  if (data.html_url !== RELEASE_PREFIX + data.tag_name && data.html_url !== RELEASE_PREFIX + encodeURIComponent(data.tag_name)) {
    throw new Error("Liên kết phát hành từ GitHub không hợp lệ, vui lòng thử lại sau");
  }
  return { tag: data.tag_name, url: data.html_url, available };
}
