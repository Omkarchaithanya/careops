export const INDUSTRY_IDS = [
  "healthcare",
  "finance",
  "commerce",
  "customer",
  "logistics",
] as const;

export type IndustryId = (typeof INDUSTRY_IDS)[number];

type IndustryDefinition = {
  id: IndustryId;
  label: string;
  shortLabel: string;
  description: string;
};

export const INDUSTRIES: readonly IndustryDefinition[] = [
  {
    id: "healthcare",
    label: "Healthcare",
    shortLabel: "Health",
    description: "Healthcare administration, payer and provider operations.",
  },
  {
    id: "finance",
    label: "Finance & accounting",
    shortLabel: "Finance",
    description: "Finance, accounting and back-office processing.",
  },
  {
    id: "commerce",
    label: "Retail & e-commerce",
    shortLabel: "Retail",
    description: "Retail, marketplace and e-commerce operations.",
  },
  {
    id: "customer",
    label: "Customer support",
    shortLabel: "Support",
    description: "Customer care, service desk and support operations.",
  },
  {
    id: "logistics",
    label: "Logistics & supply chain",
    shortLabel: "Logistics",
    description: "Logistics, fulfillment and supply chain operations.",
  },
];

export function industryLabel(industry?: IndustryId): string {
  return (
    INDUSTRIES.find(item => item.id === (industry ?? "healthcare"))?.label ??
    "Healthcare"
  );
}

export function isIndustryId(value: unknown): value is IndustryId {
  return (
    typeof value === "string" &&
    (INDUSTRY_IDS as readonly string[]).includes(value)
  );
}
