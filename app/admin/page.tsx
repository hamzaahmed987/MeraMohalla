import { redirect } from "next/navigation";

// Old route kept as a redirect; the dashboard lives at /admin-panel (Vizara style).
export default function AdminRedirectPage() {
  redirect("/admin-panel");
}
