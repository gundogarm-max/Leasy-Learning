import { describe, expect, it } from "vitest";
import { invitationStatus } from "../../src/lib/invitation-status";
const now = Date.parse("2026-12-24T18:00:00Z");
const invite = {status:"pending",expires_at:"2026-12-31T18:00:00Z"};
describe("invitation delivery status",()=>{
  it("does not confuse a saved record with delivery",()=>{
    expect(invitationStatus(invite,undefined,now)).toBe("Delivery unknown");
    expect(invitationStatus(invite,{status:"pending",attempts:0,lease_until:null},now)).toBe("Pending");
    expect(invitationStatus(invite,{status:"pending",attempts:1,lease_until:null},now)).toBe("Retry needed");
  });
  it("distinguishes provider acceptance, in-flight, and failure",()=>{
    expect(invitationStatus(invite,{status:"sent",attempts:1,lease_until:null},now)).toBe("Sent");
    expect(invitationStatus(invite,{status:"failed",attempts:1,lease_until:null},now)).toBe("Failed");
    expect(invitationStatus(invite,{status:"pending",attempts:1,lease_until:"2026-12-24T18:01:00Z"},now)).toBe("Sending");
  });
  it("prioritizes invitation lifecycle over delivery",()=>{
    const sent = {status:"sent" as const,attempts:1,lease_until:null};
    expect(invitationStatus({...invite,status:"accepted"},sent,now)).toBe("Accepted");
    expect(invitationStatus({...invite,status:"revoked"},sent,now)).toBe("Revoked");
    expect(invitationStatus({...invite,expires_at:"2026-12-23T18:00:00Z"},sent,now)).toBe("Expired");
  });
});
