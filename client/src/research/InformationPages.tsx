import {
  ArrowDownToLine,
  ArrowRight,
  BookOpenText,
  Check,
  FileCode2,
  FileSearch,
  FileText,
  Globe2,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link } from "wouter";

export function PolicyPage() {
  return (
    <div className="information-page">
      <header className="page-heading">
        <span className="eyeline">THE STANDARD BEHIND THE ANSWER</span>
        <h1>
          Clear sources.
          <br />
          <span>Clearer boundaries.</span>
        </h1>
        <p>
          Good research tells you where an answer came from—and where certainty
          ends. Here’s exactly how this workspace works.
        </p>
      </header>
      <div className="policy-process">
        <div>
          <span>01</span>
          <Globe2 size={23} />
          <h2>Discover</h2>
          <p>
            Ask a public business question. One live web-search call finds
            candidate sources; direct-source mode inspects your URLs without an
            AI call.
          </p>
        </div>
        <div>
          <span>02</span>
          <FileSearch size={23} />
          <h2>Verify</h2>
          <p>
            The server retrieves each page independently. Only exact quotations
            matched against that fresh source text are accepted.
          </p>
        </div>
        <div>
          <span>03</span>
          <BookOpenText size={23} />
          <h2>Inspect</h2>
          <p>
            Open the original, read the context, review the retrieval time and
            inspect the content hash. Decide applicability yourself.
          </p>
        </div>
      </div>
      <div className="policy-details">
        <section>
          <h2>
            <ShieldCheck size={21} /> What you can rely on
          </h2>
          <p>
            Quotations, fetched titles, exact final URLs, retrieval timestamps
            and extracted-text hashes are tied to the retrieved page. Source
            dates are unknown unless established by the extractor. Inaccessible
            sources and unmatched quotes never become fallback facts.
          </p>
          <p>
            US, India and BOTH are requested research scopes, not independently
            verified jurisdictions. BOTH does not guarantee evidence from both
            markets. Source matching is not a guarantee of truth, completeness,
            currentness or legal applicability.
          </p>
          <p>
            Requested industry is research context, not a verified
            classification of every source. Service playbooks are authored
            planning recommendations informed by manually checked references—not
            live answer cards or verified SOPs.
          </p>
        </section>
        <section>
          <h2>
            <LockKeyhole size={21} /> What stays outside
          </h2>
          <p>
            Do not enter patient names, medical-record identifiers, personal
            details, clinical records, bank/account details, customer
            conversations, credentials or private URLs. Common identifier checks
            are not comprehensive sensitive-data prevention.
          </p>
          <p>
            Public HTTPS HTML/plain text only. Protected portals, PDF-only
            circulars, scans, paywalls, blocked and script-only pages are not
            supported. No patient processing, clinical or coverage decisions,
            claim submissions or production healthcare connectors are active.
          </p>
          <p>
            The planning queue contains only non-sensitive tasks you explicitly
            create in tab memory. Self-recorded reviews and owner labels are not
            authenticated approvals or identities. Local events are not a
            tamper-evident audit log; supplied deadlines are planning targets,
            not contracted SLAs. No payments, refunds, external messages or
            production integrations are active.
          </p>
        </section>
      </div>
      <section className="usage-policy">
        <div>
          <span className="eyeline">BOUNDED BY DESIGN</span>
          <h2>Know the limits before you search.</h2>
          <p>
            Web search requires a signed-in Manus user with an explicit existing
            owner/admin spend grant. Direct-source mode requires sign-in and
            readiness but no spend grant. Failed admitted attempts count toward
            the configured limits; there is no automatic retry or recharge.
          </p>
        </div>
        <dl>
          <div>
            <dt>App-wide · UTC day</dt>
            <dd>
              20 <span>attempts</span>
            </dd>
          </div>
          <div>
            <dt>Per connection · UTC hour</dt>
            <dd>
              4 <span>attempts</span>
            </dd>
          </div>
          <div>
            <dt>At the same time</dt>
            <dd>
              2 <span>requests</span>
            </dd>
          </div>
        </dl>
        <p className="quiet-note">
          These are configured defaults, not live remaining balances. Proxied
          visitors may share a connection limit. Research questions, returned
          answers, bookmarks and comparison state remain in this browser
          session. Planning tasks are stored in the authenticated planning
          workspace; export them when you need an additional user-held copy.
        </p>
      </section>
    </div>
  );
}

export function SetupPage() {
  return (
    <div className="information-page">
      <header className="page-heading">
        <span className="eyeline">READY WHEN YOU ARE</span>
        <h1>
          Research now.
          <br />
          <span>Set up access later.</span>
        </h1>
        <p>
          Manus sign-in is required for live research and the planning workspace.
          Existing OAuth remains the only sign-in flow; no second account is
          created here.
        </p>
      </header>
      <section className="setup-hero">
        <span className="setup-icon">
          <KeyRound size={32} />
        </span>
        <div>
          <span className="soft-badge">
            <Check size={13} /> Deferred, not forgotten
          </span>
          <h2>Your setup files are waiting.</h2>
          <p>
            Existing Manus OAuth is preserved. No account, email, invitation or
            workspace membership has been provisioned. Operational access is a
            separate reviewed step.
          </p>
          <div className="button-row">
            <a
              href="/onboarding/sign-in-setup.md"
              download
              className="primary-button"
            >
              <ArrowDownToLine size={16} /> Sign-in instructions
            </a>
            <a
              href="/onboarding/onboarding.env.example"
              download
              className="secondary-button"
            >
              <FileCode2 size={16} /> Blank configuration
            </a>
          </div>
        </div>
      </section>
      <div className="setup-facts">
        <div>
          <Globe2 size={21} />
          <h3>Public research</h3>
          <p>Uses an existing Manus session; no visitor identity is invented.</p>
        </div>
        <div>
          <FileText size={21} />
          <h3>Blank by design</h3>
          <p>
            The existing Manus OAuth connection supplies the authenticated owner
            scope; no first-user administrator is promoted.
          </p>
        </div>
        <div>
          <LockKeyhole size={21} />
          <h3>Operations remain paused</h3>
          <p>
            No worker, healthcare connector or automatic tenant/case seeding is
            enabled.
          </p>
        </div>
      </div>
      <Link href="/" className="text-button">
        Back to your research <ArrowRight size={16} />
      </Link>
    </div>
  );
}
