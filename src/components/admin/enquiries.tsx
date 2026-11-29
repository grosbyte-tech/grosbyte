"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { contacts } from "@/lib/api/contacts";
import type { Enquiry, EnquiryInput } from "@/lib/api/types";
import { errorMessage } from "@/lib/api/client";
import { enquiryFields } from "@/config/admin";
import {
  Loading,
  Notice,
  Pagination,
  useResource,
  useUnsaved,
  changedFields,
} from "./shared";
const empty: EnquiryInput = {
  full_name: "",
  email: "",
  phone: "",
  company_name: "",
  service_interest: "",
  estimated_budget: "",
  project_description: "",
  admin_notes: "",
};
export function EnquiryList() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const load = useCallback(() => contacts.list(page, search), [page, search]);
  const { data, error, loading, reload } = useResource(load);
  const handleSearch: React.FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(String(new FormData(e.currentTarget).get("search")));
  };
  return (
    <>
      <p className="admin-eyebrow">Business management</p>
      <h1>Contact enquiries</h1>
      <div className="admin-actions">
        <Link href="/admin/enquiries/new" className="admin-button primary">
          Create enquiry
        </Link>
      </div>
      <form className="admin-actions" onSubmit={handleSearch}>
        <label>
          Search name, email or company
          <input
            name="search"
            type="search"
            maxLength={200}
            onChange={(e) =>
              e.currentTarget.setCustomValidity(
                new TextEncoder().encode(e.target.value).length > 200
                  ? "Search must be at most 200 bytes."
                  : "",
              )
            }
          />
        </label>
        <button>Search</button>
      </form>
      <Notice error={error} />
      {error && <button onClick={reload}>Retry</button>}
      {loading ? (
        <Loading />
      ) : (
        data && (
          <section className="admin-card">
            {data.items.length ? (
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name / email</th>
                      <th>Company</th>
                      <th>Phone</th>
                      <th>Service</th>
                      <th>Budget</th>
                      <th>Submitted</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.full_name}
                          <small>{item.email}</small>
                        </td>
                        <td>{item.company_name || "—"}</td>
                        <td>{item.phone || "—"}</td>
                        <td>{item.service_interest || "—"}</td>
                        <td>{item.estimated_budget || "—"}</td>
                        <td>
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td>
                          <Link href={`/admin/enquiries/${item.id}`}>
                            View / edit
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No enquiries match this search.</p>
            )}
            <Pagination page={page} total={data.total} onChange={setPage} />
          </section>
        )
      )}
    </>
  );
}
function Editor({ initial }: { initial?: Enquiry }) {
  const router = useRouter();
  const input = initial
    ? (Object.fromEntries(
        Object.keys(empty).map((k) => [k, initial[k as keyof Enquiry]]),
      ) as EnquiryInput)
    : empty;
  const [saved, setSaved] = useState(input);
  const [value, setValue] = useState(input);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const dirty = !created && JSON.stringify(saved) !== JSON.stringify(value);
  useUnsaved(dirty);
  const handleSave: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = initial
        ? await contacts.update(initial.id, changedFields(saved, value))
        : await contacts.create(value);
      setSaved(value);
      setMessage("Enquiry saved.");
      if (!initial) {
        setCreated(true);
        router.replace(`/admin/enquiries/${result.id}`);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const handleDelete: React.MouseEventHandler<
    HTMLButtonElement
  > = async () => {
    if (!initial) return;
    if (!confirm(`Permanently delete the enquiry from ${initial.full_name}?`))
      return;
    setBusy(true);
    try {
      await contacts.remove(initial.id);
      setCreated(true);
      router.replace("/admin/enquiries");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <>
      <h1>{initial ? "Enquiry details" : "Create enquiry"}</h1>
      <Link href="/admin/enquiries">Back to enquiries</Link>
      {initial && (
        <p>
          Submitted {new Date(initial.created_at).toLocaleString()} · Last
          updated {new Date(initial.updated_at).toLocaleString()}
        </p>
      )}
      <form className="admin-card" onSubmit={handleSave}>
        <Notice error={error} message={message} />
        <fieldset disabled={busy || created}>
          <div className="admin-form-grid">
            {enquiryFields.map(([key, label, max]) => (
              <label key={key}>
                {label}
                {max === 5000 ? (
                  <textarea
                    value={value[key]}
                    required={key === "project_description"}
                    maxLength={max}
                    onChange={(e) =>
                      setValue({ ...value, [key]: e.target.value })
                    }
                  />
                ) : (
                  <input
                    value={value[key]}
                    type={key === "email" ? "email" : "text"}
                    required={["full_name", "email"].includes(key)}
                    maxLength={max}
                    onChange={(e) =>
                      setValue({ ...value, [key]: e.target.value })
                    }
                  />
                )}
              </label>
            ))}
          </div>
          <div className="admin-actions">
            <button
              className="primary"
              disabled={busy || (!dirty && !!initial)}
            >
              {busy ? "Saving…" : "Save enquiry"}
            </button>
            {initial && (
              <button type="button" className="danger" onClick={handleDelete}>
                Delete enquiry
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </>
  );
}
export function EnquiryDetail({ id }: { id: string }) {
  const load = useCallback(() => contacts.get(id), [id]);
  const { data, error, loading, reload } = useResource(load);
  return (
    <>
      <Notice error={error} />
      {error && <button onClick={reload}>Retry</button>}
      {loading ? <Loading /> : data && <Editor initial={data} />}
    </>
  );
}
export function NewEnquiry() {
  return <Editor />;
}
