# Interview Rules & Practice

Can I use ChatGPT in my interview at Goldman Sachs? How long do I get for each answer? What does HackerRank record?

This plugin lets your AI assistant answer such questions from the companies' own pages, with the quote, the source and the day on which we read it. When we
haven't read a company's rule, it says so and gives you a message for the recruiter. It's free, it only reads, and it needs no account.

The address of the server: `https://interviewwhisperer.app/api/mcp`

## What comes back

You ask: "Can I use ChatGPT in my interview at Goldman Sachs?" Your assistant gets this:

> Goldman Sachs: not allowed (The interview process).
> 
> In its own words: "Goldman Sachs prohibits the use of any external sources, including ChatGPT or Google search engine, during the interview process"
> 
> Reported by Fortune.
> 
> Source: Fortune, June 11, 2025, from an email to students, https://fortune.com/2025/06/11/goldman-sachs-students-ai-chatgpt-interviews-amazon-anthropic/ (read on December 26, 2026)

## Add it

**Claude** (web and desktop): Settings, Connectors, "+ Add", "Add custom connector", then paste the address.

**Claude Code**: with the practice skill,

```
/plugin marketplace add QuietIntelligenceLLC/interview-rules
/plugin install interviewwhisperer-rules@interview-rules
```

or only the lookups:

```
claude mcp add --transport http interview-rules https://interviewwhisperer.app/api/mcp
```

**ChatGPT**: open [chatgpt.com/plugins](https://chatgpt.com/plugins), press the plus button, then "Add custom MCP server", and paste the address with no authentication.

**Cursor, Grok Build and others that read mcp.json**:

```json
{
  "mcpServers": {
    "interview-rules": { "url": "https://interviewwhisperer.app/api/mcp" }
  }
}
```

## The lookups

| Name | What it does |
| --- | --- |
| `check_ai_rule` | Check a company's rule on AI in interviews |
| `get_recorded_interview_rules` | Get the rules of a recorded video interview |
| `get_ai_interviewer_rules` | Get the rules of an interview held by an AI |
| `get_platform_monitoring` | Get what a test or video platform records |
| `get_practice_questions` | Get practice interview questions for a field |

## The skill

`practice-interview` looks up the rules for your interview, then holds a practice interview in the chat: one question at a time, with the clock of that company,
and feedback made of your own words. It never adds a fact or a number that you didn't say.

## What it sends, and where

The plugin runs no code on your computer. It talks to one address, interviewwhisperer.app, and sends the name of the company, the platform or the field of work
that you ask about. Nothing else of your conversation leaves your assistant, and the server stores neither the question nor the answer.
[Privacy](https://interviewwhisperer.app/privacy#assistants)

## The code of the server

[server/mcp.ts](server/mcp.ts) is what answers at the address: the protocol in about a hundred lines of TypeScript, with no SDK and no session, for the revision of
2026-07-28 and the older ones. [server/interviewFacts.ts](server/interviewFacts.ts) has the five lookups. The facts themselves are the data of our site.

## Who made this

Quiet Intelligence LLC. We also make InterviewWhisperer, an AI interview assistant for live calls. This plugin gives no live help, and it tells you when a company
doesn't allow an assistant, ours included. The same facts as pages for people: [AI rules](https://interviewwhisperer.app/can-you-use-ai-in-an-interview?utm_source=github&utm_medium=list&utm_campaign=plugin),
[recorded interviews](https://interviewwhisperer.app/how-long-is-a-hirevue-interview?utm_source=github&utm_medium=list&utm_campaign=plugin),
[interviews by an AI](https://interviewwhisperer.app/ai-interviews?utm_source=github&utm_medium=list&utm_campaign=plugin).

Something is wrong or missing? Open an issue with the link to the company's own page, or write to support@interviewwhisperer.app.

The files here are under the [MIT license](LICENSE). The quoted sentences belong to the companies.
