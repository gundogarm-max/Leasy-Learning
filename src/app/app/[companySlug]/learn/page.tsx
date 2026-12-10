import { Shell, Panel } from "@/components/shell";
import { tenantContext } from "@/lib/context";

export default async function Learn({ params }: { params: Promise<{ companySlug: string }> }) {
  const { companySlug } = await params;
  const { company } = await tenantContext(companySlug);
  return <Shell scope={company.name} title="My learning" links={[{ label: "My learning", href: "/app/" + companySlug + "/learn" }]}>
    <Panel title="Your training"><p className="muted">There is no training available yet.</p></Panel>
  </Shell>;
}
