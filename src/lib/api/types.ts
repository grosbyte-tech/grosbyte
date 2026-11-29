export interface Admin {
  id: string;
  email: string;
  is_active: boolean;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
export interface Enquiry {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  company_name: string;
  service_interest: string;
  project_description: string;
  estimated_budget: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
}
export type EnquiryInput = Omit<Enquiry, "id" | "created_at" | "updated_at">;
export interface Media {
  id: string;
  public_id: string;
  secure_url: string;
  resource_type: string;
  mime_type: string;
  format: string;
  width: number;
  height: number;
  file_size: number;
  alt_text: string;
  created_at: string;
}
export interface Settings {
  website_name: string;
  company_name: string;
  site_description: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  business_address: string;
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  youtube_url: string;
  github_url: string;
  site_title: string;
  title_template: string;
  meta_description: string;
  canonical_site_url: string;
  default_og_title: string;
  default_og_description: string;
  twitter_card: "summary" | "summary_large_image";
  default_locale: string;
  robots_index: boolean;
  robots_follow: boolean;
  default_og_image_id: string | null;
  favicon_id: string | null;
  logo_id: string | null;
  updated_at: string;
}
export type SettingsInput = Omit<Settings, "updated_at">;
export type PublicSettings = Omit<
  SettingsInput,
  "default_og_image_id" | "favicon_id" | "logo_id"
> & { default_og_image_url: string; favicon_url: string; logo_url: string };
export interface PageSeoInput {
  title: string;
  meta_description: string;
  canonical_url: string;
  og_title: string;
  og_description: string;
  og_image_id: string | null;
  robots_index: boolean | null;
  robots_follow: boolean | null;
}
export interface PageSeo extends PageSeoInput {
  page_key: string;
  path: string;
  updated_at?: string;
}
export interface ResolvedSeo {
  page_key: string;
  path: string;
  title: string;
  meta_description: string;
  canonical_url: string;
  og_title: string;
  og_description: string;
  og_image_url: string;
  robots_index: boolean;
  robots_follow: boolean;
  twitter_card: "summary" | "summary_large_image";
  locale: string;
}
