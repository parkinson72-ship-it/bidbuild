import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

const ADMIN_EMAIL = "admin@bid-build.co.uk";

export type JobAccess =
  | { status: "anonymous" }
  | { status: "no-profile"; userId: string }
  | { status: "allowed"; userId: string };

/**
 * Decides whether the current visitor may browse jobs.
 * "Business profile completed" = the user has a Profile row with a non-empty
 * trade and a valid (>= 0) years-of-experience value — the two required fields
 * of the Profile model in prisma/schema.prisma. Admins are always allowed.
 */
export async function getJobAccess(): Promise<JobAccess> {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return { status: "anonymous" };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      role: true,
      profile: { select: { trade: true, experience: true } },
    },
  });
  if (!user) return { status: "anonymous" };

  const isAdmin =
    user.role === "admin" || user.email.toLowerCase() === ADMIN_EMAIL;
  if (isAdmin) return { status: "allowed", userId };

  const p = user.profile;
  const complete = !!p && p.trade.trim().length > 0 && p.experience >= 0;
  return complete ? { status: "allowed", userId } : { status: "no-profile", userId };
}

export const REGISTER_FOR_JOBS_URL = "/register?reason=jobs";
export const COMPLETE_PROFILE_URL = "/profile?reason=business-profile";

/** Use in job pages: redirects anyone not allowed to browse jobs. */
export async function requireJobAccess(
  options: { allowOwnerOfJobId?: string } = {}
): Promise<string> {
  const access = await getJobAccess();
  if (access.status === "anonymous") redirect(REGISTER_FOR_JOBS_URL);
  if (access.status === "allowed") return access.userId;

  // Customers may always view jobs they posted themselves.
  if (options.allowOwnerOfJobId) {
    const own = await prisma.job.findFirst({
      where: { id: options.allowOwnerOfJobId, userId: access.userId },
      select: { id: true },
    });
    if (own) return access.userId;
  }
  redirect(COMPLETE_PROFILE_URL);
}
