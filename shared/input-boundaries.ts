/** A few obvious patterns only. This is not comprehensive DLP or a privacy guarantee. */
export function hasObviousAccountIdentifier(value: string): boolean {
  return [
    /\b(?:bank\s+account(?:\s+(?:number|no\.?))?|account\s+(?:number|no\.?)|routing\s+(?:number|no\.?)|(?:credit|debit)\s+card(?:\s+(?:number|no\.?))?|card\s+number|aadhaar|abha(?:\s+(?:id|number))?)\s*[:=#-]?\s*\d[\d -]{5,}\d\b/i,
    /\biban\s*[:=#-]?\s*[A-Z]{2}\d{2}(?: ?[A-Z0-9]){8,30}\b/i,
    /\bpan\s*[:=#-]?\s*[A-Z]{5}\d{4}[A-Z]\b/i,
    /\b(?:customer|client|order)\s+(?:id|number)\s*[:=#-]\s*(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,}\b/i,
  ].some(pattern => pattern.test(value));
}
