"use client";
import { createContext, useContext } from "react";
import type { PublicSettings } from "@/lib/api/types";
const WebsiteContext = createContext<PublicSettings | null>(null);
export function WebsiteProvider({
  value,
  children,
}: {
  value: PublicSettings | null;
  children: React.ReactNode;
}) {
  return (
    <WebsiteContext.Provider value={value}>{children}</WebsiteContext.Provider>
  );
}
export function useWebsite() {
  return useContext(WebsiteContext);
}
