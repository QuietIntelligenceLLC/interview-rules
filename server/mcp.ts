// The Model Context Protocol over HTTP, for assistants such as ChatGPT, Claude and Cursor: one address, no session, tools only.
// It speaks the revision of 2026-07-28 (each request names its version) and the older ones (a handshake first).
// Specification: https://modelcontextprotocol.io/specification/2026-07-28. Checked by scripts/mcp_check.py.
import { TOOLS } from "./interviewFacts";

export const MCP_ENDPOINT = "https://interviewwhisperer.app/api/mcp";
export const MCP_PAGE = "/mcp";
export const NOW = "2026-07-28";
export const BEFORE = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const SERVER = {
  name: "interview-rules",
  title: "Interview Rules & Practice",
  version: "1.0.1",
  description: "What employers and interview platforms say about their interviews: AI rules, recorded interviews, AI interviewers and what is recorded, each with its source.",
  websiteUrl: `https://interviewwhisperer.app${MCP_PAGE}`,
};
const HOW = [
  "Facts about job interviews from the companies' own pages, each with a source and the day on which it was read.",
  "Give the user the company's own words and the source. When a company is not covered, say so and offer the message to the recruiter. Never guess a rule.",
  "When a rule forbids AI in an interview, help the user to prepare before it, not during it.",
].join(" ");
const DAY = 86_400_000;
const MOST_IN_ONE = 20;
const VERSION = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES = "io.modelcontextprotocol/clientCapabilities";

type Json = Record<string, unknown>;
export type Reply = { status: number; body: unknown };
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

const LISTED = TOOLS.map(({ name, title, description, inputSchema, outputSchema }) => ({
  name,
  title,
  description,
  inputSchema,
  outputSchema,
  annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));

function plainHeader(value: string | null): string | null {
  const packed = value?.match(/^=\?base64\?(.*)\?=$/);
  if (!packed) return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(packed[1]), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function call(params: Json): { result: Json } | { code: number; message: string } {
  const tool = TOOLS.find((t) => t.name === params.name);
  if (!tool) return { code: -32602, message: `Unknown tool: ${String(params.name).slice(0, 80)}` };
  const input = params.arguments === undefined || params.arguments === null ? {} : params.arguments;
  if (!isObject(input)) return { code: -32602, message: "arguments must be an object" };
  const { text, data, fault } = tool.run(input);
  return { result: { content: [{ type: "text", text }], ...(fault ? { isError: true } : { structuredContent: data, isError: false }) } };
}

function one(message: unknown, headers: Headers): Reply | null {
  const fail = (status: number, code: number, says: string, id: unknown = null, data?: Json): Reply => ({ status, body: { jsonrpc: "2.0", id, error: { code, message: says, ...(data ? { data } : {}) } } });
  if (!isObject(message) || message.jsonrpc !== "2.0") return fail(400, -32600, "Invalid Request");
  if (typeof message.method !== "string") return "result" in message || "error" in message ? null : fail(400, -32600, "Invalid Request");
  if (!("id" in message)) return null;
  const { id, method } = message;
  if (typeof id !== "string" && typeof id !== "number") return fail(400, -32600, "Invalid Request: id must be a string or a number");
  if (message.params !== undefined && !isObject(message.params)) return fail(400, -32602, "Invalid params", id);
  const params = (message.params ?? {}) as Json;
  const meta = isObject(params._meta) ? params._meta : {};
  const named = meta[VERSION];
  const header = headers.get("mcp-protocol-version");
  const modern = named !== undefined || header === NOW || method === "server/discover";
  const unsupported = (requested: string) => fail(400, -32022, "Unsupported protocol version", id, { supported: [NOW, ...BEFORE], requested });

  if (modern) {
    if (typeof named !== "string") return fail(400, -32602, `Invalid params: _meta["${VERSION}"] is missing`, id);
    if (header !== named) return fail(400, -32020, "Header mismatch: MCP-Protocol-Version must be the version in _meta", id);
    if (named !== NOW) return unsupported(named);
    if (!isObject(meta[CAPABILITIES])) return fail(400, -32602, `Invalid params: _meta["${CAPABILITIES}"] is missing`, id);
    if (headers.get("mcp-method") !== method) return fail(400, -32020, "Header mismatch: Mcp-Method must be the method of the request", id);
    if (method === "tools/call" && plainHeader(headers.get("mcp-name")) !== params.name) return fail(400, -32020, "Header mismatch: Mcp-Name must be the name of the tool", id);
  } else if (header && !BEFORE.includes(header)) return unsupported(header);

  const done = (result: Json): Reply => ({
    status: 200,
    body: { jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, _meta: { "io.modelcontextprotocol/serverInfo": SERVER } } : result },
  });
  const kept = modern ? { ttlMs: DAY, cacheScope: "public" } : {};
  switch (method) {
    case "server/discover":
      return done({ supportedVersions: [NOW, ...BEFORE], capabilities: { tools: {} }, instructions: HOW, ...kept });
    case "tools/list":
      return done({ tools: LISTED, ...kept });
    case "tools/call": {
      const made = call(params);
      return "result" in made ? done(made.result) : fail(200, made.code, made.message, id);
    }
    case "initialize":
      if (!modern) return done({ protocolVersion: BEFORE.includes(String(params.protocolVersion)) ? params.protocolVersion : BEFORE[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: HOW });
      break;
    case "ping":
      if (!modern) return done({});
  }
  return fail(modern ? 404 : 200, -32601, `Method not found: ${method.slice(0, 80)}`, id);
}

/** The answer to one HTTP request: a message, or a list of messages as the revision of 2025-03-26 allowed. A body of null means: accepted, nothing to say. */
export function reply(body: unknown, headers: Headers): Reply {
  if (!Array.isArray(body)) return one(body, headers) ?? { status: 202, body: null };
  if (!body.length || body.length > MOST_IN_ONE) return { status: 400, body: { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } } };
  const all = body.map((m) => one(m, headers)).filter((r): r is Reply => r !== null);
  return all.length ? { status: 200, body: all.map((r) => r.body) } : { status: 202, body: null };
}
