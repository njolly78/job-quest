'use strict';
// Claude features for Job Quest, run in the main process with the player's own API key.
// Uses the official Anthropic SDK (@anthropic-ai/sdk). Never logs the key.
//
// - scoutJobs: web search (server tool) for real US postings, then structured extraction.
// - tailorResume / coverLetter: structured outputs from the real resume text + a posting.
// Every request opts into server-side refusal fallbacks (`fallbacks: "default"` with the
// server-side-fallback beta), checks stop_reason before reading content, and maps SDK
// errors to friendly messages.

const AnthropicSDK = require('@anthropic-ai/sdk');
const { betaZodOutputFormat } = require('@anthropic-ai/sdk/helpers/beta/zod');
const { JobsSchema, ResumeSchema, CoverSchema } = require('./schemas');

const Anthropic = AnthropicSDK.Anthropic;
const MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5'];
const DEFAULT_MODEL = 'claude-sonnet-5-5';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const API_BASE = 'https://api.anthropic.com';
const MAX_PAUSE_RESUMES = 4;

// Published per-million-token prices (USD) for the cost estimates shown in the app.
const PRICES = {
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-opus-5-5': { input: 4, output: 20 },
};
const WEB_SEARCH_PRICE = 10 / 1000; // $10 per 1,000 searches

class JQError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function pickModel(model) {
  return MODELS.includes(model) ? model : DEFAULT_MODEL;
}

function makeClient(apiKey) {
  // Explicit key and base URL so stray environment variables can't redirect or replace them.
  return new Anthropic({ apiKey, authToken: null, baseURL: API_BASE, maxRetries: 2, timeout: 10 * 60 * 1000 });
}

function addUsage(total, usage) {
  if (!usage) return total;
  total.input += (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
  total.output += usage.output_tokens || 0;
  total.searches += (usage.server_tool_use && usage.server_tool_use.web_search_requests) || 0;
  return total;
}

function estimateCost(model, usage) {
  const p = PRICES[pickModel(model)];
  const cost = (usage.input / 1e6) * p.input + (usage.output / 1e6) * p.output + usage.searches * WEB_SEARCH_PRICE;
  return Math.round(cost * 1000) / 1000;
}

/** Turn any thrown error into { code, message } the renderer can show. Never includes the key. */
function friendlyError(err, model) {
  const m = pickModel(model);
  if (err instanceof JQError) return { code: err.code, message: err.message };
  if (err instanceof Anthropic.APIUserAbortError) return { code: 'cancelled', message: 'Cancelled.' };
  if (err instanceof Anthropic.AuthenticationError) {
    return { code: 'auth', message: 'Your API key was not accepted. It may have been revoked or mistyped. Paste a fresh key in Settings.' };
  }
  if (err instanceof Anthropic.PaymentRequiredError) {
    return { code: 'credit', message: 'Your Anthropic account is out of credit. Add credits under Billing at console.anthropic.com, then try again.' };
  }
  if (err instanceof Anthropic.PermissionDeniedError) {
    return { code: 'permission', message: `This API key isn't allowed to use ${m} or web search. Check the key's workspace in the Anthropic Console, or switch models in Settings.` };
  }
  if (err instanceof Anthropic.NotFoundError) {
    return { code: 'model', message: `The model ${m} isn't available to this API key. Try the other model in Settings.` };
  }
  if (err instanceof Anthropic.RateLimitError) {
    if (err.errorCode === 'enforced_spend_limit_reached') {
      return { code: 'spend_limit', message: 'Your Anthropic account reached its monthly spend limit. Raise the limit in the Console or wait until it resets.' };
    }
    return { code: 'rate_limit', message: 'Claude is getting too many requests from this key right now. Wait a minute and try again.' };
  }
  if (err instanceof Anthropic.OverloadedError) {
    return { code: 'overloaded', message: 'Claude is overloaded right now. Try again in a few minutes.' };
  }
  if (err instanceof Anthropic.InternalServerError) {
    return { code: 'server', message: 'Anthropic had a server problem. Try again shortly.' };
  }
  if (err instanceof Anthropic.BadRequestError) {
    // e.g. "Your credit balance is too low ..." arrives as a 400; show the API's own words.
    return { code: 'bad_request', message: `Claude couldn't handle that request: ${err.error?.error?.message || err.message}` };
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return { code: 'timeout', message: 'The request timed out. Check your internet connection and try again.' };
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return { code: 'network', message: "Couldn't reach Anthropic. Check your internet connection and try again." };
  }
  if (err instanceof Anthropic.APIError) {
    // Errors that arrive inside a stream have no HTTP status; branch on the error type.
    if (err.type === 'billing_error') return { code: 'credit', message: 'Your Anthropic account is out of credit. Add credits under Billing at console.anthropic.com.' };
    if (err.type === 'rate_limit_error') return { code: 'rate_limit', message: 'Claude is busy (rate limit). Wait a minute and try again.' };
    if (err.type === 'overloaded_error') return { code: 'overloaded', message: 'Claude is overloaded right now. Try again in a few minutes.' };
    if (err.type === 'authentication_error') return { code: 'auth', message: 'Your API key was not accepted. Paste a fresh key in Settings.' };
    return { code: 'api', message: `Claude returned an error${err.status ? ` (${err.status})` : ''}. Try again in a moment.` };
  }
  if (err instanceof Anthropic.AnthropicError) {
    // e.g. structured output that could not be parsed (truncated or declined mid-answer).
    return { code: 'unreadable', message: "Claude's answer came back incomplete. Try again." };
  }
  return { code: 'unknown', message: 'Something went wrong talking to Claude. Try again.' };
}

function logError(where, err) {
  // Class name, status and type only: no request bodies, no key.
  const name = err && err.constructor ? err.constructor.name : typeof err;
  console.error(`[claude] ${where} failed: ${name}${err && err.status ? ` status=${err.status}` : ''}${err && err.type ? ` type=${err.type}` : ''}${err && err.code ? ` code=${err.code}` : ''}`);
}

function refusalError(msg) {
  const cat = msg.stop_details && msg.stop_details.category;
  return new JQError('refusal', `Claude declined this request${cat ? ` (${cat})` : ''}. Try rewording your search settings or job details.`);
}

/** Cheap key check: list models (free). */
async function testKey(apiKey) {
  const client = makeClient(apiKey);
  const page = await client.models.list({ limit: 20 });
  const ids = (page.data || []).map((m) => m.id);
  return { models: ids };
}

// ---------------------------------------------------------------- scouting

const LEVEL_TEXT = { entry: 'entry level / junior', mid: 'mid level', senior: 'senior', any: 'any seniority' };
const STYLE_TEXT = { remote: 'remote only', hybrid: 'hybrid', onsite: 'on-site', any: 'remote, hybrid or on-site' };

function clean(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);
}

function describeSearch(search) {
  const lines = [];
  lines.push(`- Roles: ${clean(search.roles, 300) || 'any role that fits the skills below'}`);
  lines.push(`- Seniority: ${LEVEL_TEXT[search.level] || LEVEL_TEXT.any}`);
  lines.push(`- Location: ${clean(search.location, 150) || 'anywhere in the US'}`);
  lines.push(`- Work style: ${STYLE_TEXT[search.workStyle] || STYLE_TEXT.any}`);
  if (clean(search.skills, 600)) lines.push(`- Skills: ${clean(search.skills, 600)}`);
  if (Number(search.minSalary) > 0) lines.push(`- Minimum salary: $${Math.round(Number(search.minSalary)).toLocaleString('en-US')} per year (skip postings that clearly pay less)`);
  if (clean(search.avoid, 300)) lines.push(`- Avoid: ${clean(search.avoid, 300)}`);
  return lines.join('\n');
}

function buildScoutPrompt(search, knownUrls) {
  // Only the search settings go out: never the hero's name or resume.
  const known = knownUrls.slice(0, 80);
  return [
    'You are a job scout. Use web search to find real, currently open job postings in the United States that match this search:',
    '',
    describeSearch(search),
    '',
    'Instructions:',
    '- Search job boards and company career pages (for example Greenhouse, Lever, Ashby, Workday, LinkedIn, Indeed, company sites).',
    '- Only include postings you actually saw in search results, with a direct https link to the posting itself, not a search page.',
    '- Prefer postings from the last 30 days and skip any that say they are closed or no longer accepting applications.',
    '- Never invent a company, title, salary or URL.',
    '- Aim for 8 to 10 distinct postings.',
    known.length ? `- Skip these postings, already seen:\n${known.map((u) => `  ${u}`).join('\n')}` : null,
    '',
    'For each posting, write: title, company, location, direct URL, salary if listed, when it was posted if listed, and a one-sentence summary.',
  ].filter((l) => l !== null).join('\n');
}

function buildExtractPrompt(search, notes, sources) {
  return [
    'Below are notes from a web search for job postings, followed by the URLs that appeared in the search results.',
    'Turn them into a list of up to 10 postings.',
    '',
    'Rules:',
    '- Only use postings and URLs that appear in the notes or the search-result URLs. Never make one up.',
    '- url must be a direct https link to the posting.',
    '- Use an empty string for salary or posted when unknown.',
    '- match is a whole number from 0 to 100 scoring how well the posting fits the search settings below (role, seniority, location, work style, skills, salary floor, things to avoid).',
    '- why is one short line (under 20 words) explaining the score.',
    '',
    'Search settings:',
    describeSearch(search),
    '',
    '<notes>',
    notes.slice(0, 60000),
    '</notes>',
    '',
    '<search_result_urls>',
    sources.slice(0, 120).map((s) => `${s.url}${s.title ? ` | ${s.title}` : ''}`).join('\n'),
    '</search_result_urls>',
  ].join('\n');
}

function normalizeUrl(u) {
  try {
    const url = new URL(String(u).trim());
    if (url.protocol !== 'https:') return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Find + rank postings.
 * @param {{apiKey:string, search:object, knownUrls:string[], model:string, signal?:AbortSignal, progress?:(text:string)=>void}} args
 */
async function scoutJobs({ apiKey, search, knownUrls, model, signal, progress = () => {} }) {
  const m = pickModel(model);
  const client = makeClient(apiKey);
  const usage = { input: 0, output: 0, searches: 0 };
  const known = new Set(knownUrls.map(normalizeUrl).filter(Boolean));

  // Step 1: web search.
  const tools = [{
    type: 'web_search_20260318',
    name: 'web_search',
    max_uses: 6,
    user_location: { type: 'approximate', country: 'US' },
  }];
  const messages = [{ role: 'user', content: buildScoutPrompt(search, [...known]) }];
  const texts = [];
  const sources = new Map();
  let containerId = null;
  let searchCount = 0;

  progress('Asking Claude to scout the job boards…');
  for (let turn = 0; ; turn++) {
    const stream = client.beta.messages.stream({
      model: m,
      max_tokens: 32000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      tools,
      messages,
      ...(containerId ? { container: containerId } : {}),
    }, { signal });

    stream.on('contentBlock', (block) => {
      if (block.type === 'server_tool_use' && block.name === 'web_search') {
        searchCount += 1;
        const q = block.input && typeof block.input.query === 'string' ? block.input.query : '';
        progress(`Searching${q ? `: “${q.slice(0, 90)}”` : ' the web'} (${searchCount} of up to 6)`);
      } else if (block.type === 'web_search_tool_result') {
        if (Array.isArray(block.content)) progress(`Reading ${block.content.length} results…`);
      } else if (block.type === 'text') {
        progress('Sorting through what it found…');
      }
    });

    const msg = await stream.finalMessage();
    addUsage(usage, msg.usage);
    if (msg.container && msg.container.id) containerId = msg.container.id;

    // Check stop_reason before reading content.
    if (msg.stop_reason === 'refusal') throw refusalError(msg);

    for (const block of msg.content) {
      if (block.type === 'text' && block.text) texts.push(block.text);
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) {
          if (r && r.type === 'web_search_result' && r.url) sources.set(r.url, { url: r.url, title: r.title || '' });
        }
      }
    }

    if (msg.stop_reason === 'pause_turn') {
      if (turn >= MAX_PAUSE_RESUMES) break; // use what we have
      messages.push({ role: 'assistant', content: msg.content });
      progress('Still searching…');
      continue;
    }
    break; // end_turn, or max_tokens (the partial notes are still useful)
  }

  const notes = texts.join('\n\n').trim();
  if (!notes && sources.size === 0) {
    throw new JQError('empty', "Claude didn't find any postings this time. Try broader roles or location in your hero sheet.");
  }

  // Step 2: structured extraction (no tools).
  progress('Ranking the postings against your hero sheet…');
  const parsed = await client.beta.messages.parse({
    model: m,
    max_tokens: 16000,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(JobsSchema) },
    messages: [{ role: 'user', content: buildExtractPrompt(search, notes, [...sources.values()]) }],
  }, { signal });
  addUsage(usage, parsed.usage);
  if (parsed.stop_reason === 'refusal') throw refusalError(parsed);
  if (parsed.stop_reason === 'max_tokens' || !parsed.parsed_output) {
    throw new JQError('unreadable', "Claude's ranked list came back incomplete. Try scouting again.");
  }

  const seen = new Set();
  const jobs = [];
  for (const j of parsed.parsed_output.jobs) {
    const url = normalizeUrl(j.url);
    if (!url || known.has(url) || seen.has(url)) continue; // keep only https, skip duplicates
    seen.add(url);
    jobs.push({
      title: clean(j.title, 160) || 'Untitled role',
      company: clean(j.company, 120) || 'Unknown company',
      location: clean(j.location, 120),
      url,
      salary: clean(j.salary, 120),
      summary: clean(j.summary, 600),
      posted: clean(j.posted, 60),
      match: Math.max(0, Math.min(100, Math.round(Number(j.match) || 0))),
      why: clean(j.why, 200),
    });
    if (jobs.length >= 10) break;
  }
  jobs.sort((a, b) => b.match - a.match);
  return { jobs, usage, cost: estimateCost(m, usage), model: m };
}

// ---------------------------------------------------------------- writing

function describePosting(posting) {
  const p = posting || {};
  const lines = [
    `Title: ${clean(p.title, 200) || '(not given)'}`,
    `Company: ${clean(p.company, 160) || '(not given)'}`,
  ];
  if (clean(p.location, 160)) lines.push(`Location: ${clean(p.location, 160)}`);
  if (clean(p.summary, 2000)) lines.push(`Summary: ${clean(p.summary, 2000)}`);
  const desc = String(p.description == null ? '' : p.description).trim().slice(0, 20000);
  if (desc) lines.push('', 'Job description (pasted by the candidate):', desc);
  return lines.join('\n');
}

const TRUTH_RULES = [
  'Hard rules:',
  '- Use only facts that are in the resume. Never invent or inflate experience, employers, job titles, dates, degrees, certifications, tools or metrics.',
  '- You may reorder, rephrase, trim and emphasise what is already there so the most relevant parts for this job come first.',
  '- If the job asks for something the resume does not show, leave it out rather than claim it.',
].join('\n');

async function writeStructured({ apiKey, model, signal, schema, system, user }) {
  const client = makeClient(apiKey);
  const res = await client.beta.messages.parse({
    model: pickModel(model),
    max_tokens: 16000,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: 'high', format: betaZodOutputFormat(schema) },
    system,
    messages: [{ role: 'user', content: user }],
  }, { signal });
  const usage = addUsage({ input: 0, output: 0, searches: 0 }, res.usage);
  if (res.stop_reason === 'refusal') throw refusalError(res);
  if (res.stop_reason === 'max_tokens' || !res.parsed_output) {
    throw new JQError('unreadable', "Claude's draft came back incomplete. Try again.");
  }
  return { data: res.parsed_output, usage, cost: estimateCost(model, usage), model: pickModel(model) };
}

async function tailorResume({ apiKey, resumeText, posting, model, signal, progress = () => {} }) {
  progress('Claude is tailoring your resume…');
  const out = await writeStructured({
    apiKey, model, signal, schema: ResumeSchema,
    system: `You are an expert US resume writer. You tailor a candidate's real resume to one job posting.\n\n${TRUTH_RULES}\n\nKeep bullets concise (one line each where possible), start them with strong verbs, and keep the resume to about one page of content for early-career candidates and two pages at most for experienced ones.`,
    user: `<job_posting>\n${describePosting(posting)}\n</job_posting>\n\n<resume>\n${resumeText}\n</resume>\n\nTailor this resume for the job posting. Copy the name and contact details exactly as they appear in the resume (use an empty string for anything missing).`,
  });
  progress('Done.');
  return out;
}

async function coverLetter({ apiKey, resumeText, posting, heroName, model, signal, progress = () => {} }) {
  progress('Claude is writing your cover letter…');
  const fallbackName = clean(heroName, 80);
  const out = await writeStructured({
    apiKey, model, signal, schema: CoverSchema,
    system: `You are an expert US cover letter writer.\n\n${TRUTH_RULES}\n\nWrite a warm, specific, confident letter under 350 words in 3 or 4 short paragraphs. No clichés like "I am writing to express my interest". Do not include addresses or a date line.`,
    user: `<job_posting>\n${describePosting(posting)}\n</job_posting>\n\n<resume>\n${resumeText}\n</resume>\n\nWrite a cover letter for this job. Sign with the candidate's name as it appears in the resume${fallbackName ? `; if the resume has no name, sign as "${fallbackName}"` : ''}.`,
  });
  progress('Done.');
  return out;
}

module.exports = {
  MODELS, DEFAULT_MODEL, PRICES, WEB_SEARCH_PRICE,
  JQError, friendlyError, logError, testKey, scoutJobs, tailorResume, coverLetter, estimateCost,
  _internal: { buildScoutPrompt, buildExtractPrompt, describeSearch, normalizeUrl },
};
