const isProd = process.env.NODE_ENV === "production";

// secure: in production the cookie is sent over HTTPS only.
// sameSite lax: when app and api are subdomains of one domain (app.orvionexchange.com / api.orvionexchange.com)
// they count as "same-site" and the cookie works.
export const refreshCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

const { maxAge: _maxAge, ...clearOptions } = refreshCookieOptions;
export const clearRefreshCookieOptions = clearOptions;