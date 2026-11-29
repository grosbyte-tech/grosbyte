import { api } from "./client";
import type { Admin } from "./types";
export const auth = {
  login: (email: string, password: string) =>
    api<{ admin: Admin; expires_at: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => api<Admin>("/auth/me"),
  logout: () => api<{ message: string }>("/auth/logout", { method: "POST" }),
};
