# Integris Scholarly Publications Platform

A multi-journal publishing platform for **Integris Scholarly Publications Limited**. The planned product combines a central publisher directory with a shared CMS and OJS-inspired publishing workflows for eight journals, each available on its own subdomain.

This repository is a product brief, data-model starting point, and visual prototype. It is **not yet a runnable Next.js application**. Use the guide below to build the application from scratch; the static pages are design references for that implementation.

## Product goals

- A publisher home page that introduces the network and helps readers discover journals.
- One shared application and CMS, rather than a separate codebase for every journal.
- A dedicated subdomain and configurable identity for each journal.
- Separate, CMS-managed journal pages following familiar OJS information architecture.
- An author-to-publication workflow covering submissions, editorial assessment, peer review, revisions, copyediting, production, issues, and articles.
- CMS-managed publisher profile, journal profile, pages, scope, editorial team, policies, calls for papers, issues, articles, navigation, and visual settings.
- A submission form where authors can suggest reviewers. Editors retain control of reviewer selection and editorial decisions.

## Technology direction

- Next.js App Router and TypeScript
- Prisma ORM
- SQLite for local development; MySQL in production
- Host-based routing: publisher root domain for the directory and journal subdomains for journal sites

## Journal list

The following titles are transcribed from the supplied `Journal.docx`. The first title is the sample journal for the initial build.

1. Integris Journal of Medical and Health Sciences
2. Integris Journal of Biological and Life Sciences
3. Integris Journal of Physical and Applied Sciences
4. Integris Journal of Agroecology, Climate and Sustainability
5. Integris Journal of Applied Engineering and Digital Innovation
6. Integris Journal of Society, Economy and Development
7. Integris Journal of Humanities and Education
8. Integris Journal of Governance, Law and Development Studies

## Source material and how to use it

- `Journal.docx` supplies the publisher name and journal titles. Its note, “Add Suggest Reviewers button,” is treated as a product requirement for the author submission flow.
- The IJERT call-for-papers page is a reference for information architecture and author-facing features: clear calls, submission actions, review stages, topic/scope information, guidelines, policy details, and FAQs.
- IJERT wording, visual branding, figures, publication metrics, timelines, indexing statements, fees, and policies are not facts about Integris Scholarly Publications Limited. Do not copy or publish those claims. The publisher must provide and approve the corresponding content for each journal.
- Unknown ISSNs, editorial names, policies, publication frequency, fees, indexing, review times, and issue details must remain unset until verified by the publisher.

## Repository map

```text
prisma/schema.prisma       Initial publisher, journal, issue, and article data model
.env.example               Local SQLite connection example
prototype/index.html       Central journal directory design prototype
prototype/medical-health.html  Sample journal home page
prototype/about.html       Sample journal About page
prototype/scope.html       Aims and Scope page
prototype/editorial-board.html Editorial Board page
prototype/authors.html    Author guidelines page
prototype/call-for-papers.html Call for Papers page
prototype/submit.html     Submission workflow preview
prototype/current-issue.html Current Issue page
prototype/archives.html  Issue archive page
prototype/policies.html  Journal policies page
prototype/journal.css    Shared visual system for sample journal pages
```

Open `prototype/index.html` for the publisher directory prototype, or `prototype/medical-health.html` for the sample journal home. The journal pages are separate documents with shared navigation and styles. They are static prototypes; links that describe future CMS or submission behavior do not yet connect to an application backend.

## Build from scratch

### 1. Scaffold the application

Create a Next.js App Router project with TypeScript, ESLint, and the `src/` directory. Add Prisma and the Prisma client. Copy the current data model from `prisma/schema.prisma` into the application, then generate the client and run the first SQLite migration.

Suggested initial local environment:

```env
DATABASE_URL="file:./dev.db"
```

For production, configure Prisma for MySQL and use a production `DATABASE_URL` from the deployment environment. Keep secrets out of Git and commit only `.env.example`.

### 2. Build the shared public layouts

Implement the publisher directory and reusable journal shell from the prototypes. Use shared components and CMS records for journal pages, navigation, visual identity, issues, and article lists. Avoid journal-specific page code except where a controlled theme option is needed.

### 3. Add CMS and accounts

Add authentication and role-based permissions for publisher administrators, journal managers, editors, reviewers, and authors. Start with CMS editing for publisher settings, journal settings, pages, navigation, editorial members, policies, calls, issues, and articles.

### 4. Add OJS-inspired publishing workflow

Implement submission intake, manuscript files, author and affiliation metadata, optional suggested reviewers, editorial assignment, review rounds, revision requests, decisions, copyediting, production, issue assignment, and publication. Suggested reviewers are recommendations only; editors choose reviewers and make decisions.

### 5. Add subdomain routing

Resolve the request host to a published journal record and render the shared journal site with that journal's CMS-managed settings. Keep the publisher's primary host mapped to the central directory. Configure wildcard DNS and TLS for journal subdomains at deployment.

### 6. Seed the sample journal

Create the first record for Integris Journal of Medical and Health Sciences. Add only publisher-confirmed details. Use the static prototype as a layout guide, then remove placeholder messaging as approved content is entered through the CMS.

## Suggested OJS-style public structure

- Home
- About the journal
- Aims and scope
- Editorial board
- For authors / author guidelines
- Call for papers
- Submit manuscript
- Current issue
- Archives
- Journal policies

The exact navigation can be configured per journal, while keeping a consistent shared publishing experience.

## Suggested domain pattern

```text
publisher.example                 Central journal directory
medical-health.publisher.example  Integris Journal of Medical and Health Sciences
biological-life.publisher.example Integris Journal of Biological and Life Sciences
```

Final domains and slugs should be chosen with the publisher before deployment.

## Suggested content model

```text
Publisher -> Journal -> Section -> Submission -> Review
                                -> Issue -> Article
```

The starting Prisma schema is intentionally small. Before production, expand it to cover users and roles, reviewer suggestions, assignments, review rounds, decisions, article files, issue contents, page blocks, CMS audit history, and per-journal workflow settings.

## Local preview

The design prototypes require no build tools. Open the HTML files in `prototype/` directly in a browser. Google Fonts load from the internet; system serif and sans-serif fallbacks are defined for offline viewing.
