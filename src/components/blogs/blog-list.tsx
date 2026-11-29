"use client";
import Link from "next/link";
import { useTranslation } from "@/contexts/language-context";
import type { BlogSummary } from "@/lib/blogs/types";
import type { Category } from "@/lib/api/blogs";
import { ArticleCard } from "./article-card";
export interface BlogListProps {
  posts: BlogSummary[];
  categories: Category[];
  total: number;
  page: number;
  search: string;
  category: string;
  featured?: BlogSummary[];
}
function href(page: number, search: string, category: string) {
  const q = new URLSearchParams();
  if (page > 1) q.set("page", String(page));
  if (search) q.set("search", search);
  if (category) q.set("category", category);
  return `/blogs?${q}`;
}
export function BlogList({
  posts,
  categories,
  total,
  page,
  search,
  category,
  featured = [],
}: BlogListProps) {
  const { t } = useTranslation();
  return (
    <>
      {featured.length > 0 && !search && !category && page === 1 && (
        <section className="blog-library" aria-label="Featured articles">
          <h2>Featured articles</h2>
          <div className="article-grid">
            {featured.map((post) => (
              <ArticleCard key={post.slug} post={post} />
            ))}
          </div>
        </section>
      )}
      <section className="blog-library" aria-labelledby="blog-library-title">
        <h2 id="blog-library-title">
          {t<string>("blogsPage.exploreTitle") || "Explore the articles"}
        </h2>
        <form action="/blogs" className="blog-search">
          <label htmlFor="blog-search">Search articles</label>
          <input
            id="blog-search"
            name="search"
            defaultValue={search}
            maxLength={200}
          />
          {category && <input type="hidden" name="category" value={category} />}
          <button type="submit">Search</button>
        </form>
        <div
          className="blog-filters"
          role="group"
          aria-label="Filter articles by category"
        >
          <Link
            aria-current={!category ? "page" : undefined}
            href={href(1, search, "")}
          >
            {t<string>("blogsPage.filterAll") || "All articles"}
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              aria-current={category === c.slug ? "page" : undefined}
              href={href(1, search, c.slug)}
            >
              {c.name}
            </Link>
          ))}
        </div>
        <p className="article-count" role="status">
          {total} {total === 1 ? "article" : "articles"}
        </p>
        <div className="article-grid">
          {posts.map((post) => (
            <ArticleCard key={post.slug} post={post} />
          ))}
        </div>
        {!posts.length && (
          <p>{t<string>("blogsPage.noArticles") || "No articles found."}</p>
        )}
        <nav className="blog-filters" aria-label="Article pagination">
          {page > 1 && (
            <Link href={href(page - 1, search, category)}>Previous</Link>
          )}
          <span>
            Page {page} of {Math.max(1, Math.ceil(total / 12))}
          </span>
          {page * 12 < total && (
            <Link href={href(page + 1, search, category)}>Next</Link>
          )}
        </nav>
      </section>
    </>
  );
}
