import { api } from "./client";
import type { Enquiry, EnquiryInput, Page } from "./types";
export const contacts = {
  list: (page = 1, search = "", pageSize = 20) =>
    api<Page<Enquiry>>(
      `/admin/enquiries?${new URLSearchParams({ page: String(page), page_size: String(pageSize), search })}`,
    ),
  get: (id: string) => api<Enquiry>(`/admin/enquiries/${id}`),
  create: (input: EnquiryInput) =>
    api<Enquiry>("/admin/enquiries", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: string, input: Partial<EnquiryInput>) =>
    api<Enquiry>(`/admin/enquiries/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: string) =>
    api<{ message: string }>(`/admin/enquiries/${id}`, { method: "DELETE" }),
};
