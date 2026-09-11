import { useEffect, useRef } from "react";
import "./AboutUs.css";

const EMAIL = "info@amaryada.com";

// Every contact action routes to email for now.
const mailto = (subject) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

// Required legal disclaimer — verbatim. Appears in this overlay's footer
// and in the static site footer (index.html).
const DISCLAIMER =
  "Amaryada LLC is an Ohio technology consulting firm. It is not a law firm, a Registered Investment Adviser, or an accounting firm, and its reviews are not legal advice, audit opinions, or attestations. Reports are software-assisted risk assessments for informational purposes. Clients should consult qualified legal counsel before making compliance determinations. Amaryada does not guarantee any regulatory outcome.";

// SEC Marketing Rule sweep announcement — verify before launch (see notes).
const SEC_SWEEP_URL = "https://www.sec.gov/newsroom/press-releases/2024-121";

/* Monochrome line icons — strict B&W aesthetic. */
const icon = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
};

const ServerIcon = () => (
  <svg {...icon}>
    <rect x="3.5" y="4" width="17" height="6.5" rx="2" />
    <rect x="3.5" y="13.5" width="17" height="6.5" rx="2" />
    <path d="M7 7.25h.01M7 16.75h.01M11 7.25h.01M11 16.75h.01" />
  </svg>
);

const DocumentIcon = () => (
  <svg {...icon}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6M9 17h4" />
  </svg>
);

const ScaleIcon = () => (
  <svg {...icon}>
    <path d="M12 4v16" />
    <path d="M8 20h8" />
    <path d="M5 7h14" />
    <path d="M5 7l-2 4.5M5 7l2 4.5" />
    <path d="M3 11.5a2 2 0 0 0 4 0" />
    <path d="M19 7l-2 4.5M19 7l2 4.5" />
    <path d="M17 11.5a2 2 0 0 0 4 0" />
  </svg>
);

const ClockIcon = () => (
  <svg {...icon}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

const FEATURES = [
  {
    Icon: ServerIcon,
    title: "Single-Tenant Infrastructure",
    body: "Your documents are processed on dedicated hardware in a secured Ohio facility — never on public cloud AI services, never shared with third parties.",
  },
  {
    Icon: DocumentIcon,
    title: "Deep Document Context",
    body: "100-page Form ADVs and complex pitch decks are processed in full, catching omissions manual reviews miss.",
  },
  {
    Icon: ScaleIcon,
    title: "Actionable Deliverables",
    body: "Flagged risks, cited SEC rules, and suggested revisions ready for your counsel's review.",
  },
  {
    Icon: ClockIcon,
    title: "Defined Retention",
    body: "Source files are deleted within 30 days of delivery; a deletion confirmation is available on request.",
  },
];

const STEPS = [
  {
    title: "Encrypted Upload",
    body: "You upload drafts through a secure, encrypted connection directly to our dedicated server.",
  },
  {
    title: "Dedicated Processing",
    body: "Our engine evaluates your claims against Marketing Rule requirements and SEC enforcement precedents — checking for unsubstantiated technology claims, performance presentation issues, and missing testimonial disclosures.",
  },
  {
    title: "Delivery & Deletion",
    body: "You receive your written risk report. Source files are deleted within 30 days; confirmation available.",
  },
];

export function AboutUs({ open, onOpen, onClose }) {
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const wasOpen = useRef(false);

  // ESC to close + move focus into the dialog when it opens.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Return focus to the "About Us" trigger when the dialog closes.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  const scrollToProcess = () => {
    document
      .getElementById("our-process")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      {/* ── Trigger: sleek pill, top-right ── */}
      <button
        ref={triggerRef}
        type="button"
        className={`about-trigger${open ? " about-trigger--hidden" : ""}`}
        onClick={onOpen}
        aria-haspopup="dialog"
      >
        About Us
      </button>

      {/* ── Full-screen About overlay ── */}
      <div
        className={`about-overlay${open ? " about-overlay--open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="About amaryada"
      >
        <button
          ref={closeRef}
          type="button"
          className="about-close"
          onClick={onClose}
          aria-label="Close about section"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </button>

        <div className="about-brand">amaryada</div>

        <div className="about-overlay__scroller">
          {/* Section 1 — Hero */}
          <section className="about-hero">
            <h2>
              Find your Marketing Rule exposure — without sending your documents
              to the cloud.
            </h2>
            <p className="about-hero__sub">
              Dedicated-infrastructure Marketing Rule reviews for boutique
              wealth management firms.
            </p>
            <div className="about-hero__actions">
              <a
                className="btn btn--primary"
                href={mailto("15-Minute Call — Amaryada")}
              >
                Book a 15-Minute Call
              </a>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={scrollToProcess}
              >
                See Our Process
              </button>
            </div>
          </section>

          {/* Section 2 — Who we are */}
          <section className="about-section about-intro">
            <p className="about-intro__lede">
              Amaryada (a-maryada — "boundless") is an Ohio-based technology
              consulting firm helping boutique Registered Investment Advisers
              manage Marketing Rule (Rule 206(4)-1) risk. We review your
              marketing corpus — Form ADV disclosures, pitch decks, website
              copy, performance presentations, testimonial disclosures — and
              deliver documented findings with suggested revisions, structured
              for your securities counsel's review.
            </p>
            <p>
              Your documents are processed on dedicated, single-tenant hardware
              in a secured Ohio facility. They are never sent to public cloud AI
              services, never shared with third parties, and are deleted within
              30 days of delivery.
            </p>
            <p className="about-intro__note">
              Amaryada provides compliance review and analysis services, not
              legal advice.
            </p>
          </section>

          {/* Section 3 — The Problem */}
          <section className="about-section">
            <h3>The Problem</h3>
            <p>
              The SEC has swept dozens of RIAs for Marketing Rule violations —
              unsubstantiated claims, missing testimonial disclosures, improper
              performance presentation — with combined penalties in the{" "}
              <a
                className="about-link"
                href={SEC_SWEEP_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                millions
              </a>
              .
            </p>
            <div className="about-callout">
              Meanwhile, checking your documents with public AI tools means
              handing internal Form ADVs and pitch decks to a third-party cloud.
            </div>
          </section>

          {/* Section 4 — The Amaryada Approach */}
          <section className="about-section">
            <h3>The Amaryada Approach</h3>
            <div className="about-features">
              {FEATURES.map(({ Icon, title, body }) => (
                <div className="about-feature" key={title}>
                  <div className="about-feature__icon">
                    <Icon />
                  </div>
                  <h4>{title}</h4>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 5 — Our Process */}
          <section className="about-section" id="our-process">
            <h3>Our Process</h3>
            <ol className="about-steps">
              {STEPS.map((step, index) => (
                <li className="about-step" key={step.title}>
                  <span className="about-step__num">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h4>{step.title}</h4>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Section 6 — CTA */}
          <section className="about-cta">
            <h3>Don't wait for your next SEC examination.</h3>
            <p>Book a 15-minute call about a discounted pilot review.</p>
            <a
              className="btn btn--primary btn--large"
              href={mailto("15-Minute Call — Discounted Pilot Review")}
            >
              Book a 15-Minute Call
            </a>
          </section>

          <footer className="about-footer">
            <div className="about-footer__row">
              <span>amaryada</span>
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </div>
            <p className="about-footer__meta">
              © 2026 Amaryada LLC · US-registered company · US-hosted
              infrastructure
            </p>
            <p className="about-disclaimer">{DISCLAIMER}</p>
          </footer>
        </div>
      </div>
    </>
  );
}
