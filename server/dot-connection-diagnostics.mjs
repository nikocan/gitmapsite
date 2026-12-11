// Diagnosis only. The caller decides whether an operation is safe to retry.
export function diagnoseConnection({
  status, requiredScopes = [], grantedScopes = [], accountMatches = true,
  expired = false, connected = false
} = {}) {
  if (!accountMatches) return { code: "account_mismatch", action: "user_reconnect", automatic: false };
  if (expired || status === 401) return { code: "expired_or_unauthorized", action: "refresh_or_reconnect", automatic: false };
  if (!connected) return { code: "not_connected", action: "user_connect", automatic: false };

  const missing = requiredScopes.filter(scope => !grantedScopes.includes(scope));
  if (missing.length) return { code: "permission_missing", action: "user_consent", missing, automatic: false };
  if (status === 403) return { code: "forbidden", action: "check_access", automatic: false };
  if (status === 429 || (status >= 500 && status <= 599)) {
    return { code: "temporary_failure", action: "bounded_retry", automatic: true };
  }
  if (status !== undefined && !(status >= 200 && status < 300)) {
    return { code: "unexpected_response", action: "check_provider", automatic: false };
  }
  return { code: "healthy", action: "none", automatic: false };
}
