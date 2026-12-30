/**
 * dsh-effort-gear — pure Auto effort policy.
 *
 * No I/O, no globals: classify a claimed user prompt into one of four effort
 * tiers, then map that tier onto the selected model's own `reasoning.efforts`
 * list (low -> high in the adapter's declared order). Never picks "off"
 * reasoning when a thinking effort is available.
 */

/** @typedef {'light' | 'balanced' | 'deep' | 'max'} EffortTier */

export const AUTO_TIERS = Object.freeze(['light', 'balanced', 'deep', 'max']);

export const AUTO_TIER_LABELS = Object.freeze({
  light: '轻量',
  balanced: '均衡',
  deep: '深入',
  max: '最高',
});

const SIMPLE_RE = /^(?:你好|您好|hi|hello|hey|嗨|哈喽|在吗|在不在|谢谢|多谢|感谢|好的|好|嗯|嗯嗯|哦|ok|okay|thanks|thank\s+you|thx|继续|收到|可以|行|是的|对|早|早上好|晚上好|晚安)[\s!！。,.，?？~～]*$/i;

const CODE_RE = /```|`[^`\n]+`|\b(?:function|const|let|var|class|import|export|return|async|await|def|lambda|SELECT|INSERT|UPDATE|DELETE|git|npm|pnpm|node|python|java|typescript|javascript|sql|regex|stack\s*trace|TypeError|ReferenceError|SyntaxError|Exception|debug|refactor|API|bug)\b|代码|函数|报错|异常|编译|调试|接口|脚本|单元测试|重构|堆栈|报错信息/i;

const MATH_RE = /\\frac|\\sum|\\int|\\sqrt|\\begin\{|∑|∫|√|≤|≥|≠|≈|π|θ|∂|Δ|方程|积分|微分|概率|几何|证明|推导|求解|公式|定理|数列|排列组合|复杂度/;

const DEEP_RE = /分析|比较|对比|权衡|利弊|为什么|为何|原理|机制|原因|设计|架构|方案|规划|计划|步骤|流程|策略|优化|评估|综述|研究|论证|反驳|逻辑|全面|详细|深入|系统|拆解|排查|定位|根因|复盘|总结|提炼|改写|润色|建议|选择|推荐|风险|影响|区别|优劣|可行/g;

const MAX_RE = /仔细|认真|充分|彻底|穷尽|严格|严谨|一步一步|逐步|详细推导|深入分析|全面分析|多角度|最高|最强|不要偷懒|完整(?:地)?(?:分析|推导|实现|方案|代码)|think\s+hard|step\s+by\s+step|deep\s+dive|rigorous(?:ly)?|prove\s+rigorously|exhaustive|comprehensive|in\s+depth/i;

const TASK_RE = /帮我|请(?:你)?|写一?[封篇段份个]?|起草|翻译|改写|润色|总结|概括|解释|说明|介绍|列出|生成|制作|策划|推荐|建议|怎么|如何|是什么|区别|有哪些/i;

/**
 * Extract plain text and attachment counts from DSH user messages.
 * Understands the core content blocks (`text`, `image`, `file`); unknown
 * blocks are ignored rather than guessed.
 * @param {unknown} messages
 * @returns {{ text: string, images: number, files: number }}
 */
export function promptStats(messages) {
  let text = '';
  let images = 0;
  let files = 0;
  if (!Array.isArray(messages)) return { text, images, files };
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue;
    const content = message.content;
    if (typeof content === 'string') {
      text += `\n${content}`;
      continue;
    }
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'text' && typeof block.text === 'string') {
        text += `\n${block.text}`;
      } else if (block.type === 'image') {
        images += 1;
      } else if (block.type === 'file') {
        files += 1;
      }
    }
  }
  return { text: text.trim(), images, files };
}

/**
 * Classify claimed user messages into an effort tier.
 * Returns null when there is no user text/attachment to inspect (for example
 * a tool-continuation step), so the caller can keep the previous tier.
 * @param {unknown} messages
 * @returns {{ tier: EffortTier, score: number, length: number, reasons: string[], images: number, files: number } | null}
 */
export function classifyPrompt(messages) {
  const { text, images, files } = promptStats(messages);
  const length = Array.from(text).length;
  if (length === 0 && images === 0 && files === 0) return null;

  const trimmed = text.trim();
  if (images === 0 && files === 0 && SIMPLE_RE.test(trimmed)) {
    return { tier: 'light', score: 0, length, reasons: ['闲聊/短句'], images, files };
  }

  let score = 0;
  const reasons = [];
  const add = (points, reason) => { score += points; if (!reasons.includes(reason)) reasons.push(reason); };
  const hasCodeFence = /```/.test(text);
  const hasCode = hasCodeFence || CODE_RE.test(text);
  const hasMath = MATH_RE.test(text);
  const deepMatches = text.match(DEEP_RE) || [];
  const hasMax = MAX_RE.test(text);
  const hasTask = TASK_RE.test(text);

  if (images + files > 0) add(1, '带附件');
  if (hasCodeFence) add(2, '代码块');
  else if (hasCode) add(2, '代码/调试');
  if (hasMath) add(2, '数学/证明');
  if (deepMatches.length > 0) add(deepMatches.length >= 3 ? 2 : 1, '需要分析/设计');
  if (hasTask) add(1, '任务请求');
  if (hasMax) add(3, '明确要求深入/严谨');
  if (length >= 120) add(1, '内容较长');
  if (length >= 600) add(1, '长文本');
  if (length >= 2000) add(2, '超长文本');
  const questions = (text.match(/[?？]/g) || []).length;
  if (questions >= 2) add(1, '多个问题');
  if (/^\s*(?:[-*•]|\d+[.、)])\s+/m.test(text)) add(1, '条目清单');

  let tier;
  if (score >= 7 || (hasMax && score >= 4)) tier = 'max';
  else if (score >= 4 || (score >= 3 && (hasCode || hasMath || deepMatches.length >= 2))) tier = 'deep';
  else if (score >= 1 || length >= 40) tier = 'balanced';
  else tier = 'light';
  if (reasons.length === 0) reasons.push('短句');
  return { tier, score, length, reasons, images, files };
}

function isOffEffort(effort) {
  const id = typeof effort === 'string' ? effort : effort?.id;
  if (typeof id !== 'string') return false;
  return /^(?:off|none|disabled|no[-_ ]?think(?:ing)?)$/i.test(id.trim());
}

/**
 * Pick one effort from a DSH `reasoning` metadata object for a tier.
 * - `efforts` is least -> greatest as declared by the adapter.
 * - `off` / `none` style entries are skipped whenever a thinking effort exists.
 * - `balanced` prefers an explicit medium/mid id when the model has one;
 *   otherwise uses a 40% rank. `deep` uses a 70% rank, `max` the top effort.
 * @param {{ efforts?: Array<{id?: string, name?: string} | string>, defaultEffort?: string } | undefined | null} reasoning
 * @param {EffortTier} tier
 * @returns {{ id: string, name?: string } | undefined}
 */
export function pickEffortForTier(reasoning, tier) {
  const raw = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
  const efforts = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim() !== '') {
      efforts.push({ id: item, name: item });
    } else if (item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim() !== '') {
      efforts.push({ id: item.id, name: typeof item.name === 'string' && item.name !== '' ? item.name : item.id });
    }
  }
  if (efforts.length === 0) return undefined;
  const thinking = efforts.filter((e) => !isOffEffort(e));
  if (thinking.length === 0) return undefined;
  const pool = thinking;
  if (pool.length === 1) return pool[0];

  const norm = (s) => s.trim().toLowerCase();
  if (tier === 'light') return pool[0];
  if (tier === 'balanced') {
    const explicit = pool.find((e) => /^(?:medium|mid|balanced)$/.test(norm(e.id)) || /^(?:medium|mid)$/.test(norm(e.name)));
    if (explicit) return explicit;
    return pool[Math.round(0.4 * (pool.length - 1))];
  }
  if (tier === 'deep') {
    return pool[Math.round(0.7 * (pool.length - 1))];
  }
  return pool[pool.length - 1];
}

/** Return the last user-visible text preview for diagnostics/tooltips. */
export function promptPreview(messages, maxChars = 80) {
  const { text } = promptStats(messages);
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= maxChars) return flat;
  return `${flat.slice(0, Math.max(0, maxChars - 1))}…`;
}
