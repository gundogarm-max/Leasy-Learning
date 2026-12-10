import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const destinationCookie = "leasy-auth-destination";
const recoveryCookie = "leasy-password-recovery";

function options(path: string) {
  return { path, httpOnly: true, sameSite: "lax" as const, secure: process.env.APP_URL?.startsWith("https:") ?? false, maxAge: 900 };
}

export async function prepareAuthCallback(destination: string) {
  (await cookies()).set(destinationCookie,destination,options("/auth/callback"));
}

export async function consumeAuthDestination() {
  const store = await cookies();
  const destination = store.get(destinationCookie)?.value;
  store.set(destinationCookie,"",{...options("/auth/callback"),maxAge:0});
  return destination;
}

function recoveryProof(userId: string, expires: number) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createHmac("sha256",key).update("password-recovery:"+userId+":"+expires).digest();
}

export async function startPasswordRecovery(userId: string) {
  const expires = Date.now() + 900_000;
  const proof = recoveryProof(userId,expires);
  if (proof) (await cookies()).set(recoveryCookie,expires+"."+proof.toString("hex"),options("/reset-password"));
}

export async function canRecoverPassword(userId: string) {
  const value = (await cookies()).get(recoveryCookie)?.value ?? "";
  const match = /^(\d+)\.([a-f0-9]{64})$/.exec(value);
  if (!match || Number(match[1]) <= Date.now()) return false;
  const proof = recoveryProof(userId,Number(match[1]));
  return proof !== null && timingSafeEqual(proof,Buffer.from(match[2],"hex"));
}

export async function clearPasswordRecovery() {
  (await cookies()).set(recoveryCookie,"",{...options("/reset-password"),maxAge:0});
}
