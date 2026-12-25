import { describe, expect, it } from "vitest";
import { invitationEmail } from "./invitation-email";

describe("Leasy branded invitation", () => {
  it("uses a token-free public logo URL and preserves the invitation link", () => {
    const link = "https://leasy.example/accept-invitation?id=example&token=fictional";
    const email = invitationEmail({link, company: "Fictional & Co", role: "employee"});
    expect(email.html).toContain('src="https://leasy.example/brand/leasy-email.png"');
    expect(email.html).toContain('alt="Leasy Learning"');
    expect(email.html).toContain("Fictional &amp; Co");
    expect(email.html).toContain('href="https://leasy.example/accept-invitation?id=example&amp;token=fictional"');
    expect(email.text).toContain(link);
  });
});
