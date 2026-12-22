# DevTrack Backend Authentication & Security Review

## Executive Summary
DevTrack implements several good security practices (bcrypt hashing, JWT, rate limiting, Helmet, Zod validation) but has critical architecture issues around token storage, error handling, and production readiness.

---

## ⛔ CRITICAL VULNERABILITIES

### 1. JWT Token Stored in localStorage (XSS Risk)
**Location:** `client/src/services/api.js` line 13, `client/src/context/AuthContext.jsx`

**Problem:** `localStorage.getItem("devtrack_token")` exposes tokens to Cross-Site Scripting attacks. Any script running on the page can steal the token and impersonate the user.

**Impact:** Full account takeover via XSS — attacker reads `localStorage`, extracts JWT, makes authenticated requests.

**Fix:** Use `httpOnly` secure cookies set via `Set-Cookie` header. Server should issue JWT via `res.cookie("token", jwt, { httpOnly: true, secure: true, sameSite: "strict", maxAge: 3600000 })`. Client reads from `document.cookie` only.

**Severity:** CRITICAL — enables complete session hijacking

---

### 2. Error Handler Leaks Raw Error Messages
**Location:** `server/src/middleware/errorMiddleware.js` line 19

**Problem:** `res.status(statusCode).json({... message: statusCode === 500 ? "Internal server error" : error.message })` returns raw `error.message` to the client.

**Impact:** 
- Stack traces, database connection strings, or internal implementation details exposed
- Helps attackers map the system architecture
- May leak `process.env` values if errors contain them

**Fix:** Generic error messages in production; log full details server-side only. Consider using `process.env.NODE_ENV` to differentiate:

```javascript
const isDevelopment = process.env.NODE_ENV !== "production";
res.status(statusCode).json({
  success: false,
  message: isDevelopment ? error.message : "Internal server error",
});
```

**Severity:** HIGH — information disclosure

---

### 3. Missing `NODE_ENV` Configuration
**Location:** `server/src/app.js`, environment-dependent behavior

**Problem:** `helmet()`, `cors()`, rate limiting, and error handling don't check `process.env.NODE_ENV`. Helmet and CORS may be overly permissive; error messages always detailed.

**Fix:** Set `NODE_ENV=production` in production and conditionally apply configurations.

---

### 4. JWT Secret Without Rotation
**Location:** `server/src/controllers/authController.js` line 7, `authMiddleware.js` line 17

**Problem:** `jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, ...)` — if `JWT_SECRET` is compromised, all existing tokens remain valid until expiry (1 hour). No token rotation or blacklist mechanism.

**Fix:** 
- Use a strong, randomly generated secret (≥256 bits)
- Implement token revocation (redis blacklist for logout)
- Shorten expiry + add refresh token flow
- Rotate secret periodically

**Severity:** MEDIUM — compromised secret affects all past/future tokens until expiry

---

### 5. Register + Login Rate Limiting on Same Endpoint
**Location:** `server/src/routes/authRoutes.js` lines 14-23

**Problem:** Rate limiter (`authLimiter`) applies to both `/register` and `/login`, but with identical limits (10 attempts/15min). An attacker can:
- Exhaust the 10-attempt quota with failed register attempts
- Then launch brute-force login attacks after register quota is used

**Fix:** Separate rate limiters with different thresholds, or increase login limiter severity:

```javascript
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,  // stricter for login
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Try again later." },
});
```

**Severity:** MEDIUM — facilitates brute-force attacks

---

### 6. No Password Complexity Enforcement
**Location:** `server/src/validators/authValidator.js` lines 17-20, 23-30

**Problem:** Zod schemas enforce min/max length only:
- Register: `min(8), max(72)` — no requirement for uppercase, numbers, symbols
- Login: `min(1), max(72)` — essentially no validation

**Impact:** Users may choose weak passwords (e.g., "12345678"); no protection against password spraying.

**Fix:** Add complexity requirements via Zod or client-side enforcement:

```javascript
password: z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .max(72)
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^a-zA-Z0-9]/, "Password must contain at least one special character");
```

**Severity:** MEDIUM — weak password policy

---

### 7. CORS Without `credentials` Configuration
**Location:** `server/src/app.js` lines 16-20

**Problem:** `cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" })` — `credentials: true` is not set. If cookies are used for auth, this would be required. Currently paired with JWT in localStorage, so it's less critical but should be explicit.

**Fix:** Add `credentials: true` if using cookies, or leave omitted (current behavior is acceptable for JWT in headers).

**Severity:** LOW — misconfiguration if cookies are later added

---

### 8. Helmet Missing CSP (Content Security Policy)
**Location:** `server/src/app.js` line 14

**Problem:** `app.use(helmet())` applies default Helmet middleware, but without `helmet.contentSecurityPolicy()`, there's no CSP. This leaves the client vulnerable to XSS data injection attacks.

**Fix:** Add CSP header, especially if moving to cookie-based auth:

```javascript
app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],  // relax only if needed
      connectSrc: ["'self'", process.env.CLIENT_URL || "http://localhost:5000"],
      frameSrc: ["'self'"],
    },
  })
);
```

**Severity:** MEDIUM — XSS attack surface

---

## ✅ STRENGTHS (What's Working Well)

| Feature | Implementation | Status |
|---------|---------------|--------|
| **Password hashing** | `bcrypt.hash(password, 12)` | ✅ Good — 12 rounds is strong |
| **JWT signing** | `jwt.sign({ sub: userId }, JWT_SECRET)` | ✅ Standard pattern |
| **Route protection** | `protect` middleware with `jwt.verify` | ✅ Correct implementation |
| **Input validation** | Zod schemas (`registerSchema`, `loginSchema`) | ✅ Comprehensive |
| **Rate limiting** | `express-rate-limit` on auth routes | ✅ Present |
| **Helmet headers** | `app.use(helmet())` | ✅ Present |
| **CORS configuration** | Origin from env var | ✅ Configurable |
| **Error response format** | Consistent `{ success, message }` structure | ✅ Good |
| **Database indexing** | Compound indexes on `owner + updatedAt`/`project` | ✅ Performance-aware |

---

## 📋 RECOMMENDATIONS (Priority Order)

### P0 (Immediate — Fix Before Production)
1. **Move auth to httpOnly cookies** — eliminates XSS token theft
2. **Sanitize error messages** — prevent information disclosure
3. **Add `NODE_ENV` check** — conditionally hide details

### P1 (High Priority — Within 1 Sprint)
4. **Add refresh token flow** — short-lived access tokens + refresh
5. **Strengthen password requirements** — Zod complexity rules
6. **Separate rate limiters** — register vs. login with different thresholds

### P2 (Medium Priority — Next Iteration)
7. **Add CSP header** — reduce XSS surface
8. **Token rotation/revocation** — blacklist on logout
9. **Audit dependencies** — `npm audit` or `yarn audit`

### P3 (Low Priority — Polish)
10. **Add `credentials` to CORS** — explicit if cookies added later
11. **Upgrade bcrypt rounds** — if workload permits (12 is already strong)

---

## 🔐 Suggested Authentication Flow (P0 Fix)

```
1. Client: POST /api/auth/login → { email, password }
2. Server: Validate → bcrypt compare → jwt.sign({ sub: userId }, secret, { expiresIn: "15m" })
3. Server: res.cookie("auth_token", jwt, { httpOnly: true, secure: true, sameSite: "strict", maxAge: 900000 })
4. Server: res.json({ success: true, user: { id, name, email, role } }) — NO token in JSON body
5. Client: On successful login, token auto-stored in httpOnly cookie (invisible to JS)
6. Client: All subsequent requests auto-send cookie via browser
7. Server: authMiddleware reads req.cookies.token (or req.headers.authorization if fallback needed)
8. Client: On logout, POST /api/auth/logout → server clears cookie via res.clearCookie("auth_token")
```

---

## 📊 Security Score: 65/100

- **Strengths:** 25/40 — Good foundation (hashing, validation, rate limiting, Helmet)
- **Critical gaps:** 20/25 — Token storage, error leaking, NODE_ENV
- **Missing:** 20/35 — Refresh tokens, CSP, password complexity, token rotation

The code shows care and follows modern patterns, but the localStorage token storage and un sanitized error handler are showstoppers for production deployment.