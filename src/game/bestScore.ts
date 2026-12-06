const KEY = 'gesture-mage-best-score'
export function saveBestScore(score: number): number {
  let best = score
  try {
    const previous = Number(localStorage.getItem(KEY))
    if (Number.isFinite(previous)) best = Math.max(score, previous)
    localStorage.setItem(KEY, String(best))
  } catch { /* Storage can be disabled; the run still finishes normally. */ }
  return best
}
