# DevTrack Backend Test Suite Review

## Existing Coverage Summary

**auth.test.js** covers:
- Successful registration (201), duplicate email (409)
- Successful login (200), wrong password (401)
- Invalid registration data (400)
- `/api/auth/me` with valid JWT (200), without JWT (401), with invalid token (401)

**project.test.js** covers:
- Creation without auth (401)
- Successful creation (201) with correct owner
- Invalid project data (400)
- Dashboard stats (single project scenario + zero stats for other user)
- Project list, status filter, search filter, invalid status filter (400)
- Get by ID, invalid ID (400)
- Update success, empty update (400), cross-user access prevention (404)

**task.test.js** covers:
- Task creation without auth (401)
- Successful creation (201), invalid task data (400), missing project (400)
- Task creation under another user's project (404)
- Task list, filters (status, priority, project), invalid status/project filters (400)
- Get task by ID, invalid task ID (400)
- Task update success, empty update (400), project reassignment to another user's project (404)
- Cross-user access prevention for get/update/delete (404)
- Task deletion (200), retrieving deleted task (404)

---

## 🔴 Critical Missing Tests (Auth)

### A1. JWT Expiry Test
- Sign a token with `expiresIn: -1` or `"0s"` or explicit expired date
- **Expected:** 401 with "Invalid or expired authentication token" on `/api/auth/me` and all protected project/task routes
- **Why:** Current "invalid token" test only covers malformed tokens; expired tokens are a distinct failure path

### A2. Expired Token Header Behavior
- Send valid-looking but expired JWT via Authorization header
- Verify middleware does not throw unhandled error (catch block handles it, but test should confirm 401 response, not 500)

### A3. Missing/Empty Authorization Header Variants
- `Authorization: Bearer` (no token)
- `Authorization: Bearer ` (empty token)
- `Authorization: "Token abc"` (wrong scheme)
- **Expected:** 401 (all should be rejected)

### A4. Token Signed with Wrong Secret
- Sign token with a different `JWT_SECRET`
- **Expected:** 401

### A5. Deleted User Test
- Sign JWT for a user ID that no longer exists (user deleted)
- **Expected:** 401 with "User account no longer exists"

### A6. Rate Limiting Tests (Auth)
- Send >10 requests to `/api/auth/login` rapidly
- **Expected:** 429 with "Too many authentication attempts. Try again later."
- Also test `/api/auth/register` rate limit
- **Why:** Rate limiter exists but is untested — regressions would go unnoticed

### A7. Register Password Validation Edge Cases
- Password < 8 chars (e.g., "short")
- Password > 72 chars
- **Expected:** 400
- Note: Current invalid data test sends name "A" (too short) and password "123", so these overlap but not precisely.

### A8. Login with Nonexistent Email
- **Expected:** 401 (user not found path)
- Currently untested (wrong password is tested, but not missing user)

### A9. Login with Invalid Email Format
- **Expected:** 400 (loginSchema email validation)

### A10. Duplicate Email with Different Case
- Register `Test@Example.com`, then register `test@example.com`
- **Expected:** 409 (email uniqueness + lowercase transform)

### A11. Register Response Should Not Include passwordHash
- Assert `response.body.user` has no password/hash fields
- **Why:** Model has `select: false`, but response serialization should be verified

### A12. Malformed JSON Body
- Send non-JSON content to register endpoint
- **Expected:** 400 (express.json error handling) — also tests express error handling pipeline

---

## 🔴 Critical Missing Tests (Projects)

### P1. Cross-User Ownership on Update (Re-assign Project)
- Create project A (user1), project B (user1)
- As user2, PATCH project A with `{ project: <project B id> }`
- **Expected:** 404 or ownership validation failure (task logic requires project ownership check; project update doesn't allow project change though)

### P2. Project Ownership on Get/Update/Delete with Invalid ObjectId
- Already tested invalid ID (400) for GET; need for PATCH and DELETE as well
- Current tests only cover invalid ID for GET project

### P3. Project Filters
- **Invalid priority filter** (e.g., `?priority=extreme`) → 400
- **Search with regex special characters** (e.g., `?search=.*`) → should be escaped, return 200 with 0 or filtered results, NOT crash or match everything
- **Search with empty string** (`?search=`) → 200, no filter applied
- **Search exceeding 100 chars** → truncated to 100, still 200
- **Combined filters** (status + priority + search)

### P4. Project Update Validation Failures
- Update with invalid status → 400
- Update with invalid priority → 400
- Update with invalid dueDate → 400
- Partial update that leaves required fields missing? (updateSchema probably has optional fields; check)

### P5. Dashboard Analytics Accuracy
- Create multiple projects with different statuses/priorities
- Verify counts: total, planning, active, on-hold, completed, high priority
- **Currently only 1 project tested** — insufficient to verify each $cond branch
- Verify `recentProjects` limit (5) with >5 projects — should return top 5 by updatedAt

### P6. Project Delete Then Get → 404 (already covered) but also:
- Delete project, then create task with that project ID (task creation) → should 404 "Project not found"

### P7. Project ID with valid format but nonexistent (not just "invalid-id")
- GET `/api/projects/507f1f77bcf86cd799439011` (valid ObjectId, nonexistent) → 404 (not 400)
- **Current invalid ID test uses "invalid-id" which fails isValidObjectId check → 400. Missing valid-format-nonexistent case**

### P8. Update Project Nonexistent Valid ID → 404
- PATCH `/api/projects/<valid-but-nonexistent>` → 404

### P9. Task Creation with project ID that doesn't exist (valid ObjectId, no matching project)
- Task create with `project: validObjectIdButNonexistent` → should 404 "Project not found"

---

## 🔴 Critical Missing Tests (Tasks)

### T1. Task Ownership Cross-Project Access
- User1 owns project A and project B
- User2 creates task under project B (after ownership check passes? No — user2 can't create under user1's project)
- Instead: User1 creates task under project A; User2 tries PATCH task with `{ project: projectA }` (valid project owned by user1) → 404 (project ownership check)

### T2. Task Filters - Invalid Priority
- `?priority=extreme` → 400

### T3. Task Filters - Project filter with another user's project ID
- User1 tries `?project=<project owned by user2>` → currently code only validates ObjectId, then filters by project — user2's project is not user's task, so count=0. Is this acceptable? Test the behavior (200 with 0 results) or should it 400/404?

### T4. Task Update - project reassignment to same project (valid)
- PATCH task with `{ project: <own project id> }` → should succeed (200)
- **Why:** The check `if (result.data.project)` runs ownership verification; changing project to same/other own project should pass

### T5. Task Update - invalid project ID format
- PATCH task with `{ project: "invalid" }` → 400 (isValidObjectId check in verifyProjectOwnership? Actually verifyProjectOwnership returns false for invalid id, so it returns 404 "Project not found" — but is that correct? verifyProjectOwnership checks `if (!mongoose.isValidObjectId(projectId)) return false;` then 404. Hmm — for updateTask with invalid project id, expected 400 maybe. Need to check behavior.)

### T6. Task Get by ID - valid format but nonexistent → 404 (not 400)
- Similar to P7 for projects

### T7. Task Delete with invalid ID → 400 (currently only invalid for GET)

### T8. Task Update - nonexistent valid task ID → 404

### T9. Task Creation - missing title, missing description, wrong types (e.g., title: 123) → 400

### T10. Task Query - combined filters (status + project + search)

---

## 🟡 High Priority Missing Tests (Auth, Projects, Dashboard)

### H1. Health Endpoint
- GET `/api/health` → 200 with success:true when DB connected
- Currently untested

### H2. Rate limit reset behavior
- After window, requests allowed again (hard to test without waiting; can set `windowMs: 0`? Not in config)

### H3. Content-Type header enforcement
- POST with `Content-Type: text/plain` and JSON body → should fail/be treated as no body

### H4. Non-JSON body to endpoints
- Send string body to register → 400

### H5. Task filter - status=todo (valid) → 200; status=invalid → 400 (status=todo missing)

### H6. Project filter - priority=low (valid) → 200; priority=invalid → 400 (priority=low missing)

### H7. Dashboard - recentProjects should exclude internal fields (title, description, status, priority, dueDate, updatedAt only)

### H8. Task list - populate("project") should return project title/status (currently only count checked; assert populated project fields)

### H9. Task create with project belonging to another user but task owner is that other user? 
- User2 creates task under user2's own project → should succeed (test that ownership check is per-authenticated user, not global)

### H10. Cross-user project access for tasks:
- User1 creates task under own project
- User2 tries GET task list with project filter = user1's project id → count 0 (no leak)

---

## 🟡 Medium Missing Tests (Error Handling)

### E1. Unknown route → 404 with message "Route not found: GET /api/unknown"
- **Currently untested**

### E2. Error middleware: 500 path
- Force a controller error (e.g., DB failure) → response should be 500 with generic message
- Hard to trigger without mocking; skip or mock mongoose

### E3. GET with no auth on all project/task subroutes (individual project by ID without auth) → 401
- Only collection-level auth tested

---

## 📊 Test Coverage Gaps by File

| Area | Existing | Missing (Critical/High) |
|------|----------|--------------------------|
| Auth: register | Duplicate email, invalid data, success | Password length, email case-insensitivity, password hash not leaked, non-JSON body, email format on login, nonexistent email login, deleted user, expired token, wrong secret, rate limit, malformed Authorization header |
| Projects: create | Success, invalid data, no auth | Missing fields, wrong types, invalid priority, invalid dueDate, duplicate check, project ownership checks |
| Projects: get/list | Invalid id, invalid status filter, search, status filter | Invalid priority filter, regex injection in search, combined filters, valid-format-nonexistent id (404), cross-user list isolation (implicit), search >100 chars, empty search |
| Projects: update | Success, empty update | Invalid status/priority/dueDate in update, nonexistent valid id (404), invalid id (400 for PATCH too) |
| Projects: delete | Success, cross-user 404 | Nonexistent valid id (404), invalid id (400) |
| Dashboard | 1 project, zero projects | Multiple projects with varied statuses/priorities, >5 projects for recentProjects limit, per-user isolation with multiple users, stats correctness for each status/priority combo |
| Tasks: create | Success, invalid data, missing project, other user's project | Nonexistent valid project id, project wrong type, password of title min length, wrong types (number instead of string) |
| Tasks: list | status/priority/project filters, search, invalid status/project filters | Invalid priority filter, invalid project format for project filter (covered), project filter with other user's project (isolation), combined filters, search with regex special chars, search >100 chars, populate correctness |
| Tasks: get | Success, invalid id | Nonexistent valid id (404), cross-user 404 (covered), invalid id for PATCH/DELETE too |
| Tasks: update | Success, empty update, project reassignment to other user's project | Nonexistent valid task id (404), invalid task id (400), project reassignment to invalid id format, project reassignment to nonexistent valid id, update with invalid status/priority/dueDate |
| Tasks: delete | Success, cross-user 404 | Invalid id (400), nonexistent valid id (404) |

---

## 🏆 Recommended Test Priority Order

1. **Critical (C)** — security/auth correctness:
   - Expired JWT, wrong-secret JWT, deleted user, rate limiting (429), malformed Authorization header variants
2. **High (H)** — authorization & data integrity:
   - Cross-user access for all CRUD operations (get/patch/delete), nonexistent valid IDs (404 vs 400), task-project ownership checks on create/update
3. **Medium (M)** — validation & filtering:
   - Invalid priority filter, regex injection in search, combined filters, dueDate/status validation on update, task/project wrong types
4. **Low (L)** — edge behavior:
   - Health endpoint, unknown route 404, populated project data in task responses, search length truncation, recentProjects limit (5), dashboard with multiple projects

---

The current suite is solid for happy paths and basic validation but misses the critical security edge cases (expired tokens, rate limiting, wrong-secret tokens) and cross-user/data-integrity scenarios, which are the most important to close before considering the API secure.