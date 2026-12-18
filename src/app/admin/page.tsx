import { AdminView } from "@/components/admin-view";
import { MemberShell } from "@/components/member-shell";

export default function AdminPage() {
  return (
    <MemberShell>
      <AdminView />
    </MemberShell>
  );
}
