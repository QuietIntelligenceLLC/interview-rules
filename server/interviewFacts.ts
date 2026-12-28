// The facts of this site as five read-only lookups, for AI assistants (app/lib/mcp.ts gives them out). Every fact comes from the
// same files as the pages, with its source and the day on which it was read. No lookup sells or recommends our app.
import { AI_PAGES, AI_READ, INTERVIEWERS, MOCK_PATH } from "./aiInterviews";
import { ANSWERS, ASK, RULES, RULES_PATH, RULES_READ } from "./aiRules";
import { DETECTION_CHECKED_TEXT, PLATFORMS } from "./detection";
import { EMPLOYERS, EMPLOYERS_READ, MORE_CLOCKS } from "./employers";
import { FIELDS } from "./practiceFields";
import { CLOCK, SAYS, STATEMENT, VIDEO_CHECKED_TEXT, VIDEO_PATH } from "./videoPractice";

export type Fact = Record<string, unknown>;
export type Looked = { text: string; data: Fact; fault?: boolean };
type Schema = Record<string, unknown>;
export type Tool = { name: string; title: string; description: string; inputSchema: Schema; outputSchema: Schema; run: (input: Record<string, unknown>) => Looked };

const SITE = "https://interviewwhisperer.app";
const NOT_REAL = "We wrote these questions for practice. They are not the company's real questions.";
const MAX = 80;

const text = (description: string): Schema => ({ type: "string", description });
const list = (items: Schema, description?: string): Schema => ({ type: "array", items, ...(description ? { description } : {}) });
const shape = (properties: Record<string, Schema>, required = Object.keys(properties)): Schema => ({ type: "object", properties, required, additionalProperties: false });
const SOURCE = shape({ name: text("Name of the source"), url: text("Address of the source") });

export const page = (path: string, tool: string) => `${SITE}${path}?utm_source=mcp&utm_medium=ai_assistant&utm_campaign=${tool}`;

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|inc|llc|ltd|plc|corp|corporation|company|group|co|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const tight = (s: string) => plain(s).replace(/ /g, "");

const OTHER_NAMES: Record<string, string> = {
  jpmorgan: "JPMorganChase",
  jpm: "JPMorganChase",
  jpmorganchase: "JPMorganChase",
  chase: "JPMorganChase",
  bofa: "Bank of America",
  boa: "Bank of America",
  goldman: "Goldman Sachs",
  gs: "Goldman Sachs",
  ernstyoung: "EY",
  pricewaterhousecoopers: "PwC",
  delta: "Delta Air Lines",
  deltaairlines: "Delta Air Lines",
  britishpetroleum: "bp",
  facebook: "Meta",
  bostonconsulting: "BCG",
  teams: "Microsoft Teams",
  msteams: "Microsoft Teams",
  meet: "Google Meet",
  googlemeet: "Google Meet",
  zara: "micro1 (Zara)",
  apriora: "Alex (was Apriora)",
  braintrust: "Braintrust AIR",
  paradox: "Olivia (Paradox)",
  paradoxolivia: "Olivia (Paradox)",
  oliviaparadox: "Olivia (Paradox)",
  mchire: "Olivia (Paradox)",
  avacado: "Olivia (Paradox)",
};

/** The rows whose name fits what was asked: the same name first, then names that start with it, and only then names that hold it as a whole word. */
export function matching<T>(rows: T[], name: (row: T) => string, asked: string): T[] {
  const want = tight(asked);
  if (!want) return [];
  const known = OTHER_NAMES[want];
  const same = rows.filter((r) => tight(name(r)) === want || (known && tight(name(r)) === tight(known)));
  const words = ` ${plain(asked)} `;
  const longer = rows.filter((r) => !same.includes(r) && ` ${plain(name(r))} `.startsWith(words));
  if (same.length) return [...same, ...longer].slice(0, 4);
  return rows
    .filter((r) => {
      const own = ` ${plain(name(r))} `;
      return own.trim().length > 1 && (own.startsWith(words) || own.includes(words) || (own.trim().length > 2 && words.includes(own)));
    })
    .slice(0, 4);
}

const asked = (input: Record<string, unknown>, key: string) => (typeof input[key] === "string" ? (input[key] as string).slice(0, MAX).trim() : "");
const lines = (...rows: Array<string | false | undefined>) => rows.filter(Boolean).join("\n");

const RULE = shape({
  name: text("The employer or the platform"),
  answer: { type: "string", enum: ["allowed in technical interviews", "allowed in some interviews only", "not allowed unless they tell you", "not allowed", "no public rule found", "no clear rule found"], description: "The rule in short" },
  applies_to: text("What the rule is about"),
  quote: text("The employer's own words. Empty when no rule was found"),
  note: text("What to know beside the quote. Can be empty"),
  source: SOURCE,
  read_on: text("The day on which we read the source"),
});
const helps = (help: string) => (/^Not allowed|strictly prohibited/.test(help) ? "not allowed" : /names no rule|no page names a rule|no rule that we could find/i.test(help) ? "no public rule found" : "no clear rule found");
const SHORT = { yes: "allowed in technical interviews", ask: "not allowed unless they tell you", no: "not allowed", none: "no public rule found" } as const;

function aiRule(input: Record<string, unknown>): Looked {
  const tool = "ai_rule";
  const company = asked(input, "company");
  if (!company) return { text: "Name the company or the interview platform.", data: {}, fault: true };
  const rules = [
    ...matching(RULES, (r) => r.who, company).map((r) => ({
      name: r.who,
      answer: r.label ? "allowed in some interviews only" : SHORT[r.answer],
      applies_to: r.where,
      quote: r.quote,
      note: [r.label && `${r.label}.`, r.note, r.reported && `Reported by ${r.reported}.`].filter(Boolean).join(" "),
      source: { name: r.source, url: r.url },
      read_on: RULES_READ,
    })),
    ...matching(INTERVIEWERS, (i) => i.name, company).map((i) => ({
      name: i.name,
      answer: helps(i.help),
      applies_to: "Its interview for candidates",
      quote: "",
      note: i.help,
      source: i.sources[0],
      read_on: AI_READ,
    })),
  ];
  const data = {
    asked_about: company,
    covered: rules.length > 0,
    rules,
    names_that_we_cover: rules.length ? [] : [...RULES.map((r) => r.who), ...INTERVIEWERS.map((i) => i.name)],
    message_to_the_recruiter: ASK,
    all_rules: page(RULES_PATH, tool),
  };
  return {
    data,
    text: rules.length
      ? lines(
          ...rules.map((r) => lines(`${r.name}: ${r.answer} (${r.applies_to}).`, r.quote && `In its own words: "${r.quote}"`, r.note && !r.quote ? `What its pages say: ${r.note}` : r.note, `Source: ${r.source.name}, ${r.source.url} (read on ${r.read_on})`, "")),
          `All rules that we read: ${data.all_rules}`,
        )
      : lines(
          `We have not read a rule of "${company}". ${ANSWERS.none.intro}`,
          "A message that the candidate can send to the recruiter:",
          ASK,
          `Companies and platforms that we cover: ${data.names_that_we_cover.join(", ")}.`,
          `The list: ${data.all_rules}`,
        ),
  };
}

const CLOCK_SHAPE = shape({ time_to_think: text("Time to think before an answer"), time_to_answer: text("Time for one answer"), questions: text("How many questions, or how long in all"), second_tries: text("Second tries") });

function recorded(input: Record<string, unknown>): Looked {
  const tool = "recorded_interview";
  const company = asked(input, "company");
  const found = company ? matching(EMPLOYERS, (e) => e.name, company).slice(0, 1) : [];
  const small = company && !found.length ? matching(MORE_CLOCKS, (m) => m.name, company).slice(0, 1) : [];
  const usual = { time_to_think: `${CLOCK[0].advised} advised (${CLOCK[0].range})`, time_to_answer: `${CLOCK[1].advised} advised (${CLOCK[1].range})`, questions: "set by the employer", second_tries: `${CLOCK[2].advised} advised (${CLOCK[2].range})` };
  const e = found[0];
  const m = small[0];
  const data = {
    asked_about: company,
    covered: Boolean(e || m),
    name: e?.name ?? m?.name ?? "HireVue, any employer",
    clock: e
      ? { time_to_think: e.table.think, time_to_answer: e.table.answer, questions: e.table.size, second_tries: e.table.again }
      : m
        ? { time_to_think: m.think, time_to_answer: m.answer, questions: m.size, second_tries: m.again }
        : usual,
    what_the_employer_says: e ? e.rules.map(([what, says]) => ({ what, says })) : [],
    rule_on_ai: e ? e.ai.text[0].replace(/,? ours included/g, "") : m ? m.ai : "Each employer has its own rule.",
    what_hirevue_scores: `HireVue's own statement: its assessment "${SAYS.words}". "${SAYS.ignores}"`,
    practice_questions: e ? e.how.own.questions.map((q) => q.q) : [],
    about_the_questions: e ? NOT_REAL : "",
    names_that_we_cover: e || m ? [] : [...EMPLOYERS.map((x) => x.name), ...MORE_CLOCKS.map((x) => x.name)],
    sources: e ? e.sources : m ? [{ name: m.name, url: m.url }] : [STATEMENT],
    read_on: e || m ? EMPLOYERS_READ : VIDEO_CHECKED_TEXT,
    free_practice: page(e ? `/hirevue/${e.slug}` : VIDEO_PATH, tool),
  };
  return {
    data,
    text: lines(
      data.covered ? `The recorded video interview at ${data.name}:` : company ? `We have not read the pages of "${company}". What HireVue advises to employers, and the range that each employer can set:` : "What HireVue advises to employers, and the range that each employer can set:",
      `- Time to think: ${data.clock.time_to_think}`,
      `- Time to answer: ${data.clock.time_to_answer}`,
      `- Questions: ${data.clock.questions}`,
      `- Second tries: ${data.clock.second_tries}`,
      ...data.what_the_employer_says.map((r) => `- ${r.what}: ${r.says}`),
      `AI: ${data.rule_on_ai}`,
      data.what_hirevue_scores,
      data.practice_questions.length > 0 && `Practice questions. ${NOT_REAL}\n${data.practice_questions.map((q) => `- ${q}`).join("\n")}`,
      `Sources: ${data.sources.map((s) => `${s.name}, ${s.url}`).join("; ")} (read on ${data.read_on})`,
      `Practice it free with your own camera and this clock, nothing is uploaded: ${data.free_practice}`,
      data.names_that_we_cover.length > 0 && `Employers that we cover: ${data.names_that_we_cover.join(", ")}.`,
    ),
  };
}

function aiInterviewer(input: Record<string, unknown>): Looked {
  const tool = "ai_interviewer";
  const platform = asked(input, "platform");
  const found = platform ? matching(INTERVIEWERS, (i) => i.name, platform) : [];
  const shown = found.length ? found : INTERVIEWERS;
  const facts = found.flatMap((i) => AI_PAGES.filter((p) => tight(p.name) === tight(i.name) || i.page?.endsWith(`/${p.slug}`)).flatMap((p) => p.facts.map((f) => ({ what: f.h, says: f.p.join(" ") }))));
  const data = {
    asked_about: platform,
    covered: found.length > 0,
    interviews: shown.map((i) => ({ name: i.name, how_it_runs: i.talk, length: i.long, second_tries: i.again, help_from_an_ai: i.help, sources: i.sources, free_practice: page(i.page ?? MOCK_PATH, tool) })),
    more_facts: facts,
    read_on: AI_READ,
  };
  return {
    data,
    text: lines(
      platform && !found.length && `We have not read the pages of "${platform}". These are the ones that we cover:`,
      ...data.interviews.map((i) =>
        lines(`${i.name}`, `- How it runs: ${i.how_it_runs}`, `- Length: ${i.length}`, `- Second tries: ${i.second_tries}`, `- Help from an AI: ${i.help_from_an_ai}`, `- Sources: ${i.sources.map((s) => s.url).join(", ")}`, `- Free practice by voice: ${i.free_practice}`, ""),
      ),
      ...facts.map((f) => `${f.what}: ${f.says}`),
      `Read on ${AI_READ}.`,
    ),
  };
}

function monitoring(input: Record<string, unknown>): Looked {
  const tool = "monitoring";
  const platform = asked(input, "platform");
  const found = matching(PLATFORMS, (p) => p.name, platform);
  if (!found.length) {
    const names = PLATFORMS.map((p) => p.name);
    return {
      data: { asked_about: platform, covered: false, platforms: [], names_that_we_cover: names, read_on: DETECTION_CHECKED_TEXT },
      text: `${platform ? `We have not read the documents of "${platform}". ` : ""}Platforms that we cover: ${names.join(", ")}.`,
    };
  }
  const data = {
    asked_about: platform,
    covered: true,
    platforms: found.map((p) => ({
      name: p.name,
      in_short: p.oneLine,
      what_it_records_or_flags: p.signals.map((s) => ({ what: s.what, detail: s.detail, where: s.where })),
      not_in_its_documents: p.notFound,
      sources: p.sources,
      more: page(`/detection/${p.slug}`, tool),
    })),
    names_that_we_cover: [] as string[],
    read_on: DETECTION_CHECKED_TEXT,
  };
  return {
    data,
    text: lines(
      ...data.platforms.map((p) =>
        lines(
          `${p.name}. Does it notice other tools? ${p.in_short}`,
          ...p.what_it_records_or_flags.map((s) => `- ${s.what}: ${s.detail} (${s.where})`),
          `Not in its documents: ${p.not_in_its_documents}`,
          `Sources: ${p.sources.map((s) => s.url).join(", ")}`,
          `More: ${p.more}`,
        ),
      ),
      `Read on ${data.read_on}.`,
    ),
  };
}

const FIELD_IDS = FIELDS.map((f) => f.id);

function questions(input: Record<string, unknown>): Looked {
  const field = FIELDS.find((f) => f.id === input.field);
  if (!field) return { text: `Use one of these fields: ${FIELD_IDS.join(", ")}.`, data: {}, fault: true };
  const data = {
    field: field.name,
    questions: field.questions.map((q) => ({ kind: { you: "about you", story: "a story from your work", job: "the job itself", pitch: "about you" }[q.kind], question: q.q })),
    words_that_good_answers_have: field.words,
    about_the_questions: "We wrote these questions for practice.",
    free_practice: page("/tools/interview-practice", "practice_questions"),
  };
  return {
    data,
    text: lines(`Practice questions: ${field.name}`, ...data.questions.map((q) => `- (${q.kind}) ${q.question}`), `Words that good answers often have: ${field.words.join(", ")}.`, `Say the answers out loud, free, with your time and pace: ${data.free_practice}`),
  };
}

const COMPANY = (description: string) => ({ type: "string", minLength: 1, maxLength: MAX, description });

export const TOOLS: Tool[] = [
  {
    name: "check_ai_rule",
    title: "Check a company's rule on AI in interviews",
    description: `Look up what one employer or interview platform says in public about candidates who use AI tools, such as ChatGPT or an AI assistant, during its interviews. Covers ${RULES.length} employers and ${INTERVIEWERS.length} AI or video interview platforms. Returns the rule in short, the company's own words, the source and the day on which it was read. For a company that is not covered it says so and returns a short message that the candidate can send to the recruiter. It does not cover school exams or rules for employees at work.`,
    inputSchema: shape({ company: COMPANY('Name of the employer or platform, for example "Goldman Sachs", "Google" or "Mercor"') }),
    outputSchema: shape(
      {
        asked_about: text("The name that was asked"),
        covered: { type: "boolean", description: "True when we read a page of this company" },
        rules: list(RULE),
        names_that_we_cover: list({ type: "string" }, "Filled only when the company is not covered"),
        message_to_the_recruiter: text("A message that asks for the rule"),
        all_rules: text("The page with all rules and sources"),
      },
      [],
    ),
    run: aiRule,
  },
  {
    name: "get_recorded_interview_rules",
    title: "Get the rules of a recorded video interview",
    description: `Look up how the recorded (one-way) video interview of one employer works: time to think, time to answer, number of questions, second tries, and what the employer says about AI. Covers ${EMPLOYERS.length + MORE_CLOCKS.length} employers that use HireVue, from their own pages, with sources. Without a company, or for one that is not covered, it returns the settings that HireVue advises to employers. The practice questions are written for practice and are not the employer's real questions.`,
    inputSchema: shape({ company: COMPANY('Name of the employer, for example "JPMorgan" or "Delta". Leave it out for the usual settings') }, []),
    outputSchema: shape({
      asked_about: text("The name that was asked. Can be empty"),
      covered: { type: "boolean", description: "True when we read the pages of this employer" },
      name: text("The employer that the facts are about"),
      clock: CLOCK_SHAPE,
      what_the_employer_says: list(shape({ what: text("The topic"), says: text("What the employer says") })),
      rule_on_ai: text("The rule on AI tools in this interview"),
      what_hirevue_scores: text("What HireVue says that its assessment looks at"),
      practice_questions: list({ type: "string" }),
      about_the_questions: text("Where the practice questions come from"),
      names_that_we_cover: list({ type: "string" }, "Filled only when the employer is not covered"),
      sources: list(SOURCE),
      read_on: text("The day on which we read the sources"),
      free_practice: text("A free page to practice with the own camera. Nothing is uploaded"),
    }),
    run: recorded,
  },
  {
    name: "get_ai_interviewer_rules",
    title: "Get the rules of an interview held by an AI",
    description: `Look up how an interview works in which an AI asks the questions: how it runs, how long it takes, second tries, and what the platform says about outside help. Covers ${INTERVIEWERS.map((i) => i.name).join(", ")}, from their own help pages, with sources. Without a platform it returns all of them in short.`,
    inputSchema: shape({ platform: COMPANY('Name of the platform, for example "Mercor", "micro1" or "Ribbon". Leave it out for all of them') }, []),
    outputSchema: shape({
      asked_about: text("The name that was asked. Can be empty"),
      covered: { type: "boolean", description: "True when we read the pages of this platform" },
      interviews: list(
        shape({ name: text("The platform"), how_it_runs: text("Voice, video or text"), length: text("How long it takes"), second_tries: text("Second tries"), help_from_an_ai: text("Its rule on outside help"), sources: list(SOURCE), free_practice: text("A free practice interview by voice") }),
      ),
      more_facts: list(shape({ what: text("The topic"), says: text("What we read") })),
      read_on: text("The day on which we read the sources"),
    }),
    run: aiInterviewer,
  },
  {
    name: "get_platform_monitoring",
    title: "Get what a test or video platform records",
    description: `Look up what a coding test or video platform says that it records, flags or shows to the employer: ${PLATFORMS.map((p) => p.name).join(", ")}. From the platform's own documents, with sources. It answers questions such as "does HackerRank see a second monitor" or "does Zoom tell the host about other apps". It gives no way around a check.`,
    inputSchema: shape({ platform: COMPANY('Name of the platform, for example "HackerRank" or "Zoom"') }),
    outputSchema: shape({
      asked_about: text("The name that was asked"),
      covered: { type: "boolean", description: "True when we read the documents of this platform" },
      platforms: list(
        shape({
          name: text("The platform"),
          in_short: text("Does it notice other tools, in short"),
          what_it_records_or_flags: list(shape({ what: text("The signal"), detail: text("What happens"), where: text("In which mode or setting") })),
          not_in_its_documents: text("What we did not find in its documents"),
          sources: list(SOURCE),
          more: text("The page with all facts"),
        }),
      ),
      names_that_we_cover: list({ type: "string" }, "Filled only when the platform is not covered"),
      read_on: text("The day on which we read the sources"),
    }),
    run: monitoring,
  },
  {
    name: "get_practice_questions",
    title: "Get practice interview questions for a field",
    description: `Get ${FIELDS[0].questions.length} practice interview questions for one field of work, sorted into questions about the person, stories from work and the job itself, with the words that good answers often have. For a practice interview in the chat, ask one question at a time and wait for the answer.`,
    inputSchema: shape({ field: { type: "string", enum: FIELD_IDS, description: `The field of work: ${FIELDS.map((f) => `${f.id} (${f.name})`).join(", ")}` } }),
    outputSchema: shape(
      {
        field: text("The field of work"),
        questions: list(shape({ kind: text("What the question is about"), question: text("The question") })),
        words_that_good_answers_have: list({ type: "string" }),
        about_the_questions: text("Where the questions come from"),
        free_practice: text("A free page to say the answers out loud"),
      },
      [],
    ),
    run: questions,
  },
];
