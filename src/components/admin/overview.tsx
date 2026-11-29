"use client";
import Link from "next/link";
import { contacts } from "@/lib/api/contacts";
import { useResource, Loading, Notice } from "./shared";
const load = () => contacts.list(1, "", 5);
export function Overview() {
  const { data, error, loading, reload } = useResource(load);
  return (
    <>
      <p className="admin-eyebrow">Dashboard</p>
      <h1>Website overview</h1>
      <p>Manage your public presence and new conversations.</p>
      <Notice error={error} />
      {error && <button onClick={reload}>Retry</button>}
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="admin-stats">
              <section className="admin-card">
                <h2>Total enquiries</h2>
                <strong className="admin-number">{data.total}</strong>
                <Link href="/admin/enquiries">Manage enquiries</Link>
              </section>
              <section className="admin-card">
                <h2>Website settings</h2>
                <p>
                  Keep your contact information and search previews current.
                </p>
                <Link href="/admin/settings">Manage website</Link>
              </section>
            </div>
            <section className="admin-card">
              <h2>Recent enquiries</h2>
              {!data.items.length && <p>No enquiries yet.</p>}
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Service</th>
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
                        <td>{item.service_interest || "—"}</td>
                        <td>
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td>
                          <Link href={`/admin/enquiries/${item.id}`}>
                            View enquiry
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )
      )}
    </>
  );
}
