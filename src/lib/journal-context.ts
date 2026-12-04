import { getJournalBySlug } from "./queries";
import { getJournalBasePath } from "./site";

export async function getJournalContext(slug: string) {
  const journal = await getJournalBySlug(slug);
  if (!journal) return null;
  const basePath = await getJournalBasePath(journal);
  return { journal, basePath };
}
