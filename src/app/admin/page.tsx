import { AdminClient } from "@/components/AdminClient";
import {
  LOCAL_MOCK_ADMIN_PASSWORD,
  isAdminSampleMode,
} from "@/lib/admin";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return (
    <main className="admin-page">
      <AdminClient
        sampleMode={isAdminSampleMode()}
        mockPassword={LOCAL_MOCK_ADMIN_PASSWORD}
      />
    </main>
  );
}
