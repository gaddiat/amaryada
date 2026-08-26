import { useEffect, useRef } from "react";
import "./AboutUs.css";

const EMAIL = "info@amaryada.com";

const DISCLAIMER =
  "Disclaimer: Amaryada LLC is a technology consulting firm, not a law firm or a Registered Investment Adviser. The sovereign audits and software-generated reports provided by Amaryada are for informational and risk-assessment purposes only and do not constitute formal legal advice. Clients should consult with qualified legal counsel before making final determinations regarding SEC regulatory compliance.";
// Every contact action routes to email for now.
const mailto = (subject) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

/* Monochrome line icons — the spec's 🔒📄⚖️ are colorful emojis, which
   would break the strict B&W aesthetic. Swap back to text emojis if preferred. */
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

const LockIcon = () => (
  <svg {...icon}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
    <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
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

const FEATURES = [
  {
    Icon: LockIcon,
    title: "Zero-Retention Protocol",
    body: "Your data never touches the public internet. It is cryptographically wiped the second your audit is complete.",
  },
  {
    Icon: DocumentIcon,
    title: "Deep Document Context",
    body: "Our system processes massive 100-page Form ADVs and complex pitch decks in minutes, catching the omissions manual reviews miss.",
  },
  {
    Icon: ScaleIcon,
    title: "Actionable Deliverables",
    body: "You receive the flagged risk, the cited SEC rule, and a legally compliant rewrite ready for implementation.",
  },
];

const STEPS = [
  {
    title: "Secure Upload",
    body: "You upload your marketing drafts via our encrypted, secure portal.",
  },
  {
    title: "Air-Gapped Processing",
    body: "Our offline engine evaluates your claims against strict SEC guidelines, checking for AI-washing, performance guarantees, and missing testimonial disclosures.",
  },
  {
    title: "Delivery & Destruction",
    body: "We deliver your finalized risk report and permanently purge your source files from our hardware.",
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

  const scrollToHowItWorks = () => {
    document
      .getElementById("how-it-works")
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
            <h2>Bulletproof Your RIA Against SEC AI-Washing Fines.</h2>
            <p className="about-hero__sub">
              100% Air-Gapped Marketing Rule Audits*. Zero Cloud Leaks. Designed
              specifically for boutique wealth management firms.
            </p>
            <div className="about-hero__actions">
              <a
                className="btn btn--primary"
                href={mailto("Free Diagnostic Request — amaryada")}
              >
                Request a Free Diagnostic
              </a>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={scrollToHowItWorks}
              >
                See How It Works
              </button>
            </div>
          </section>

          {/* Section 2 — The Problem */}
          <section className="about-section">
            <h3>The SEC is Sweeping. Are You Exposed?</h3>
            <p>
              In recent months, the SEC has levied hundreds of thousands in
              combined fines against RIAs for unsubstantiated technology claims
              and missing disclosures under the Marketing Rule (Rule 206(4)-1).
            </p>
            <div className="about-callout">
              <strong>The Trap:</strong> Uploading your internal Form ADVs,
              pitch decks, or website copy to public tools like ChatGPT to check
              for errors exposes your firm to massive data leakage and
              cybersecurity violations. You need deep analysis without the
              cloud.
            </div>
          </section>

          {/* Section 3 — The Solution */}
          <section className="about-section">
            <h3>The Sovereign Audit Advantage: Amaryada</h3>
            <p>
              Amaryada means boundless. We believe your data security should be
              exactly that. We don't use the public cloud. We bring the audit to
              the data. Using dedicated, offline AI infrastructure, we
              cross-reference your entire marketing corpus directly against SEC
              enforcement precedents.
            </p>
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

          {/* Section 4 — How It Works */}
          <section className="about-section" id="how-it-works">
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

          {/* Section 5 — Footer CTA */}
          <section className="about-cta">
            <h3>Don't wait for your next SEC Examination.</h3>
            <p>Secure your heavily discounted pilot audit today.</p>
            <a
              className="btn btn--primary btn--large"
              href={mailto("15-Minute Strategy Call — amaryada")}
            >
              Book Your 15-Minute Strategy Call
            </a>
          </section>

          <footer className="about-footer">
            <div className="about-footer__row">
              <span>amaryada</span>
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </div>
            <p className="about-disclaimer">{DISCLAIMER}</p>
          </footer>
        </div>
      </div>
    </>
  );
}
