// app/profile/page.tsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-helpers";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const inputStyle = {
  width: "100%",
  padding: 12,
  fontSize: 16,
  border: "1px solid #999",
  borderRadius: 4,
  marginTop: 6,
};

export default async function ProfilePage({
  searchParams,
}: {
  searchParams?: { reason?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const userId = user.id;
  const profile = await prisma.profile.findUnique({ where: { userId } });

  // Saves the business profile (Profile model: trade + experience required).
  async function saveBusinessProfile(formData: FormData) {
    "use server";
    const trade = String(formData.get("trade") ?? "").trim();
    const experience = Number(formData.get("experience"));
    const bio = String(formData.get("bio") ?? "").trim() || null;
    if (!trade || !Number.isInteger(experience) || experience < 0) {
      redirect("/profile?reason=business-profile");
    }
    await prisma.profile.upsert({
      where: { userId },
      create: { userId, trade, experience, bio },
      update: { trade, experience, bio },
    });
    redirect("/jobs");
  }

  return (
    <main style={{ width: "100%", maxWidth: 500, margin: "0 auto", padding: "40px 20px" }}>
      <h1 style={{ marginBottom: 20 }}>Profile</h1>

      {searchParams?.reason === "business-profile" && (
        <p style={{ marginBottom: 20, padding: 12, background: "#fff7e6", border: "1px solid #f0c36d", borderRadius: 4 }}>
          Please complete your business profile to view jobs.
        </p>
      )}

      <h2 style={{ marginBottom: 12 }}>Business profile</h2>
      <form action={saveBusinessProfile} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <label>
          Trade
          <input name="trade" required defaultValue={profile?.trade ?? ""} placeholder="e.g. Plumber, Electrician, Joiner" style={inputStyle} />
        </label>
        <label>
          Years of experience
          <input name="experience" type="number" min={0} step={1} required defaultValue={profile?.experience ?? ""} style={inputStyle} />
        </label>
        <label>
          About your business (optional)
          <textarea name="bio" rows={4} defaultValue={profile?.bio ?? ""} style={inputStyle} />
        </label>
        <button type="submit" style={{ padding: 14, fontSize: 16, background: "black", color: "white", border: "none", borderRadius: 4 }}>
          Save business profile
        </button>
      </form>
    </main>
  );
}
