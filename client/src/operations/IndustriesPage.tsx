import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ClipboardCheck,
  Layers3,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { industryLabel, type IndustryId } from "@shared/industries";
import type { ServicePack } from "./service-packs";
import "./industries.css";

export default function IndustriesPage({
  packs,
  onResearch,
  onPlan,
}: {
  packs: ServicePack[];
  onResearch: (pack: ServicePack) => void;
  onPlan: (pack: ServicePack) => void;
}) {
  const [active, setActive] = useState<IndustryId>("healthcare");
  const pack = packs.find(item => item.industry === active) ?? packs[0];
  if (!pack) return <p>No service playbooks are configured.</p>;
  return (
    <div className="industries-page">
      <header className="page-heading">
        <div>
          <span className="eyeline">
            <Layers3 size={14} /> SERVICE PLAYBOOKS
          </span>
          <h1>
            One operating model.
            <br />
            <span>More possibilities.</span>
          </h1>
          <p>
            Keep the workflow shared. Adapt the service, the quality checks and
            the questions that matter.
          </p>
        </div>
        <span className="industry-planning-badge">
          <ShieldCheck size={18} /> Research + planning
          <br />
          <small>Not production record processing</small>
        </span>
      </header>

      <div
        className="industry-selector"
        role="group"
        aria-label="Choose a service industry"
      >
        {packs.map(item => (
          <button
            type="button"
            key={item.industry}
            aria-pressed={active === item.industry}
            onClick={() => setActive(item.industry)}
          >
            {industryLabel(item.industry)}
            {active === item.industry && <Check size={14} />}
          </button>
        ))}
      </div>

      <section
        className="industry-story"
        aria-labelledby="industry-story-title"
        key={pack.industry}
      >
        <div className="industry-intro">
          <span className="eyeline">{pack.kicker}</span>
          <h2 id="industry-story-title">{pack.title}</h2>
          <p>{pack.summary}</p>
          <div className="industry-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => onPlan(pack)}
            >
              <BriefcaseBusiness size={16} /> Plan this service{" "}
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onResearch(pack)}
            >
              <Search size={16} /> Use research prompt
            </button>
          </div>
          <small>
            These actions open a form or fill your draft. Nothing is created,
            searched or sent automatically.
          </small>
        </div>
        <aside className="industry-boundary">
          <LockKeyhole size={24} />
          <h3>Know the boundary.</h3>
          <p>{pack.boundary}</p>
          <span>
            US + India are planning scopes—not automatic legal or operational
            approval.
          </span>
        </aside>
        <div className="industry-process">
          <div className="section-heading">
            <h3>A process to design around</h3>
            <span>Authored planning recommendation</span>
          </div>
          <ol>
            {pack.stages.map((stage, index) => (
              <li key={stage}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{stage}</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className="industry-quality">
          <h3>
            <ClipboardCheck size={18} /> Suggested quality gates
          </h3>
          <ul>
            {pack.checks.map(check => (
              <li key={check}>
                <Check size={15} />
                <span>{check}</span>
              </li>
            ))}
          </ul>
          <p>
            Adapt these checks to your actual process. They are not a verified
            SOP, contractual SLA or compliance checklist.
          </p>
        </div>
        <div className="industry-references">
          <div className="section-heading">
            <h3>Why this service line?</h3>
            <span>First-party research references</span>
          </div>
          <p>
            Provider pages informed the opportunity—not every recommended step
            above. These references are not live-verified answer cards.
          </p>
          {pack.references.map(reference => (
            <a
              key={reference.url}
              href={reference.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>
                <strong>{reference.title}</strong>
                <small>
                  Manually checked {reference.checkedAt}
                  {reference.url.toLowerCase().includes(".pdf")
                    ? " · PDF reference; not supported by the live extractor"
                    : ""}
                </small>
              </span>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      </section>

      <section className="industry-readiness" aria-labelledby="readiness-title">
        <header>
          <span className="eyeline">BUILD IN THE RIGHT ORDER</span>
          <h2 id="readiness-title">
            From a planning desk to a delivery platform.
          </h2>
          <p>
            Useful now, without pretending the unfinished parts already exist.
          </p>
        </header>
        <div className="readiness-columns">
          <div>
            <span className="readiness-state available">AVAILABLE HERE</span>
            <h3>Research & process design</h3>
            <p>
              Live public-source quotations, user-created local tasks, quality
              self-checks, evidence links and explicit exports. No preloaded
              work records.
            </p>
          </div>
          <div>
            <span className="readiness-state">NEXT FOUNDATION</span>
            <h3>Private team operations</h3>
            <p>
              Configure sign-in, verified roles, tenant isolation, durable
              storage, reviewer separation and server audit before onboarding
              client data.
            </p>
          </div>
          <div>
            <span className="readiness-state">REQUIRES APPROVAL</span>
            <h3>Authorized delivery</h3>
            <p>
              Review contracts, data handling and security, then connect real
              systems with scoped credentials, test evidence, human oversight
              and rollback.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
