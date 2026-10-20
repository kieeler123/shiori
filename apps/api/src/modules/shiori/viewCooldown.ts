const COOL_MS = 10 * 60 * 1000;

const recentViews = new Map<string, number>();
const pendingViews = new Set<string>();

export async function runWithViewCooldown(
  visitorKey: string,
  itemId: string,
  increment: () => Promise<void>,
): Promise<boolean> {
  const key = `${visitorKey}:${itemId}`;
  const now = Date.now();

  const last = recentViews.get(key);

  if (last !== undefined && now - last < COOL_MS) {
    return false;
  }

  // 동시에 들어온 중복 요청 차단
  if (pendingViews.has(key)) {
    return false;
  }

  pendingViews.add(key);

  try {
    await increment();

    // RPC 성공 후에만 쿨다운 기록
    recentViews.set(key, Date.now());

    return true;
  } finally {
    pendingViews.delete(key);
  }
}
