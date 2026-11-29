"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { blogs, categories, type BlogDetail } from "@/lib/api/blogs";
import { errorMessage } from "@/lib/api/client";
import { Loading, Notice, Pagination, useResource } from "./shared";
export function Blogs() {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [status, setStatus] = useState("");
  const load = useCallback(
    () => blogs.list({ page, page_size: 20, search, category, status }),
    [page, search, category, status],
  );
  const { data, error, loading, reload } = useResource(load);
  const cats = useResource(categories.list);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  async function action(post: BlogDetail, remove = false) {
    if (
      !confirm(
        remove
          ? `Permanently delete “${post.title}”?`
          : `${post.status === "published" ? "Unpublish" : "Publish"} “${post.title}”?`,
      )
    )
      return;
    setBusy(true);
    setFailure("");
    try {
      if (remove) await blogs.remove(post.id);
      else await blogs.status(post.id, post.status !== "published");
      if (remove && data?.items.length === 1 && page > 1) setPage(page - 1);
      reload();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-title">
        <h1>Blogs</h1>
        <Link className="admin-button primary" href="/admin/blogs/new">
          Create blog
        </Link>
      </div>
      <Notice error={failure || error || cats.error} />
      {(error || cats.error) && (
        <button
          onClick={() => {
            reload();
            cats.reload();
          }}
        >
          Retry
        </button>
      )}
      <form
        className="admin-card admin-form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const value = String(
            new FormData(e.currentTarget).get("search") || "",
          );
          if (new TextEncoder().encode(value).length > 200) {
            setFailure("Search must be at most 200 bytes.");
            return;
          }
          setFailure("");
          setSearch(value);
          setPage(1);
        }}
      >
        <label>
          Search
          <input name="search" maxLength={200} placeholder="Search titles" />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </label>
        <button>Search</button>
      </form>
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Published</th>
                    <th>Modified</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((post) => (
                    <tr key={post.id}>
                      <td>
                        <Link href={`/admin/blogs/${post.id}/edit`}>
                          {post.title}
                        </Link>
                        {post.is_featured && " · Featured"}
                      </td>
                      <td>{post.category_name}</td>
                      <td>{post.status}</td>
                      <td>
                        {post.published_at
                          ? new Date(post.published_at).toLocaleString()
                          : "—"}
                      </td>
                      <td>{new Date(post.updated_at).toLocaleString()}</td>
                      <td>
                        <div className="admin-actions">
                          <Link href={`/admin/blogs/${post.id}/edit`}>
                            Edit
                          </Link>
                          <button disabled={busy} onClick={() => action(post)}>
                            {post.status === "published"
                              ? "Unpublish"
                              : "Publish"}
                          </button>
                          <button
                            disabled={busy}
                            className="danger"
                            onClick={() => action(post, true)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.items.length && <p>No blogs match these filters.</p>}
            </div>
            <Pagination page={page} total={data.total} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
