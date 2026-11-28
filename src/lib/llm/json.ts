/**
 * Robustly extract a JSON object from an LLM response.
 * Handles markdown fences, leading prose, trailing commentary and
 * truncated-but-balanced objects.
 */
export function extractJson<T = unknown>(text: string): T {
  const trimmed = text.trim();
  // 1) Direct parse
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    /* fall through */
  }
  // 2) Strip code fences
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    try {
      return JSON.parse(fence[1].trim()) as T;
    } catch {
      /* fall through */
    }
  }
  // 3) Balanced-brace scan for the first complete object
  const start = trimmed.search(/[{[]/);
  if (start === -1) {
    throw new Error(`No JSON found in model output: ${trimmed.slice(0, 220)}`);
  }
  const open = trimmed[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        return JSON.parse(trimmed.slice(start, i + 1)) as T;
      }
    }
  }
  // 4) Last resort: greedy slice
  const lastClose = trimmed.lastIndexOf(close);
  if (lastClose > start) {
    return JSON.parse(trimmed.slice(start, lastClose + 1)) as T;
  }
  throw new Error(`Unbalanced JSON in model output: ${trimmed.slice(0, 220)}`);
}
