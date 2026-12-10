export const GOOGLE_AUTHORITY = "https://accounts.google.com";

export const GOOGLE_CLIENT_ID =
  "376693674625-7bk9s8b55hk5rl47sku769ecg78vdaja.apps.googleusercontent.com";

// Google's token endpoint requires the secret of a "Web application" client, even with PKCE. In a
// browser app the secret cannot stay hidden, so it is public by design.
export const GOOGLE_CLIENT_SECRET = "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";

export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

export const GOOGLE_SCOPES = ["openid", "email", "profile", GOOGLE_DRIVE_SCOPE];
