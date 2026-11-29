import { api } from "./client";
import type { Settings, SettingsInput, PageSeo, PageSeoInput } from "./types";
export const settings = {
  get: () => api<Settings>("/admin/settings"),
  update: (input: Partial<SettingsInput>) =>
    api<Settings>("/admin/settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  pages: () => api<PageSeo[]>("/admin/seo/pages"),
  savePage: (key: string, input: PageSeoInput) =>
    api<PageSeo>(`/admin/seo/pages/${key}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  resetPage: (key: string) =>
    api<{ message: string }>(`/admin/seo/pages/${key}`, { method: "DELETE" }),
};
