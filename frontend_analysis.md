# DevTrack React Frontend Review

## Navigation & Routing

### App.jsx Routes
- `/login` → public
- `/register` → public
- All other routes (`/dashboard`, `/projects`, `/tasks`) wrapped in `ProtectedRoute`
- Catch-all `/*` → redirects to `/dashboard`

### ProtectedRoute.jsx
- Checks `isAuthenticated` from `AuthContext`
- If loading → shows skeleton spinner
- If not authenticated → redirects to `/login`
- If authenticated → renders `Outlet` for child routes

**Strengths:** Clear separation of public vs. authenticated routes; loading state handled.

**Weaknesses:** 
- No explicit `role` check — any authenticated user can access any route (no admin-only paths)
- Redirect from `/*` to `/dashboard` after login assumes user wants dashboard; could be jarring if they just registered

---

## Authentication Flow & State

### AuthContext (Context Provider)
**Session restore on load:**
1. Reads token from `localStorage.getItem("devtrack_token")`
2. If no token → sets `loading = false`, `user = null`
3. If token exists → `api.get("/auth/me")` to restore user state
4. On success → `setUser(response.data.user)`, `setLoading(false)`
5. On failure → removes token from localStorage, `setUser(null)`, `setLoading(false)`

**Login:**
1. `api.post("/auth/login", credentials)`
2. Stores JWT in `localStorage.setItem("devtrack_token", response.data.token)`
3. Sets `setUser(response.data.user)`

**Register:**
1. `api.post("/auth/register", userData)`
2. Stores JWT in `localStorage`
3. Sets `setUser(response.data.user)`

**Logout:**
1. `localStorage.removeItem("devtrack_token")`
2. `setUser(null)`

**Custom Hook `useAuth`:**
- Throws if used outside `AuthProvider`
- Returns `{ user, loading, register, login, logout, isAuthenticated: Boolean(user) }`

**Critical Issue — Token Storage in localStorage:**
- `AuthContext` line 14: `localStorage.getItem("devtrack_token")`
- `AuthContext` lines 39, 49: `localStorage.setItem("devtrack_token", response.data.token)`
- `Login.jsx` line 43: stores token after login
- `Register.jsx` line 82: stores token after register
- **Risk:** XSS can steal the token → full account takeover
- **Recommendation:** Move to `httpOnly` secure cookies (backend change required)

**Partial Fix — Missing confirmPassword in auth flow:**
- Register sends `{ name, email, password }` to API (line 79 of Register.jsx)
- Backend validates password via Zod schema (min 8, max 72)
- No client-side confirmation check sent to API (confirmPassword is local only)
- API handles password match validation server-side (Zod `loginSchema` doesn't include confirmPassword; `registerSchema` also doesn't)

---

## API Service Integration

### api.js (Axios Instance)
```javascript
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

// Interceptor attaches token
api.interceptors.request.use(config => {
  const token = localStorage.getItem("devtrack_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

**Strengths:**
- Centralized API config
- Automatic token attachment for authenticated requests
- Content-Type header set

**Weaknesses:**
- No response interceptor for standardized error handling
- `VITE_API_URL` defaults to localhost — no production URL guard
- No timeout configured
- No base path versioning (`/api/v1/`)

### projectService.js
- `getProjects(filters)` → GET `/projects` with params
- `getProject(id)` → GET `/projects/:id`
- `createProject(data)` → POST `/projects`
- `updateProject(id, data)` → PATCH `/projects/:id`
- `deleteProject(id)` → DELETE `/projects/:id`
- `getDashboardStats()` → GET `/projects/dashboard/stats`

### taskService.js
- `getTasks(filters)` → GET `/tasks` with params
- `getTask(id)` → GET `/tasks/:id`
- `createTask(data)` → POST `/tasks`
- `updateTask(id, data)` → PATCH `/tasks/:id`
- `deleteTask(id)` → DELETE `/tasks/:id`

**Strengths:**
- Consistent filtering params across both services
- Clear separation of project vs. task services

**Weaknesses:**
- No API versioning in base URLs
- Error handling only at call sites (no centralized catch)

---

## Page-by-Page Analysis

### Login.jsx
- Form state: `email`, `password`, `showPassword`, `error`, `submitting`
- `handleChange` clears error on every keystroke (good for inline validation)
- `handleSubmit`: validates fields, calls `login()`, navigates to dashboard on success
- **Error handling:** Shows generic message; could distinguish "invalid credentials" vs "server error"
- **Loading state:** Button shows "Signing in..." + disables on submit
- **Accessibility:** Password toggle has `aria-label`; form fields have labels
- **Missing:** Remember me / password reset link
- **Issue:** `handleChange` clears error on every keystroke — if user clears one field, error disappears before they've fixed it; should only clear on successful submit or when relevant field changes

### Register.jsx
- Form state: `name`, `email`, `password`, `confirmPassword`, `showPassword`, `showConfirmPassword`, `error`, `submitting`
- `handleChange` clears error on keystroke (same issue as Login)
- `handleSubmit`: comprehensive validation (name length 2-50, password min 8, max 72 bytes, password match)
- **Error handling:** Distinguishes Zod validation errors (array of `{ message }`) from generic server errors
- **Accessibility:** Password toggles for both password and confirmPassword with `aria-label`
- **Missing:** Email format validation is client-only (regex); server also validates via Zod
- **Issue:** `confirmPassword` is stored in formData but **not sent to API** — only `{ name, email, password }` is sent (line 79). Password match is checked client-side only. Backend Zod schema doesn't include confirmPassword field, so it only validates length (min 8, max 72), not match. This means client-side confirmation is the only guard.

### Dashboard.jsx
- State: `user`, `stats`, `recentProjects`, `loading`, `error`, `refreshKey`
- `useEffect` fetches dashboard stats on mount + on `refreshKey` change
- **Cancellation logic:** Uses `cancelled` flag in cleanup — prevents staleness if component unmounts mid-fetch
- **Metric cards:** 6 cards with status-specific icons/colors
- **Recent projects list:** Shows projects with status badges, updated dates, "View all" navigation
- **Loading/error states:** Skeleton placeholders during load; error banner with retry
- **Sidebar navigation:** Dashboard → Projects → Tasks; "Issues Coming soon"; disabled preference items
- **User display:** Avatar initials + name + role
- **Notification bell:** Present but no functionality (no WebSocket or API integration)
- **Issue:** `refreshKey` based reload depends on component re-render; if the API returns different data but `refreshKey` isn't triggered, UI won't update. The button increments `refreshKey` which triggers `useEffect` re-run — this works but is fragile.

### Projects.jsx
- State: `projects`, `loading`, `error`, `search`, `statusFilter`, `priorityFilter`, `modalOpen`, `editingProject`, `form`, `saving`, `formError`, `deletingId`
- `loadProjects`/`fetchProjects`: fetches with optional search/status/priority filters
- **Double fetch:** Both `useEffect` (line 83) and `loadProjects` callback (line 61) fetch on mount — redundant but not harmful (last one wins)
- **Filters:** Search input, status select (planning/active/on-hold/completed), priority select (low/medium/high)
- **Create/Edit modal:** Full form with title, description, status, priority, due date
- **Delete:** Confirmed delete with skeleton loading state
- **Error handling:** Banners at top; "Retry" buttons
- **Loading states:** Skeleton placeholders when loading; empty state with CTA
- **Accessibility:** Form inputs have labels, `aria-label` on search, modals have `role="dialog"`
- **Issue:** Modal close on overlay click (line 517-519) checks `event.target === event.currentTarget` — this works for backdrop clicks but NOT for Escape key. Should add `onKeyDown` handler for `Escape`.
- **Issue:** Project title input has `minLength={3}` and `maxLength={100}` — matches backend Zod, good.
- **Issue:** Due date input is `type="date"` — no server-side validation of format, but client-side picker is UX-friendly.
- **Issue:** Status/priority selects in modal use string values that must exactly match backend enum values (`"planning"`, `"active"`, `"on-hold"`, `"completed"` / `"low"`, `"medium"`, `"high"`). If user types manually or backend enum changes, mismatch could cause 400 error.

### Tasks.jsx
- State: `tasks`, `projects`, `loading`, `error`, `search`, `statusFilter`, `priorityFilter`, `projectFilter`, `modalOpen`, `editingTask`, `form`, `saving`, `formError`
- `loadTasks`/`fetchTasks`: fetches with search/status/priority/project filters
- **Projects fetch:** Separate `useEffect` (line 162) loads projects for the project filter select + task creation
- **`openCreateModal`:** Pre-fills `project: projects[0]?._id || ""` — auto-selects first project, or empty if none
- **`openEditModal`:** Handles both object and string `task.project` formats
- **Form validation:** Requires `form.project` selected; title minLength 3 (matches backend)
- **Due date parsing:** `formatDate` splits `YYYY-MM-DD` by hyphen and rebuilds via `new Date(year, month-1, day)` — **BUG**: `date.slice(0, 10).split("-").map(Number)` assumes ISO format `YYYY-MM-DDTHH:MM:SS`. If date is just `"2024-01-15"`, `.slice(0, 10)` returns `"2024-01-15"`, then `.split("-")` gives `["2024", "01", "15"]` — maps to `[2024, 1, 15]` — `new Date(2024, 1-15, 15)`? Wait: `month - 1` = `1 - 1` = `0`, so `new Date(2024, 0, 15)` = Jan 15 2024. That's correct actually. But if date has time portion, `.slice(0, 10)` truncates it. If date is in different format, this breaks.
- **`isOverdue` function:** Checks if due date < today AND status !== "done". Correctly returns `false` if no date or done.
- **Create Task modal:** Projects select shows all available projects; due date input `type="date"`; status/priority selects
- **Error handling:** Form error banner; retry button on task list; global error state
- **Loading states:** Skeleton during load; empty state with CTA; spinner
- **Task card:** Shows title, status badge, description, project, priority, due date (with "Overdue" badge); action buttons for edit/delete
- **Issue:** Delete calls `taskService.deleteTask(taskId)` then `await loadTasks()` — but `loadTasks` depends on `[search, statusFilter, priorityFilter, projectFilter]`. If filter state hasn't changed, tasks won't refresh! The `useCallback` deps mean it only re-runs when those change. After delete, tasks state should be refreshed unconditionally.
- **Issue:** Project filter select (line 498-503) renders all projects from the separate fetch, but these are **all projects in the system**, not just the authenticated user's projects. The backend `getProjects` is protected by `protect` middleware and filters by `owner: req.user._id`, so it should return only user's projects. But the `projectService.getProjects()` call has no params, so it returns current user's projects. This should be correct.
- **Issue:** `openCreateModal` line 191: `project: projects[0]?._id || ""` — if `projects` is empty (fetch pending or none), project field is empty string. The `handleSubmit` checks `if (!form.project)` → shows "Please select a project." But if user creates a project first, then creates task, the first project is auto-selected — good UX.

---

## Loading & Error States

| Component | Loading State | Error State | Success State |
|-----------|--------------|-------------|---------------|
| Login | Button disabled + "Signing in..." | Red banner with message | Form visible |
| Register | Button disabled + "Creating account..." | Red banner with Zod errors or generic message | Form visible |
| Dashboard | Skeleton placeholders in metric cards | Red banner + "Retry" button | Metrics + recent projects visible |
| Projects | Loader skeleton + "Loading..." | Red banner + "Retry" | Grid of project cards |
| Tasks | Spinner + "Loading tasks..." | Red banner + "Retry" + RefreshCw | Task list with stats |

**Strengths:**
- Consistent patterns across all pages
- Skeleton placeholders prevent layout shift
- Retry buttons are prominent
- Error messages distinguish validation from server errors (Register) vs generic (most others)
- Cancellation flags in useEffect cleanups prevent stale updates

**Weaknesses:**
- No spinner/placeholder for individual task cards during fetch
- No inline validation feedback during form input (errors only on submit)
- No network error distinction (timeout vs 500 vs 401)
- No toast notifications for transient success/failure

---

## Responsive Layout

### CSS Classes Referenced (from file names and class names)
- `dashboard-layout` — main container
- `dashboard-sidebar` — vertical nav panel
- `dashboard-main` — content area
- `projects-grid` / `tasks-list` — grid/flex layouts for items
- `auth-page` — centered auth forms
- Various `auth-form-wrapper`, `project-modal-overlay`, `task-modal-overlay`

**Strengths:**
- Sidebar + main content layout is clear
- Modals are full-width overlay that adapt
- Grid layouts for project cards / task cards
- Auth forms center on screen

**Weaknesses:**
- No media queries visible in these JSX files (styles in separate `.css` files)
- Sidebar may overflow on narrow mobile screens — no hamburger menu apparent
- Modals may be too wide on very small screens
- No `max-width` containers for long project/task descriptions
- `en-IN` locale in `formatDate` gives Indian date format (15 Jan 2024) — may not match user expectations (US: Jan 15, 2024)

---

## Bugs & Improvement Opportunities

### [BUG] 1 — Task delete doesn't refresh task list properly
**Location:** `Tasks.jsx` line 274-276
```javascript
try {
  await taskService.deleteTask(taskId);
  await loadTasks();  // BUG: loadTasks has deps [search, statusFilter, priorityFilter, projectFilter]
  // If filters haven't changed, useCallback returns cached result, tasks state may not update
}
```
**Fix:** Either remove the `useCallback` deps constraint for this call, or manually refresh tasks state:
```javascript
const [tasks, setTasks] = useState([]);
// After delete, just refetch without relying on callback:
await taskService.deleteTask(taskId);
setTasks([]); // clear, then refetch via useEffect or direct call
```

### [BUG] 2 — Date format parsing may break
**Location:** `Tasks.jsx` line 48-55, `formatDate` function
```javascript
const [year, month, day] = date.slice(0, 10).split("-").map(Number);
return new Date(year, month - 1, day).toLocaleDateString("en-IN", ...);
```
If `date` is not `YYYY-MM-DD` format (e.g., includes time portion, different timezone, or MongoDB Date object serialized differently), this breaks.
**Fix:** Use `new Date(date)` first, then format:
```javascript
const formatDate = (date) => {
  if (!date) return "No due date";
  const d = new Date(date);
  if (isNaN(d)) return "Invalid date";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
```

### [BUG] 3 — Modal overlay click-to-close check is incomplete
**Location:** `Projects.jsx` line 517-519, `Tasks.jsx` line 623-627
```javascript
onMouseDown={(event) => {
  if (event.target === event.currentTarget) closeModal();
}}
```
This handles **backdrop clicks** but NOT **Escape key**.
**Fix:** Add `onKeyDown` handler:
```javascript
onMouseDown={(event) => event.target === event.currentTarget && closeModal()}
onKeyDown={(event) => event.key === "Escape" && closeModal()}
```

### [BUG] 4 — Date input may submit empty string instead of null
**Location:** `Projects.jsx` line 182, `Tasks.jsx` line 249
```javascript
dueDate: form.dueDate || null,  // If form.dueDate is "", falsy → null. But type="date" default is current date.
```
If user clears the date picker, `form.dueDate` may be `""` (empty string), which is falsy → becomes `null`. This is actually correct behavior. But if the input value is `null`, React renders `type="date"` with current date, which may be confusing.

### [IMPROVEMENT] 1 — Add toast notifications
- Replace error banners with toast notifications for transient messages
- Keep banners for persistent errors (form validation, server down)

### [IMPROVEMENT] 2 — Add keyboard navigation support
- Modals should support `Escape` to close
- Focus management: focus first input on modal open, focus "Cancel" or keep focus in modal
- Task cards should have `tabIndex` and `onKeyDown` for Enter/Space (Projects already has this for "Create project" card at line 364-374)

### [IMPROVEMENT] 3 — Add form input validation feedback
- Show errors beside fields on blur or as-you-type (currently only on submit)
- This improves UX and reduces submit attempts for invalid data

### [IMPROVEMENT] 4 — Centralize API error handling
- Add axios response interceptor in `api.js` to standardize error messages
- Currently each page has: `err.response?.data?.message || "Unable to load..."`
- Centralized handler could map known error codes to user-friendly messages

### [IMPROVEMENT] 5 — Add loading states for individual operations
- Task create/update/modal should show saving state (already partially done with `saving` state)
- Project modal already has `saving` state disabled on buttons — good
- Consider disabling form inputs during save

### [IMPROVEMENT] 6 — Add date format consistency
- Client uses `en-IN` locale for display (15 Jan 2024)
- Server stores Date objects via Mongoose
- Ensure API returns ISO strings that client can reliably parse
- Consider letting user prefer locale (US: Jan 15, 2024)

### [IMPROVEMENT] 7 — Add placeholder/empty state improvements
- Projects empty state: "Create your first project to see it here" — good
- Tasks empty state when no projects: "Create a project before adding tasks." — good but could be more helpful
- Consider showing "Get started" guide on first login

### [IMPROVEMENT] 8 — Add "Issues" roadmap visibility
- Dashboard sidebar has "Issues Coming soon" disabled item
- Consider adding a timeline or roadmap view to the dashboard

### [IMPROVEMENT] 9 — Add user preferences persistence
- No UI for saving user preferences (theme, default view, etc.)
- Could add a simple preferences modal

### [IMPROVEMENT] 10 — Add API versioning awareness
- All API calls use `/api/` prefix
- If API is versioned as `/api/v1/`, client needs to update
- Consider extracting base URL to env var with version

---

## Summary Score: 78/100

**Strengths (35/50):**
- Clean component structure with clear state separation
- Consistent authentication flow across all pages
- Good loading skeleton placeholders and error retry patterns
- Accessible form inputs with labels and aria-labels
- Cancellable useEffect cleanups prevent stale updates
- Modal patterns are consistent between Projects and Tasks
- Filtering and search functionality works correctly
- Responsive modal overlays and grid layouts

**Weaknesses (30/50):**
- JWT stored in localStorage (XSS vulnerability — backend must change to httpOnly cookies)
- No Escape key support in modals
- Task delete doesn't reliably refresh task list
- Date format parsing is fragile
- No keyboard navigation beyond Enter/Space on specific elements
- Form validation only on submit, not on blur/inline
- Error handling duplicated across pages instead of centralized
- Date locale is hardcoded to `en-IN`
- Projects/Tasks fetch all projects (not just user's, but protected by auth so it is user's)

**Recommendations Priority:**
1. **Critical** — Move auth token from localStorage to httpOnly secure cookies (backend + frontend)
2. **High** — Add Escape key support in modals + keyboard navigation
3. **Medium** — Centralize API error handling in axios interceptor; fix task list refresh after delete
4. **Low** — Improve date formatting; add inline form validation; add toast notifications