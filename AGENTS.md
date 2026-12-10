# Leasy Learning repository instructions

Read [the documentation index](docs/README.md), the [business rules](docs/BUSINESS_RULES.md), the [security model](docs/SECURITY_MODEL.md), the [decision log](docs/DECISION_LOG.md), and the current phase acceptance report before implementing changes. Resolve approved requirements using the eight-phase roadmap. Work within the approved phase and stop for approval before starting the next one.

Keep tenant and property authorization in PostgreSQL and server services. Add forward migrations for schema changes and test isolation against fictional tenants. Preserve historical records. Keep provider credentials server-only and production data out of fixtures. Use actual product routes and distinguish verified results from pending provider checks.
