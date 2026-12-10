export interface BillingProvider {
  createCheckout(input: { companyId: string; planReference: string; returnUrl: URL }): Promise<URL>;
}

export interface VideoProvider {
  issuePlayback(input: { companyId: string; providerAssetId: string; expiresInSeconds: number }): Promise<URL>;
}

export interface TransactionalEmailProvider {
  send(input: { recipient: string; subject: string; text: string; idempotencyKey: string }): Promise<void>;
}

export interface ContentDraftProvider {
  draft(input: { sourceText: string; locale: string; purpose: "script" | "assessment" }): Promise<{draft: string}>;
}
