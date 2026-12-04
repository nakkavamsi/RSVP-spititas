import { AdminClient } from "@/components/AdminClient";
import { isAdminConfigured } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return (
    <main className="admin-page">
      <AdminClient adminConfigured={isAdminConfigured()} />
    </main>
  );
}
