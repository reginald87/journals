-- Multiple featured carousels for the directory homepage.
ALTER TABLE "Publisher" ADD COLUMN "featuredCarousels" TEXT NOT NULL DEFAULT '[]';