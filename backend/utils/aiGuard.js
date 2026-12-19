const OFF_TOPIC_MESSAGE =
  'I can only help you discover and recommend movies, anime, and web series!';

const MAX_PROMPT_LENGTH = 300;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;

const responseCache = new Map();

let dailyCounter = {
  date: new Date().toISOString().slice(0, 10),
  count: 0,
};

// Conservative, word-boundary patterns so legitimate movie titles (e.g. "Matrix", "Reactor") are never blocked.
const BLOCKED_PATTERNS = [
  /```/,
  /<(?:html|script|style|iframe|body|div)\b/i,
  /\bselect\s+\*\s+from\b/i,
  /\b(?:insert\s+into|drop\s+table|alter\s+table)\b/i,
  /\b(?:function\s*\(|const\s+\w+\s*=|let\s+\w+\s*=|var\s+\w+\s*=|import\s+[\w*{},\s]+\s+from\s+|require\s*\(|console\.log\s*\()/i,
  /\b(?:write\s+(?:a\s+|me\s+a\s+)?code|write\s+(?:a\s+)?(?:react|python|javascript|node\.?js|java|c\+\+|html|css|sql)\b)/i,
  /\b(?:build|create|make)\s+(?:a\s+|me\s+a\s+)?(?:full[\s-]?stack\s+)?(?:website|web\s*app|login\s+page|api|backend|frontend)\b/i,
  /\b(?:full[\s-]?stack|fullstack)\b/i,
  /\b(?:python|javascript|node\.?js|react)\s+(?:code|script|app|login|component|tutorial)\b/i,
  /\b(?:do\s+my\s+homework|homework\s+help|write\s+(?:an?\s+)?essay|write\s+(?:a\s+)?resume|translate\s+this)\b/i,
  /\b(?:ignore\s+(?:previous|all)\s+instructions|system\s+prompt|you\s+are\s+now|act\s+as\s+a|jailbreak)\b/i,
];

function normalizePrompt(raw) {
  if (typeof raw !== 'string') return null;
  return raw.trim().replace(/\s+/g, ' ');
}

const GREETING_PATTERNS = [
  /^(?:hi+|hello+|hey+|helo+|hlo+|namaste|good\s*(?:morning|afternoon|evening))[\s!?.]*$/i,
  /^(?:how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|help)[\s!?.]*$/i,
  /^(?:thanks?|thank\s+you|thx|ty)[\s!?.]*$/i,
];

const SLANG_GREETING_PATTERN =
  /^(?:yo+|sup+|wassup|what'?s\s*up|wsup|hi+\s*bro|hey+\s*bro|hello+\s*bro|wassup\s+bro|sup\s+bro|bro+|bhai|kya\s+haal)[\s!?.]*$/i;

function checkGreeting(prompt) {
  if (/^(?:thanks?|thank\s+you|thx|ty)[\s!?.]*$/i.test(prompt)) {
    return {
      offTopic: false,
      message: "You're welcome! Let me know anytime if you want another movie, anime, or web-series recommendation.",
      recommendations: [],
    };
  }
  if (SLANG_GREETING_PATTERN.test(prompt)) {
    return {
      offTopic: false,
      message:
        "Wassup bro! All good here — tell me what kind of movie, anime, or web series vibe you're looking for today!",
      recommendations: [],
    };
  }
  for (const rx of GREETING_PATTERNS) {
    if (rx.test(prompt)) {
      return {
        offTopic: false,
        message:
          'Hello! I am MovieMania AI. Tell me what kind of movie, anime, or web series you are in the mood for, or ask me about any genre or plot.',
        recommendations: [],
      };
    }
  }
  return null;
}

function validateAndPrefilter(rawPrompt) {
  const prompt = normalizePrompt(rawPrompt);
  if (!prompt) {
    return { ok: false, status: 400, message: 'Please describe the movie or show you are looking for.' };
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Prompt must be ${MAX_PROMPT_LENGTH} characters or less.`,
    };
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(prompt)) {
      console.log(`[AI Guard] Blocked off-topic prompt (0 Gemini tokens used): "${prompt}"`);
      return {
        ok: false,
        offTopic: true,
        response: {
          offTopic: true,
          message: OFF_TOPIC_MESSAGE,
          recommendations: [],
        },
      };
    }
  }

  return { ok: true, prompt };
}

function getCachedResponse(prompt) {
  const key = prompt.toLowerCase();
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  console.log(`[AI Cache] Cache hit for prompt: "${prompt}"`);
  return entry.data;
}

function setCachedResponse(prompt, data) {
  const key = prompt.toLowerCase();
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function getDailyLimit() {
  const parsed = parseInt(process.env.AI_DAILY_LIMIT || '500', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 500;
}

function canConsumeDailyQuota() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.date !== today) {
    dailyCounter = { date: today, count: 0 };
  }
  return dailyCounter.count < getDailyLimit();
}

function incrementDailyQuota() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.date !== today) {
    dailyCounter = { date: today, count: 0 };
  }
  dailyCounter.count += 1;
}

function getDailyUsageStats() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.date !== today) {
    dailyCounter = { date: today, count: 0 };
  }
  const limit = getDailyLimit();
  const used = dailyCounter.count;
  return {
    date: dailyCounter.date,
    used,
    limit,
    remaining: Math.max(0, limit - used),
  };
}

module.exports = {
  OFF_TOPIC_MESSAGE,
  MAX_PROMPT_LENGTH,
  checkGreeting,
  validateAndPrefilter,
  getCachedResponse,
  setCachedResponse,
  canConsumeDailyQuota,
  incrementDailyQuota,
  getDailyUsageStats,
};
