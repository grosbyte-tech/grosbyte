export const adminNavigation: readonly {
  group: string;
  items: readonly (readonly [string, string])[];
}[] = [
  {
    group: "Content Management",
    items: [
      ["Blogs", "/admin/blogs"],
      ["Categories", "/admin/categories"],
      ["Security", "/admin/security"],
    ],
  },
  { group: "Dashboard", items: [["Overview", "/admin"]] },
  {
    group: "Website Management",
    items: [
      ["General Settings", "/admin/settings"],
      ["SEO Management", "/admin/settings/seo"],
      ["Page SEO", "/admin/settings/seo/pages"],
      ["Media Library", "/admin/media"],
    ],
  },
  {
    group: "Business Management",
    items: [["Contact Enquiries", "/admin/enquiries"]],
  },
] as const;
export const generalFields = [
  ["website_name", "Website name", 150],
  ["company_name", "Company name", 200],
  ["site_description", "Website description", 500],
  ["contact_email", "Contact email", 255],
  ["contact_phone", "Phone number", 40],
  ["whatsapp_number", "WhatsApp number", 40],
  ["business_address", "Business address", 500],
  ["facebook_url", "Facebook", 2048],
  ["instagram_url", "Instagram", 2048],
  ["linkedin_url", "LinkedIn", 2048],
  ["youtube_url", "YouTube", 2048],
  ["github_url", "GitHub", 2048],
] as const;
export const seoFields = [
  ["site_title", "Default site title", 200],
  ["title_template", "Title template", 200],
  ["meta_description", "Meta description", 500],
  ["canonical_site_url", "Canonical site URL", 2048],
  ["default_og_title", "Default Open Graph title", 200],
  ["default_og_description", "Default Open Graph description", 500],
  ["default_locale", "Default locale", 20],
] as const;
export const pageFields = [
  ["title", "SEO title", 200],
  ["meta_description", "Meta description", 500],
  ["canonical_url", "Canonical URL", 2048],
  ["og_title", "Open Graph title", 200],
  ["og_description", "Open Graph description", 500],
] as const;
export const enquiryFields = [
  ["full_name", "Full name", 150],
  ["email", "Email", 255],
  ["phone", "Phone", 40],
  ["company_name", "Company", 200],
  ["service_interest", "Service interest", 150],
  ["estimated_budget", "Estimated budget", 100],
  ["project_description", "Project description", 5000],
  ["admin_notes", "Private admin notes", 5000],
] as const;
