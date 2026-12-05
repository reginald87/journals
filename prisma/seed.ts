import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@rjp.local";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

const publisherName = "Integris Scholarly Publications Limited";

type JournalSeed = {
  name: string;
  shortName: string;
  coverTitle: string;
  slug: string;
  subdomain: string;
  discipline: string;
  tagline: string;
  description: string;
  heroTitle: string;
  accentColor: string;
  backgroundColor: string;
  sortOrder: number;
};

const journals: JournalSeed[] = [
  {
    name: "Integris Journal of Medical and Health Sciences",
    shortName: "Medical & Health",
    coverTitle: "Medical<br>&amp; Health<br>Sciences",
    slug: "medical-health",
    subdomain: "medical-health",
    discipline: "Medicine & Health",
    tagline: "SCHOLARLY RESEARCH · MEDICINE & HEALTH",
    description:
      "A journal site for original scholarship across medical and health sciences. The journal's approved scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>better health.</em>",
    accentColor: "#b7fa68",
    backgroundColor: "#19251f",
    sortOrder: 1,
  },
  {
    name: "Integris Journal of Biological and Life Sciences",
    shortName: "Biological & Life",
    coverTitle: "Biological<br>&amp; Life<br>Sciences",
    slug: "biological-life",
    subdomain: "biological-life",
    discipline: "Biology & Life Sciences",
    tagline: "SCHOLARLY RESEARCH · BIOLOGY & LIFE SCIENCES",
    description:
      "A journal site for scholarship across biological and life sciences. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>living systems.</em>",
    accentColor: "#9fd7ff",
    backgroundColor: "#162a33",
    sortOrder: 2,
  },
  {
    name: "Integris Journal of Physical and Applied Sciences",
    shortName: "Physical & Applied",
    coverTitle: "Physical<br>&amp; Applied<br>Sciences",
    slug: "physical-applied",
    subdomain: "physical-applied",
    discipline: "Physical & Applied Sciences",
    tagline: "SCHOLARLY RESEARCH · PHYSICAL & APPLIED SCIENCES",
    description:
      "A journal site for scholarship across the physical and applied sciences. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research that<br><em>explains the world.</em>",
    accentColor: "#d8b8dd",
    backgroundColor: "#2a2030",
    sortOrder: 3,
  },
  {
    name: "Integris Journal of Agroecology, Climate and Sustainability",
    shortName: "Agroecology & Climate",
    coverTitle: "Agroecology<br>Climate &amp;<br>Sustainability",
    slug: "agroecology-climate",
    subdomain: "agroecology-climate",
    discipline: "Agroecology, Climate & Sustainability",
    tagline: "SCHOLARLY RESEARCH · AGROECOLOGY & CLIMATE",
    description:
      "A journal site for scholarship on agroecology, climate, and sustainability. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>a resilient planet.</em>",
    accentColor: "#9fd7ff",
    backgroundColor: "#162a33",
    sortOrder: 4,
  },
  {
    name: "Integris Journal of Applied Engineering and Digital Innovation",
    shortName: "Engineering & Digital",
    coverTitle: "Applied<br>Engineering<br>&amp; Digital",
    slug: "engineering-digital",
    subdomain: "engineering-digital",
    discipline: "Applied Engineering & Digital Innovation",
    tagline: "SCHOLARLY RESEARCH · ENGINEERING & DIGITAL",
    description:
      "A journal site for scholarship on applied engineering and digital innovation. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>what comes next.</em>",
    accentColor: "#b7fa68",
    backgroundColor: "#19251f",
    sortOrder: 5,
  },
  {
    name: "Integris Journal of Society, Economy and Development",
    shortName: "Society & Economy",
    coverTitle: "Society<br>Economy &amp;<br>Development",
    slug: "society-economy",
    subdomain: "society-economy",
    discipline: "Society, Economy & Development",
    tagline: "SCHOLARLY RESEARCH · SOCIETY & ECONOMY",
    description:
      "A journal site for scholarship on society, economy, and development. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>better societies.</em>",
    accentColor: "#d8b8dd",
    backgroundColor: "#2a2030",
    sortOrder: 6,
  },
  {
    name: "Integris Journal of Humanities and Education",
    shortName: "Humanities & Education",
    coverTitle: "Humanities<br>&amp; Education",
    slug: "humanities-education",
    subdomain: "humanities-education",
    discipline: "Humanities & Education",
    tagline: "SCHOLARLY RESEARCH · HUMANITIES & EDUCATION",
    description:
      "A journal site for scholarship across the humanities and education. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>culture and learning.</em>",
    accentColor: "#9fd7ff",
    backgroundColor: "#162a33",
    sortOrder: 7,
  },
  {
    name: "Integris Journal of Governance, Law and Development Studies",
    shortName: "Governance & Law",
    coverTitle: "Governance<br>Law &amp;<br>Development",
    slug: "governance-law",
    subdomain: "governance-law",
    discipline: "Governance, Law & Development Studies",
    tagline: "SCHOLARLY RESEARCH · GOVERNANCE & LAW",
    description:
      "A journal site for scholarship on governance, law, and development studies. Journal-specific scope, editorial information, and publication details are managed through the publisher CMS.",
    heroTitle: "Research for<br><em>fairer futures.</em>",
    accentColor: "#b7fa68",
    backgroundColor: "#19251f",
    sortOrder: 8,
  },
];

const navigation = [
  { label: "Home", href: "", sortOrder: 0 },
  { label: "About the journal", href: "about", sortOrder: 1 },
  { label: "Aims & scope", href: "scope", sortOrder: 2 },
  { label: "Editorial board", href: "editorial-board", sortOrder: 3 },
  { label: "For authors", href: "authors", sortOrder: 4 },
  { label: "Call for papers", href: "call-for-papers", sortOrder: 5 },
  { label: "Current issue", href: "current-issue", sortOrder: 6 },
  { label: "Archives", href: "archives", sortOrder: 7 },
  { label: "Policies", href: "policies", sortOrder: 8 },
];

function pagesFor(journal: JournalSeed) {
  return [
    {
      slug: "about",
      title: "About the journal",
      excerpt:
        "The journal's introduction, readership, editorial approach, and publishing model are managed as separate content in the CMS.",
      sortOrder: 1,
      body: `
        <h2 id="about">The journal</h2>
        <p class="large-copy">The approved introduction to ${journal.name} belongs here. It will explain the journal's purpose, its readership, and the scholarship it aims to serve.</p>
        <div class="editor-placeholder">EDITOR: ADD THE APPROVED JOURNAL INTRODUCTION IN THE CMS</div>
        <h2 id="readership">Readership</h2>
        <p>The journal's intended readership, disciplinary reach, and relationship to practice will be described here once confirmed by the publisher.</p>
        <h2 id="model">Publishing model</h2>
        <p>Access model, licensing, publication frequency, and any associated policies are not assumed here. Editors will publish the approved details in the CMS.</p>
        <div class="editor-placeholder">EDITOR: CONFIRM ACCESS MODEL, LICENSING, AND PUBLICATION FREQUENCY</div>
        <h2 id="contact">Editorial office</h2>
        <p>The journal's official editorial office contact details will be listed here after confirmation.</p>
      `,
    },
    {
      slug: "aims-and-scope",
      title: "Aims & scope",
      excerpt:
        "This page defines the journal's subject areas, scholarly aims, intended readership, and article types.",
      sortOrder: 2,
      body: `
        <h2 id="aims">Aims of the journal</h2>
        <p class="large-copy">Describe the journal's purpose, its contribution to ${journal.discipline.toLowerCase()}, and the audience it serves.</p>
        <h2 id="topics">Subject coverage</h2>
        <p>Editors can add approved subject categories and topic descriptions. No specialties or scope limits are assumed in this seed content.</p>
        <div class="editor-placeholder">EDITOR: ADD APPROVED AIMS AND SUBJECT CATEGORIES</div>
        <h2 id="articles">Article types</h2>
        <p>List the manuscript types accepted by this journal, such as original research, reviews, or case reports only if the publisher confirms them.</p>
        <div class="editor-placeholder">EDITOR: ADD APPROVED ARTICLE TYPES AND SUBMISSION REQUIREMENTS</div>
      `,
    },
    {
      slug: "authors",
      title: "For authors",
      excerpt:
        "Author instructions, file requirements, and submission steps will be published here by the editorial team.",
      sortOrder: 3,
      body: `
        <h2 id="preparation">Before you submit</h2>
        <p class="large-copy">The journal's author instructions, formatting requirements, and editorial expectations will be published here after approval.</p>
        <div class="editor-placeholder">EDITOR: ADD APPROVED AUTHOR GUIDELINES AND MANUSCRIPT REQUIREMENTS</div>
        <h2 id="files">Required files</h2>
        <p>Required manuscript files, supplementary material, declarations, and any journal-specific forms will be listed here.</p>
        <h2 id="submission">Submission steps</h2>
        <p>Use the online submission form to provide manuscript metadata and author details. Manuscript files are requested by the editorial office after initial assessment.</p>
        <p><a class="button-dark" href="submit">Submit a manuscript&nbsp; ↗</a></p>
        <h2 id="reviewers">Suggested reviewers</h2>
        <p>Authors may suggest reviewers during submission. Suggestions are recommendations only: editors retain control of reviewer selection and all editorial decisions.</p>
        <p>The submission form includes an <strong>Add suggested reviewer</strong> action. Add a name and email for each suggestion, or leave the section blank.</p>
      `,
    },
    {
      slug: "call-for-papers",
      title: "Call for papers",
      excerpt:
        "Current calls, thematic collections, deadlines, and submission instructions are managed by the journal's editorial team.",
      sortOrder: 4,
      body: `
        <h2 id="call">Current call</h2>
        <p class="large-copy">The journal's approved call for papers, including any thematic focus and deadline, will appear here once published by the editors.</p>
        <div class="editor-placeholder">EDITOR: ADD THE APPROVED CALL FOR PAPERS, INCLUDING DATES AND DEADLINES</div>
        <h2 id="topics">Topics</h2>
        <p>Approved topics and subject areas for the current call will be listed here. No topics are assumed in this seed content.</p>
        <h2 id="submit">How to submit</h2>
        <p>Read the author guidelines, prepare the required metadata, and begin a submission through the online form.</p>
        <p><a class="button-dark" href="authors">Read author guidelines&nbsp; ↗</a></p>
        <p><a class="arrow-link" href="submit">Begin a submission <span>→</span></a></p>
      `,
    },
    {
      slug: "policies",
      title: "Journal policies",
      excerpt:
        "Peer review, research ethics, authorship, licensing, data availability, and conflicts of interest are published here after approval.",
      sortOrder: 5,
      body: `
        <h2 id="peer-review">Peer review</h2>
        <p class="large-copy">The journal's peer review model, reviewer responsibilities, and confidentiality arrangements will be published here after approval.</p>
        <div class="editor-placeholder">EDITOR: ADD THE APPROVED PEER REVIEW POLICY</div>
        <h2 id="ethics">Research ethics</h2>
        <p>Research ethics expectations, approvals, and misconduct procedures will be described here.</p>
        <h2 id="authorship">Authorship</h2>
        <p>Authorship criteria, contributor roles, and acknowledgement expectations will be described here.</p>
        <h2 id="licensing">Licensing and access</h2>
        <p>Copyright, licensing, and access terms are not assumed in this seed content. Editors will publish the approved terms.</p>
        <h2 id="conflicts">Conflicts of interest</h2>
        <p>Conflict of interest disclosure requirements for authors, reviewers, and editors will be described here.</p>
        <div class="editor-placeholder">EDITOR: CONFIRM ETHICS, AUTHORSHIP, LICENSING, AND CONFLICT OF INTEREST POLICIES</div>
      `,
    },
  ];
}

async function main() {
  const publisher = await prisma.publisher.upsert({
    where: { slug: "research-journal-publications" },
    update: {
      name: publisherName,
      description:
        "Explore a collection of scholarly journals spanning health, life sciences, engineering, society, and the humanities. Find a journal, discover its latest research, and learn how to submit.",
      footerText: "Research. Review. Publish.",
    },
    create: {
      name: publisherName,
      slug: "research-journal-publications",
      description:
        "Explore a collection of scholarly journals spanning health, life sciences, engineering, society, and the humanities. Find a journal, discover its latest research, and learn how to submit.",
      primaryColor: "#151712",
      accentColor: "#d3f36a",
      footerText: "Research. Review. Publish.",
    },
  });

  const passwordHash = await hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Publisher Administrator",
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
      emailVerifiedAt: new Date(),
    },
    create: {
      email: adminEmail,
      name: "Publisher Administrator",
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
      emailVerifiedAt: new Date(),
    },
  });

  for (const seed of journals) {
    const journal = await prisma.journal.upsert({
      where: { slug: seed.slug },
      update: {
        publisherId: publisher.id,
        name: seed.name,
        shortName: seed.shortName,
        coverTitle: seed.coverTitle,
        subdomain: seed.subdomain,
        tagline: seed.tagline,
        description: seed.description,
        discipline: seed.discipline,
        heroTitle: seed.heroTitle,
        heroSubtitle: seed.description,
        accentColor: seed.accentColor,
        backgroundColor: seed.backgroundColor,
        isPublished: true,
        sortOrder: seed.sortOrder,
      },
      create: {
        publisherId: publisher.id,
        name: seed.name,
        shortName: seed.shortName,
        coverTitle: seed.coverTitle,
        slug: seed.slug,
        subdomain: seed.subdomain,
        tagline: seed.tagline,
        description: seed.description,
        discipline: seed.discipline,
        heroTitle: seed.heroTitle,
        heroSubtitle: seed.description,
        accentColor: seed.accentColor,
        backgroundColor: seed.backgroundColor,
        isPublished: true,
        sortOrder: seed.sortOrder,
      },
    });

    await prisma.navigationItem.deleteMany({ where: { journalId: journal.id } });
    await prisma.navigationItem.createMany({
      data: navigation.map((item) => ({
        journalId: journal.id,
        label: item.label,
        href: item.href,
        sortOrder: item.sortOrder,
      })),
    });

    for (const page of pagesFor(seed)) {
      await prisma.journalPage.upsert({
        where: {
          journalId_slug: { journalId: journal.id, slug: page.slug },
        },
        update: {
          title: page.title,
          excerpt: page.excerpt,
          body: page.body,
          sortOrder: page.sortOrder,
          isVisible: true,
        },
        create: {
          journalId: journal.id,
          title: page.title,
          slug: page.slug,
          excerpt: page.excerpt,
          body: page.body,
          sortOrder: page.sortOrder,
          isVisible: true,
        },
      });
    }
  }

  const sampleJournal = await prisma.journal.findUniqueOrThrow({
    where: { slug: "medical-health" },
  });

  const year = new Date().getFullYear();
  const issue = await prisma.issue.upsert({
    where: {
      journalId_slug: { journalId: sampleJournal.id, slug: "sample-issue" },
    },
    update: {
      year,
      title: "Sample issue",
      description:
        "Placeholder issue for layout review. Replace this content in the CMS before publication.",
      isCurrent: true,
      publishedAt: new Date(),
    },
    create: {
      id: "seed-medical-sample-issue",
      journalId: sampleJournal.id,
      slug: "sample-issue",
      year,
      title: "Sample issue",
      description:
        "Placeholder issue for layout review. Replace this content in the CMS before publication.",
      isCurrent: true,
      publishedAt: new Date(),
    },
  });

  const sampleArticles = [
    {
      id: "seed-medical-article-1",
      title: "Sample article placeholder — replace this title in the CMS",
      abstract:
        "This is placeholder content for layout review. Replace the title, abstract, author information, and files through the journal CMS before publication.",
      keywords: ["placeholder", "layout review", "editor setup"],
      startPage: "1",
      endPage: "8",
    },
    {
      id: "seed-medical-article-2",
      title: "Second sample article placeholder — replace this title in the CMS",
      abstract:
        "This is placeholder content for layout review. It demonstrates how a second published article appears in an issue and in the archive.",
      keywords: ["placeholder", "issue layout"],
      startPage: "9",
      endPage: "16",
    },
  ];

  for (const article of sampleArticles) {
    await prisma.article.upsert({
      where: { id: article.id },
      update: {
        journalId: sampleJournal.id,
        issueId: issue.id,
        title: article.title,
        abstract: article.abstract,
        keywords: JSON.stringify(article.keywords),
        startPage: article.startPage,
        endPage: article.endPage,
        status: "PUBLISHED",
        isFeatured: true,
        publishedAt: new Date(),
        authors: {
          deleteMany: {},
          create: [
            {
              name: "Author names to be added",
              affiliation: "Affiliation to be added",
              isCorresponding: true,
              sortOrder: 0,
            },
          ],
        },
      },
      create: {
        id: article.id,
        journalId: sampleJournal.id,
        issueId: issue.id,
        title: article.title,
        abstract: article.abstract,
        keywords: JSON.stringify(article.keywords),
        startPage: article.startPage,
        endPage: article.endPage,
        status: "PUBLISHED",
        isFeatured: true,
        publishedAt: new Date(),
        authors: {
          create: [
            {
              name: "Author names to be added",
              affiliation: "Affiliation to be added",
              isCorresponding: true,
              sortOrder: 0,
            },
          ],
        },
      },
    });
  }

  const counts = {
    publisher: await prisma.publisher.count(),
    journals: await prisma.journal.count(),
    pages: await prisma.journalPage.count(),
    navigation: await prisma.navigationItem.count(),
    issues: await prisma.issue.count(),
    articles: await prisma.article.count(),
    users: await prisma.user.count(),
  };

  console.log("Seed complete", counts);
  console.log(`Publisher admin: ${adminEmail}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
