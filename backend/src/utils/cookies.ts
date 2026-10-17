const isProd = process.env.NODE_ENV === "production";

// secure: production mein cookie sirf HTTPS par jati hai.
// sameSite lax: app aur api ek hi domain ke subdomains hon (app.orvionexchange.com / api.orvionexchange.com)
// to ye "same-site" hain aur cookie sahi chalti hai.
export const refreshCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

const { maxAge: _maxAge, ...clearOptions } = refreshCookieOptions;
export const clearRefreshCookieOptions = clearOptions;