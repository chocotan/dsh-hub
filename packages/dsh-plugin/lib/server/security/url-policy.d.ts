export interface UrlPolicyOptions {
    /** DSH webServer's own listening origin (blocked to prevent self-loop DoS). */
    selfOrigin?: string | null;
    /** Opt-in escape hatch from cordis.yml for private HTTP enterprise registries. */
    allowInsecurePrivateRegistry?: boolean;
}
export type UrlValidationResult = {
    ok: true;
    url: string;
} | {
    ok: false;
    error: string;
};
/**
 * Validates a registry or external catalog URL against SSRF rules while
 * supporting local development (`http://127.0.0.1:8787`, `http://localhost:8787`)
 * and public HTTPS registries.
 */
export declare function validateRegistryUrl(raw: string, options?: UrlPolicyOptions): UrlValidationResult;
//# sourceMappingURL=url-policy.d.ts.map