"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

type DirectorySearchValue = {
  query: string;
  setQuery: (value: string) => void;
};

const DirectorySearchContext = createContext<DirectorySearchValue | null>(null);

export function DirectorySearchProvider({
  initialQuery = "",
  children,
}: {
  initialQuery?: string;
  children: ReactNode;
}) {
  const [query, setQueryState] = useState(initialQuery);

  const setQuery = useCallback((value: string) => {
    setQueryState(value);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (value.trim()) {
      url.searchParams.set("q", value);
    } else {
      url.searchParams.delete("q");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  return (
    <DirectorySearchContext.Provider value={{ query, setQuery }}>
      {children}
    </DirectorySearchContext.Provider>
  );
}

export function useDirectorySearch() {
  return useContext(DirectorySearchContext);
}
