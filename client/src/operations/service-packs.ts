import type { IndustryId } from "@shared/industries";

export interface ServicePack {
  industry: IndustryId;
  kicker: string;
  title: string;
  summary: string;
  service: string;
  stages: string[];
  checks: string[];
  researchQuestion: string;
  boundary: string;
  references: { title: string; url: string; checkedAt: string }[];
}

export interface WorkCreateIntent {
  industry: IndustryId;
  service: string;
  checkLabels: string[];
}

/** Authored process-design recommendations, not sample client work or verified SOPs. */
export const SERVICE_PACKS: ServicePack[] = [
  {
    industry: "healthcare",
    kicker: "THE ORIGINAL FOCUS",
    title: "Healthcare, with the right boundaries.",
    summary:
      "Map administrative handoffs and research revenue-cycle practices before activating any patient-data workflow.",
    service: "Revenue-cycle process planning",
    stages: [
      "Define the administrative scope",
      "Research official requirements",
      "Map exceptions and handoffs",
      "Review the proposed process",
    ],
    checks: [
      "Public source context and requested market reviewed",
      "Patient identifiers and private records excluded",
      "Human handoff and unresolved questions documented",
    ],
    researchQuestion:
      "How do official healthcare BPO providers describe their revenue-cycle services and human quality controls for US and India clients?",
    boundary:
      "Public process planning only. No patient records, claim submission, coverage decisions or healthcare connector activation.",
    references: [
      {
        title: "Access Healthcare — Revenue-cycle services",
        url: "https://www.accesshealthcare.com/services/revenue-cycle",
        checkedAt: "3 Dec 2026",
      },
      {
        title: "Firstsource — Intelligent back office",
        url: "https://www.firstsource.com/industries/healthcare-provider/capability/intelligent-back-office",
        checkedAt: "3 Dec 2026",
      },
    ],
  },
  {
    industry: "finance",
    kicker: "FINANCE BACK OFFICE",
    title: "Make exceptions visible, not invisible.",
    summary:
      "Design invoice intake, reconciliation handoffs and exception review without moving money or importing financial records.",
    service: "Invoice exception process planning",
    stages: [
      "Define intake requirements",
      "Map validation checks",
      "Identify exception owners",
      "Review the handoff design",
    ],
    checks: [
      "Required document fields and exception rules documented",
      "Financial account and personal data excluded",
      "Reviewer handoff and reconciliation questions recorded",
    ],
    researchQuestion:
      "What do official finance and accounting outsourcing providers say about accounts payable exception management, reconciliation and human review?",
    boundary:
      "No bank details, invoices containing private data, payments, financial advice, tax filing or accounting-system writes.",
    references: [
      {
        title: "WNS — Finance back-office case study, 2022",
        url: "https://www.wns.com/perspectives/case-studies/churchs-chicken-outperforms-with-improved-offshore-fa-processes",
        checkedAt: "3 Dec 2026",
      },
      {
        title: "Genpact-hosted ISG finance services report, 2023",
        url: "https://www.genpact.com/content/dam/genpact/web/documents/genpact-a-leader-in-the-isg-provider-lens-report-for-finance-and-accounting-services.pdf.coredownload.inline.pdf",
        checkedAt: "3 Dec 2026",
      },
    ],
  },
  {
    industry: "commerce",
    kicker: "RETAIL & E-COMMERCE",
    title: "A clearer path from request to resolution.",
    summary:
      "Plan order-support and returns handoffs, with explicit policy checks and escalation paths instead of assumed outcomes.",
    service: "Returns support process planning",
    stages: [
      "Define the request categories",
      "Research public policy patterns",
      "Map exceptions and escalation",
      "Review customer handoffs",
    ],
    checks: [
      "Public policy source and applicability reviewed",
      "Customer identities and order details excluded",
      "Exception route and proposed response checks documented",
    ],
    researchQuestion:
      "How do official retail and e-commerce BPO providers describe order support, returns handling and customer-service quality processes?",
    boundary:
      "No customer/order records, merchant credentials, refunds, purchase decisions or storefront changes.",
    references: [
      {
        title: "Concentrix — Retail & e-commerce",
        url: "https://www.concentrix.com/industries/retail-ecommerce/",
        checkedAt: "3 Dec 2026",
      },
      {
        title: "Firstsource — Retail & digital marketplaces",
        url: "https://www.firstsource.com/industries/retail-and-digital-marketplaces",
        checkedAt: "3 Dec 2026",
      },
    ],
  },
  {
    industry: "customer",
    kicker: "CUSTOMER OPERATIONS",
    title: "Better handoffs. More accountable support.",
    summary:
      "Design a support queue with clear priorities, response-quality checks and human escalation, without pretending channels are connected.",
    service: "Support quality process planning",
    stages: [
      "Define request and priority rules",
      "Map knowledge and routing needs",
      "Design the quality checklist",
      "Review escalation ownership",
    ],
    checks: [
      "Response-quality and escalation criteria documented",
      "Customer conversations and personal data excluded",
      "Human review and knowledge-source gaps recorded",
    ],
    researchQuestion:
      "What do official customer-service platforms document about support queues, quality assurance, human escalation and service-level management?",
    boundary:
      "No live inbox, calls, customer conversations, external messages, workforce monitoring or automatic responses.",
    references: [
      {
        title: "Concentrix — Customer service",
        url: "https://www.concentrix.com/services-solutions/customer-service/",
        checkedAt: "3 Dec 2026",
      },
      {
        title: "NiCE — Workforce management",
        url: "https://www.nice.com/products/workforce-management",
        checkedAt: "3 Dec 2026",
      },
    ],
  },
  {
    industry: "logistics",
    kicker: "LOGISTICS & SUPPLY CHAIN",
    title: "Bring structure to operational exceptions.",
    summary:
      "Map shipment-document and exception coordination, with evidence and follow-up owners kept in view.",
    service: "Shipment exception process planning",
    stages: [
      "Define document and status inputs",
      "Map discrepancy checks",
      "Plan escalation and coordination",
      "Review closure requirements",
    ],
    checks: [
      "Document requirements and exception triggers documented",
      "Shipment identities and commercial records excluded",
      "Escalation owner label and closure criteria reviewed",
    ],
    researchQuestion:
      "How do official logistics BPO providers describe shipment documentation, freight audit, tracking exceptions and customer coordination?",
    boundary:
      "No live shipment tracking, freight invoices, customs submissions, carrier credentials or movement instructions.",
    references: [
      {
        title: "WNS — Logistics BPO process coverage, 2021",
        url: "https://www.wns.com/perspectives/articles/business-process-outsourcing-a-survival-tool-for-logistics-companies-in-uncertain-times",
        checkedAt: "3 Dec 2026",
      },
      {
        title: "Genpact-hosted HFS supply-chain profile, 2025",
        url: "https://www.genpact.com/content/dam/genpact/web/documents/Excerpt-Genpact-HZ-intelligent-supply-chain-services.pdf.coredownload.inline.pdf",
        checkedAt: "3 Dec 2026",
      },
    ],
  },
];
