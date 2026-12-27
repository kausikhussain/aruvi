import { SubpageLayout } from "@/components/SubpageLayout";
import { AdminConsoleClient } from "@/components/AdminConsoleClient";
import { isAdminConfigured } from "@/lib/server/adminAuth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Operations Admin",
  description: "Authenticated storefront product publication and order console.",
};

export default function AdminPage() {
  const configured = isAdminConfigured();
  return (
    <SubpageLayout eyebrow="Operations" title="Storefront Admin Console">
      <AdminConsoleClient configured={configured} />
    </SubpageLayout>
  );
}
