"use client";

import { useEffect } from "react";

export function ArticleMetrics({
  articleId,
  viewCount,
  downloadCount,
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

  function trackDownload() {
    fetch(`/api/articles/${articleId}/metrics`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "download" }),
      keepalive: true,
    }).catch(() => undefined);
  }

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest?.("a[data-track-download='1']") as HTMLAnchorElement | null;
      if (link) trackDownload();
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [articleId]);

  return (
    <div className="article-metrics" aria-label="Article metrics">
      <span><strong>{viewCount.toLocaleString()}</strong> Views</span>
      <span><strong>{downloadCount.toLocaleString()}</strong> Downloads</span>
    </div>
  );
}
