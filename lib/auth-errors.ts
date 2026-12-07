// Sign in and sign up failures reach the login form as a stable code the
// screen translates (en, ar, ja), never as raw Supabase text. Raw text was
// English only and could reveal whether an address already has an account.

export const AUTH_ERROR_CODES = [
  "rateLimited",
  "notConfigured",
  "passwordShort",
  "invalidCredentials",
  "emailNotConfirmed",
  "signUpFailed",
  "weakPassword",
  "invalidEmail",
  "signUpDisabled",
  "passwordMismatch",
  "resetExpired",
  "samePassword",
  "currentPasswordWrong",
  "sessionExpired",
  "unknown",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export type AuthState = { error?: string; code?: AuthErrorCode; sent?: boolean; saved?: boolean; othersKept?: boolean } | undefined;

// English fallback text, used when a client cannot translate the code.
const FALLBACK: Record<AuthErrorCode, string> = {
  rateLimited: "Too many attempts. Please wait a few minutes and try again.",
  notConfigured: "Sign in is not set up on this server yet.",
  passwordShort: "Password must be at least 8 characters.",
  invalidCredentials: "Email or password is incorrect.",
  emailNotConfirmed: "Please confirm your email first, then sign in.",
  signUpFailed: "We could not create that account. If you already have one, sign in instead.",
  weakPassword: "Please choose a stronger password.",
  invalidEmail: "Please enter a valid email address.",
  signUpDisabled: "New sign ups are closed right now.",
  passwordMismatch: "The two passwords do not match.",
  resetExpired: "Your reset link has expired. Please request a new one.",
  samePassword: "Please choose a password different from your current one.",
  currentPasswordWrong: "Your current password is incorrect.",
  sessionExpired: "Your session has expired. Please sign in again.",
  unknown: "Something went wrong. Please try again.",
};

export function authFail(code: AuthErrorCode): { error: string; code: AuthErrorCode } {
  return { error: FALLBACK[code], code };
}

type SupabaseLikeError = { code?: string | null; status?: number | null; message?: string | null };

// Supabase Auth sets error.code on current servers; older servers only send
// a message, so a few well known messages are matched as a fallback.
export function authErrorCode(err: SupabaseLikeError, mode: "in" | "up" | "reset" | "change"): AuthErrorCode {
  const code = String(err.code ?? "");
  const msg = String(err.message ?? "").toLowerCase();
  switch (code) {
    case "invalid_credentials": return "invalidCredentials";
    case "email_not_confirmed": return "emailNotConfirmed";
    case "user_already_exists":
    case "email_exists":
    case "identity_already_exists": return mode === "up" ? "signUpFailed" : "invalidCredentials";
    case "weak_password": return "weakPassword";
    case "same_password": return "samePassword";
    case "session_not_found":
    case "session_expired":
    case "otp_expired":
    case "flow_state_expired": return mode === "reset" ? "resetExpired" : mode === "change" ? "sessionExpired" : "unknown";
    case "email_address_invalid":
    case "email_address_not_authorized": return "invalidEmail";
    case "signup_disabled":
    case "email_provider_disabled": return "signUpDisabled";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit": return "rateLimited";
  }
  if (err.status === 429) return "rateLimited";
  if (msg.includes("invalid login credentials")) return "invalidCredentials";
  if (msg.includes("email not confirmed")) return "emailNotConfirmed";
  if (msg.includes("already registered") || msg.includes("already exists")) return mode === "up" ? "signUpFailed" : "invalidCredentials";
  return mode === "up" ? "signUpFailed" : "unknown";
}

export function isAuthErrorCode(v: unknown): v is AuthErrorCode {
  return typeof v === "string" && (AUTH_ERROR_CODES as readonly string[]).includes(v);
}
