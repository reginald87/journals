"use client";

import { useEffect } from "react";

export function ArticleMetrics({
  articleId,
}: {
  articleId: string;
  viewCount: number;
  downloadCount: number;
}) {
  useEffect(() => {
    fetch(`/api/articles/${articleId}/metrics`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "view" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [articleId]);

  useEffect(() => {
    function trackDownload() {
      fetch(`/api/articles/${articleId}/metrics`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "download" }),
        keepalive: true,
      }).catch(() => undefined);
    }
    const handler = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest?.("a[data-track-download='1']") as HTMLAnchorElement | null;
      if (link) trackDownload();
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [articleId]);

  return null;
}
