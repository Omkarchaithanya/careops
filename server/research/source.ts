import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import type { VerifiedEvidence } from "@shared/research";

const MAX_BYTES = 1_000_000;
const FETCH_DEADLINE_MS = 15_000;
const MAX_REDIRECTS = 3;
export const normalizeText = (text: string) =>
  text.replace(/\s+/gu, " ").trim();

export function isPublicAddress(address: string): boolean {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

export function validatePublicUrl(raw: string): URL {
  if (raw.length > 2048) throw new Error("Source URL is too long");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid source URL");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  )
    throw new Error(
      "Only public HTTPS pages without credentials are supported"
    );
  if (
    !host.includes(".") ||
    /(^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(host) ||
    host.endsWith(".example.com") ||
    ["example.com", "example.org", "example.net"].includes(host)
  )
    throw new Error("Nonpublic and placeholder source domains are not allowed");
  if (isIP(host) && !isPublicAddress(host))
    throw new Error("Private or reserved source addresses are not allowed");
  url.hash = "";
  return url;
}

export interface SourcePage {
  url: string;
  title: string;
  text: string;
  retrievedAt: string;
  contentHash: string;
  sourceDate: string | null;
}

export function extractSource(
  body: string,
  contentType: string,
  url: string
): Pick<SourcePage, "text" | "title" | "sourceDate"> {
  if (contentType.includes("text/plain"))
    return {
      text: normalizeText(body),
      title: new URL(url).hostname,
      sourceDate: null,
    };
  if (
    !contentType.includes("text/html") &&
    !contentType.includes("application/xhtml+xml")
  )
    throw new Error(
      "This source format is not supported; public HTML or plain text is required"
    );
  if ((body.match(/</g)?.length ?? 0) > 15_000)
    throw new Error("Source page is too complex to safely extract");
  // Scripts and external resources are disabled. Only text is returned, never HTML.
  const dom = new JSDOM(body, { url });
  try {
    const doc = dom.window.document;
    const date =
      doc
        .querySelector(
          'meta[property="article:published_time"],meta[name="date"],meta[name="DC.date.issued"]'
        )
        ?.getAttribute("content") ?? null;
    const sourceDate =
      date && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(date)
        ? date.slice(0, 100)
        : null;
    const title =
      normalizeText(doc.title).slice(0, 300) || new URL(url).hostname;
    doc
      .querySelectorAll(
        "script,style,noscript,iframe,input,button,select,textarea,svg,nav"
      )
      .forEach(node => node.remove());
    doc
      .querySelectorAll("form")
      .forEach(node => node.replaceWith(...Array.from(node.childNodes)));
    // HTML block boundaries are whitespace, not concatenated source words.
    doc
      .querySelectorAll(
        "p,div,h1,h2,h3,h4,h5,h6,li,br,td,th,blockquote,section,article"
      )
      .forEach(node => {
        node.insertAdjacentText("beforebegin", " ");
        node.insertAdjacentText("afterend", " ");
      });
    let article: ReturnType<Readability["parse"]> = null;
    try {
      article = new Readability(doc.cloneNode(true) as Document, {
        maxElemsToParse: 15_000,
      }).parse();
    } catch {
      /* Fallback remains source-derived text. */
    }
    const text = normalizeText(
      article?.textContent || doc.body?.textContent || ""
    );
    if (
      text.length < 80 ||
      /^(access denied|just a moment|verify you are human)/i.test(text)
    )
      throw new Error("Readable source text is unavailable");
    return { text, title, sourceDate };
  } finally {
    dom.window.close();
  }
}

async function fetchOne(
  url: URL,
  deadline: number
): Promise<{
  status: number;
  location?: string;
  body: string;
  contentType: string;
}> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error("Source retrieval timed out");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([
    lookup(host, { all: true, verbatim: true }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("Source DNS lookup timed out")),
        remaining
      );
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
  if (
    !addresses.length ||
    addresses.some(item => !isPublicAddress(item.address))
  )
    throw new Error("Source DNS resolves to a private or reserved address");
  const address = addresses.find(item => item.family === 4) ?? addresses[0];
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      Math.max(1, deadline - Date.now())
    );
    const req = request(
      url,
      {
        agent: false,
        signal: controller.signal,
        family: address.family,
        // Pin the vetted address to prevent DNS-rebinding between validation and connection.
        lookup: ((
          _host: string,
          options: { all?: boolean },
          callback: Function
        ) =>
          options?.all
            ? callback(null, [address])
            : callback(null, address.address, address.family)) as any,
        headers: {
          "User-Agent": "CareOpsPublicResearch/1.0",
          Accept: "text/html,text/plain;q=0.9",
          "Accept-Encoding": "identity",
        },
      },
      res => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.destroy();
          clearTimeout(timeout);
          resolve({
            status,
            location: res.headers.location,
            body: "",
            contentType: "",
          });
          return;
        }
        if (status !== 200) {
          res.destroy();
          clearTimeout(timeout);
          reject(new Error("Source website did not permit retrieval"));
          return;
        }
        const contentType = String(
          res.headers["content-type"] ?? ""
        ).toLowerCase();
        if (!/text\/(html|plain)|application\/xhtml\+xml/.test(contentType)) {
          res.destroy();
          clearTimeout(timeout);
          reject(
            new Error(
              "Unsupported source format; PDF/protected sources cannot be verified"
            )
          );
          return;
        }
        if (
          res.headers["content-encoding"] &&
          res.headers["content-encoding"] !== "identity"
        ) {
          res.destroy();
          clearTimeout(timeout);
          reject(new Error("Compressed source response is unsupported"));
          return;
        }
        if (Number(res.headers["content-length"] ?? 0) > MAX_BYTES) {
          res.destroy();
          clearTimeout(timeout);
          reject(new Error("Source page exceeds the safe size limit"));
          return;
        }
        const chunks: Buffer[] = [];
        let length = 0;
        res.on("data", (chunk: Buffer) => {
          length += chunk.length;
          if (length > MAX_BYTES) {
            res.destroy(new Error("Source page exceeds the safe size limit"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          clearTimeout(timeout);
          resolve({
            status,
            body: Buffer.concat(chunks).toString("utf8"),
            contentType,
          });
        });
        res.on("error", () => {
          clearTimeout(timeout);
          reject(new Error("Source response could not be read"));
        });
      }
    );
    req.on("error", () => {
      clearTimeout(timeout);
      reject(
        new Error(
          controller.signal.aborted
            ? "Source retrieval timed out"
            : "Source connection failed"
        )
      );
    });
    req.end();
  });
}

export async function retrieveSource(raw: string): Promise<SourcePage> {
  let url = validatePublicUrl(raw);
  const deadline = Date.now() + FETCH_DEADLINE_MS;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    const result = await fetchOne(url, deadline);
    if (result.status >= 300 && result.status < 400) {
      if (!result.location || redirects === MAX_REDIRECTS)
        throw new Error("Source redirect limit exceeded");
      url = validatePublicUrl(new URL(result.location, url).href);
      continue;
    }
    const extracted = extractSource(result.body, result.contentType, url.href);
    return {
      ...extracted,
      url: url.href,
      retrievedAt: new Date().toISOString(),
      contentHash: createHash("sha256").update(extracted.text).digest("hex"),
    };
  }
  throw new Error("Source could not be verified");
}

export function verifyQuotation(
  page: SourcePage,
  proposedQuote: string,
  id: string
): VerifiedEvidence | null {
  const quote = normalizeText(proposedQuote);
  if (quote.length < 40 || quote.length > 1800 || quote.split(" ").length < 6)
    return null;
  const index = page.text.indexOf(quote);
  if (index < 0) return null;
  const start = Math.max(0, index - 400);
  const end = Math.min(page.text.length, index + quote.length + 400);
  return {
    id,
    url: page.url,
    title: page.title,
    domain: new URL(page.url).hostname,
    quote: page.text.slice(index, index + quote.length),
    context: `${start ? "…" : ""}${page.text.slice(start, end)}${end < page.text.length ? "…" : ""}`,
    retrievedAt: page.retrievedAt,
    contentHash: page.contentHash,
    sourceDate: page.sourceDate,
    verification: "exact-source-match",
  };
}

export function directPassage(
  page: SourcePage,
  question: string,
  id: string
): VerifiedEvidence | null {
  const tokens = [
    ...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []),
  ].filter(
    token =>
      ![
        "what",
        "which",
        "about",
        "does",
        "have",
        "their",
        "please",
        "explain",
        "research",
        "find",
        "with",
        "from",
        "that",
        "this",
      ].includes(token)
  );
  if (!tokens.length) return null;
  const sentences = [
    ...new Intl.Segmenter("en", { granularity: "sentence" }).segment(page.text),
  ].map(item => item.segment);
  const ranked = sentences
    .map(text => ({
      text: text.trim(),
      score: tokens.filter(token => text.toLowerCase().includes(token)).length,
    }))
    .filter(
      item =>
        item.text.length >= 40 &&
        item.text.length <= 1800 &&
        item.score >= Math.min(2, tokens.length)
    )
    .sort((a, b) => b.score - a.score);
  const evidence = ranked[0] ? verifyQuotation(page, ranked[0].text, id) : null;
  return evidence
    ? { ...evidence, verification: "direct-source-extract" }
    : null;
}
