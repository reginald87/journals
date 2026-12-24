"use client";

import { useState, type FormEvent } from "react";
import { useDirectorySearch } from "./DirectorySearchContext";

export function HeroJournalSearch({
  catalogueAvailable = true,
}: {
  catalogueAvailable?: boolean;
}) {
  const context = useDirectorySearch();
  const [fallbackQuery, setFallbackQuery] = useState("");
  const query = context ? context.query : fallbackQuery;

  function updateQuery(value: string) {
    if (context) context.setQuery(value);
    else setFallbackQuery(value);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!catalogueAvailable) return;
    event.preventDefault();
    updateQuery(query.trim());
    const catalogue = document.getElementById("catalogue");
    if (catalogue) {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      catalogue.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
    const url = new URL(window.location.href);
    url.hash = "catalogue";
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  return (
    <form
      className="hero-search"
      action={catalogueAvailable ? "/#catalogue" : "/search"}
      method="get"
      onSubmit={handleSubmit}
      role="search"
    >
      <label>
        <span className="sr-only">Search journals</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          name="q"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder="Search journals, subjects or keywords"
          type="search"
        />
      </label>
      <button type="submit">Find a journal</button>
    </form>
  );
}
