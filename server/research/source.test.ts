import { describe, expect, it } from "vitest";
import {
  directPassage,
  extractSource,
  isPublicAddress,
  normalizeText,
  validatePublicUrl,
  verifyQuotation,
} from "./source";

// Test-only source excerpt from the actual CMS live integration receipt.
const quote =
  "We are requiring impacted payers (excluding QHP issuers on the FFEs) to send prior authorization decisions within 72 hours for expedited (i.e., urgent) requests and seven calendar days for standard (i.e., non-urgent) requests.";
const url =
  "https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-prior-authorization-final-rule-cms-0057-f";
const page = {
  url,
  title: "CMS",
  text: normalizeText(
    `The following rule has an applicable payer scope. ${quote} Review the final rule for detailed requirements.`
  ),
  retrievedAt: "2026-12-03T02:56:06.000Z",
  contentHash: "test-only-hash",
  sourceDate: null,
};

describe("source verification", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fc00::1",
    "::ffff:127.0.0.1",
    "2001:db8::1",
  ])("rejects private/reserved IP %s", ip =>
    expect(isPublicAddress(ip)).toBe(false)
  );
  it("allows global public address classification", () =>
    expect(isPublicAddress("8.8.8.8")).toBe(true));
  it.each([
    "http://www.cms.gov/",
    "https://localhost/",
    "https://127.0.0.1/",
    "https://0x7f000001/",
    "https://[::1]/",
    "https://public.example.invalid/",
    "https://user:pass@www.cms.gov/",
    "https://www.cms.gov:8443/",
  ])("rejects unsafe URL %s", input =>
    expect(() => validatePublicUrl(input)).toThrow()
  );
  it("returns a real source match with its scope and source metadata", () => {
    const evidence = verifyQuotation(page, quote, "source-1");
    expect(evidence?.quote).toBe(quote);
    expect(evidence?.context).toContain("applicable payer scope");
    expect(evidence?.retrievedAt).toBe(page.retrievedAt);
    expect(evidence?.sourceDate).toBeNull();
  });
  it("rejects changed numbers and unsupported paraphrases", () => {
    expect(
      verifyQuotation(page, quote.replace("72", "24"), "source-1")
    ).toBeNull();
    expect(
      verifyQuotation(
        page,
        "All health insurers universally must pay every claim within seven days.",
        "source-1"
      )
    ).toBeNull();
  });
  it("accepts whitespace normalization without changing values", () =>
    expect(
      verifyQuotation(page, quote.replaceAll(" ", "\n"), "source-1")?.quote
    ).toBe(quote));
  it("does not execute or include injected scripts", () => {
    const source = extractSource(
      `<html><head><title>CMS source test</title></head><body><article><p>${quote}</p></article><script>throw new Error('must not execute');</script></body></html>`,
      "text/html",
      url
    );
    expect(source.text).toContain(quote);
    expect(source.text).not.toContain("must not execute");
  });
  it("rejects PDF and other unsupported source types", () =>
    expect(() => extractSource("%PDF", "application/pdf", url)).toThrow());
  it("does not infer publication date from retrieval time", () =>
    expect(
      extractSource(`<title>CMS</title><p>${quote}</p>`, "text/html", url)
        .sourceDate
    ).toBeNull());
  it("direct-source extraction needs matching question terms", () => {
    expect(
      directPassage(page, "prior authorization decisions", "source-1")?.quote
    ).toBe(quote);
    expect(
      directPassage(page, "hospital cafeteria menu suppliers", "source-1")
    ).toBeNull();
  });
});
