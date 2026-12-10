import { redirect } from "next/navigation";
import { tenantContext } from "@/lib/context";

export default async function TenantHome({ params }: { params: Promise<{ companySlug: string }> }) {
  const { companySlug } = await params;
  const { grants, regionScope } = await tenantContext(companySlug);
  redirect((regionScope || grants.some((grant) => grant.role !== "employee") ? "/manage" : "/learn") + "?company=" + encodeURIComponent(companySlug));
}
