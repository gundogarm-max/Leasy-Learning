export const dashboardRoutes = {
  admin: { title: "Platform administration", pages: {
    companies: "Companies", users: "Internal users", sales: "Sales", content: "Content", settings: "Settings", "audit-logs": "Audit logs",
  }},
  sales: { title: "Sales workspace", pages: {
    leads: "Client onboarding", clients: "Client accounts", proposals: "Proposals", commissions: "Commissions",
  }},
  manage: { title: "Company management", pages: {
    company: "Company", regions: "Regions", properties: "Properties", employees: "Employees", training: "Training", reports: "Reports", billing: "Billing", settings: "Settings",
  }},
  learn: { title: "My learning", pages: {
    library: "Training library", assigned: "Assigned training", progress: "My progress", certificates: "Certificates", profile: "My profile",
  }},
} as const;

export type Surface = keyof typeof dashboardRoutes;
