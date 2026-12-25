import {describe,expect,it} from "vitest";
import {invitationEmail} from "../../src/lib/invitation-email";

describe("branded invitation email",()=>{
  it("renders escaped details and a linked call to action with a plain text fallback",()=>{
    const email = invitationEmail({link:"https://example.invalid/accept?id=1&token=test",company:"Example <script>",property:"A & B",role:"property_manager"});
    expect(email.html).toContain("Example &lt;script&gt;");
    expect(email.html).toContain("A &amp; B");
    expect(email.html).toContain("id=1&amp;token=test");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("Accept invitation");
    expect(email.text).toContain("Property manager · A & B");
    expect(email.text).toContain("https://example.invalid/accept?id=1&token=test");
  });
});
