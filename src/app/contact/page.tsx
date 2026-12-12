import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/ContactForm";
import { getPublisher } from "@/lib/queries";
import { mediaHref } from "@/lib/media";
import {
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_FOOTER_NOTE,
  DEFAULT_UTILITY_LINKS,
  DEFAULT_UTILITY_TAGLINE,
  parseFooterColumns,
  parseLinks,
  resolveDirectoryHref,
} from "@/lib/cms-content";
import "../directory.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const publisher = await getPublisher();
  const publisherName = publisher?.name ?? "Integris Scholarly Publications Limited";
  const utilityTagline = publisher?.utilityTagline || DEFAULT_UTILITY_TAGLINE;
  const utilityLinks = parseLinks(publisher?.utilityLinks, DEFAULT_UTILITY_LINKS);
  const footerColumns = parseFooterColumns(publisher?.footerColumns, DEFAULT_FOOTER_COLUMNS);
  const footerNote = publisher?.footerNote || DEFAULT_FOOTER_NOTE;
  const hrefTargets: Record<string, string> = {
    catalogue: "/#catalogue",
    authors: "/#publish",
    submit: "/#catalogue",
    policies: "/#about",
    about: "/#about",
    publish: "/#publish",
    latest: "/#latest",
    journals: "/#journals",
    subjects: "/#subjects",
    contact: "/contact",
    portal: "/login?next=/admin",
  };

  return (
    <>
      <header className="site-header" id="top">
        <div className="utility-bar">
          <div className="wrap utility-inner">
            <span>{utilityTagline}</span>
            <nav aria-label="Audience navigation">
              {utilityLinks.map((link) => {
                const href = resolveDirectoryHref(link.href, hrefTargets);
                const portal = href.startsWith("/login");
                return (
                  <a className={portal ? "utility-portal" : undefined} href={href} key={`${link.label}-${link.href}`}>
                    {link.label}
                    {portal ? (
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M5 15 15 5M7 5h8v8" />
                      </svg>
                    ) : null}
                  </a>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="wrap masthead">
          <Link className="publisher-mark" href="/">
            {publisher?.logoUrl ? (
              <img className="publisher-seal publisher-seal-logo" src={mediaHref(publisher.logoUrl) ?? ""} alt="" />
            ) : (
              <span className="publisher-seal">I</span>
            )}
            <span className="publisher-wordmark">
              <b>Integris Scholarly</b>
              <small>Publications Limited</small>
            </span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/#journals">Journals</Link>
            <Link href="/#subjects">Subjects</Link>
            <Link href="/#publish">Publish</Link>
            <Link href="/#about">About</Link>
            <Link href="/contact" aria-current="page">Contact</Link>
          </nav>
          <Link className="masthead-cta" href="/#catalogue">
            Browse journals
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h12M11 5l5 5-5 5" />
            </svg>
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="contact-hero">
          <div className="wrap contact-hero-grid">
            <div>
              <p className="eyebrow">CONTACT {publisherName.toUpperCase()}</p>
              <h1>Let&apos;s start a <em>conversation.</em></h1>
              <p className="hero-lead">
                Questions about journals, submissions, partnerships, or editorial support?
                Send a message and our team will direct it to the right desk.
              </p>
              <div className="contact-trust">
                <span>Editorial support</span>
                <span>Publishing guidance</span>
                <span>Journal enquiries</span>
              </div>
            </div>
            <div className="contact-hero-card">
              <span className="contact-hero-card-label">Publisher office</span>
              <h2>We&apos;re here to help.</h2>
              <p>Use the form and we&apos;ll respond by email. For direct correspondence:</p>
              {publisher?.contactEmail ? (
                <a className="contact-email-link" href={`mailto:${publisher.contactEmail}`}>{publisher.contactEmail}</a>
              ) : (
                <p className="contact-email-link">Contact email will be published soon.</p>
              )}
              <div className="contact-mini-notes">
                <div><strong>Authors</strong><span>Submission and journal guidance</span></div>
                <div><strong>Editors</strong><span>Editorial and publishing support</span></div>
                <div><strong>Partners</strong><span>Collaboration and network enquiries</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="contact-body">
          <div className="wrap contact-body-grid">
            <div className="contact-form-panel">
              <p className="eyebrow">Send a message</p>
              <h2>How can we help?</h2>
              <p className="contact-form-lead">Share the details and we&apos;ll get back to you as soon as possible.</p>
              <ContactForm />
            </div>
            <aside className="contact-side">
              <div className="contact-side-card">
                <span className="contact-side-label">Before you write</span>
                <h3>Looking for a journal?</h3>
                <p>Browse the catalogue to find the right title, scope, and author instructions.</p>
                <Link className="text-link" href="/#catalogue">Browse journals <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg></Link>
              </div>
              <div className="contact-side-card">
                <span className="contact-side-label">Authors</span>
                <h3>Ready to submit?</h3>
                <p>Start from the journal that fits your work and follow its submission route.</p>
                <Link className="text-link" href="/#publish">Publishing with Integris <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg></Link>
              </div>
              <div className="contact-side-card dark">
                <span className="contact-side-label">Response</span>
                <h3>Every message is read.</h3>
                <p>We route enquiries to the appropriate editorial or publishing team and reply by email.</p>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand-block">
            <Link className="publisher-mark" href="/">
              {publisher?.logoUrl ? (
                <img className="publisher-seal publisher-seal-logo" src={mediaHref(publisher.logoUrl) ?? ""} alt="" />
              ) : (
                <span className="publisher-seal">I</span>
              )}
              <span className="publisher-wordmark">
                <b>Integris Scholarly</b>
                <small>Publications Limited</small>
              </span>
            </Link>
            <p>{publisher?.description || "A network of scholarly journals committed to rigorous, accessible research."}</p>
          </div>
          {footerColumns.map((column, index) => (
            <div className="footer-column" key={`${column.title}-${index}`}>
              <span className="footer-heading">{column.title}</span>
              <div className="footer-links">
                {column.links.map((link) => (
                  <a href={resolveDirectoryHref(link.href, hrefTargets)} key={`${link.label}-${link.href}`}>{link.label}</a>
                ))}
                {index === footerColumns.length - 1 ? <Link href="/contact">Contact</Link> : null}
              </div>
            </div>
          ))}
        </div>
        <div className="wrap footer-bottom">
          <span>c {new Date().getFullYear()} {publisherName}</span>
          <span>{footerNote}</span>
        </div>
      </footer>
    </>
  );
}
