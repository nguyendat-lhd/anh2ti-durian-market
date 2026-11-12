import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { isAdminAuthenticated } from "@/lib/community/admin-auth";
import { loadAdminCommunitySnapshot } from "@/lib/community/storage";
import { getNotificationSettings } from "@/lib/community/notifications";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quản Trị Bản Tin & Khách Nhận Tin | Anh 2 Tí",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const authed = await isAdminAuthenticated();

  if (!authed) {
    return (
      <>
        <Header />
        <AdminLoginForm />
        <Footer />
      </>
    );
  }

  const [{ feedback, subscriptions }, notificationSettings] = await Promise.all(
    [loadAdminCommunitySnapshot(), getNotificationSettings()]
  );

  return (
    <>
      <Header />
      <AdminDashboardClient
        feedback={feedback}
        subscriptions={subscriptions}
        initialSettings={notificationSettings}
      />
      <Footer />
    </>
  );
}

