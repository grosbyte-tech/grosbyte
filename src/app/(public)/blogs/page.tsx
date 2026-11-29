import { serviceMetadata } from "@/components/services/service-ui";
import { BlogPageContent } from "@/components/blogs/blog-page-content";
import {
  listPage,
  publicCategories,
  featuredPosts,
} from "@/lib/blogs/repository";
export const metadata = serviceMetadata(
  "Blogs",
  "Practical reading on websites, software, automation, and digital marketing. Explore Grosbyte’s latest articles.",
  "/blogs",
);
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  const rawPage = typeof q.page === "string" ? Number(q.page) : 1;
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100000
      ? rawPage
      : 1;
  let search = typeof q.search === "string" ? q.search.trim() : "";
  while (new TextEncoder().encode(search).length > 200)
    search = search.slice(0, -1);
  const category =
    typeof q.category === "string" &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(q.category) &&
    q.category.length <= 150
      ? q.category
      : "";
  const [data, categories, featured] = await Promise.all([
    listPage({ page, page_size: 12, search, category }),
    publicCategories(),
    featuredPosts(),
  ]);
  return (
    <BlogPageContent
      posts={data.items}
      total={data.total}
      categories={categories}
      featured={featured}
      page={page}
      search={search}
      category={category}
    />
  );
}
