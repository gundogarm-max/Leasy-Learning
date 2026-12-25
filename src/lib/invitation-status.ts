export type DeliveryJob = { status: "pending" | "sent" | "cancelled" | "failed"; attempts: number; lease_until: string | null };
export function invitationStatus(invite: { status: string; expires_at: string }, job: DeliveryJob | undefined, now = Date.now()) {
  if (invite.status === "accepted") return "Accepted";
  if (invite.status === "revoked") return "Revoked";
  if (Date.parse(invite.expires_at) <= now) return "Expired";
  if (!job) return "Delivery unknown";
  if (job.status === "sent") return "Sent";
  if (job.status === "failed") return "Failed";
  if (job.status === "cancelled") return "Cancelled";
  if (job.lease_until && Date.parse(job.lease_until) > now) return "Sending";
  return job.attempts ? "Retry needed" : "Pending";
}
