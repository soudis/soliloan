# Rights come from the database on every request; the JWT only identifies the user

A user's rights (Admin, Verwalter*in of which projects, Kreditgeber*in in which projects) used to be written into the JWT at login and read from there until the next login. A Verwalter*in removed from a project, or an Admin whose rights were revoked, kept access until they signed in again. We now reload the user from the database in the Auth.js `jwt` callback on every `auth()` call and rebuild the session user from that row, the same way login does. The JWT only carries who the user is; what they may do always comes from the database, so a change of rights takes effect on the next request.

## Considered options

- **Refresh in the `jwt` callback on every call (chosen).** Every reader of the session gets fresh rights: page and layout guards, safe-actions, the proxy, API routes and the navigation. It costs one indexed user query per `auth()` call. Within one render the load is cached per user, so a page costs about two queries (proxy and render); each `/api/auth/session` fetch from the browser (for example when the window regains focus) adds one.
- **Check the database only in the guards** (`require-session.ts`, `safe-action.ts`). Fewer queries, but the proxy, the navigation and the API routes keep reading stale rights, and every new guard has to remember the extra query.
- **Refresh only when the token is older than N seconds.** Cheaper, but a revoked right would survive up to N seconds, which is what we set out to remove.

## Consequences

- A user whose row no longer exists, or a token that names no user, is signed out on the next request.
- When the database fails during the refresh, the session stays but carries no rights for that request; the next request loads them again. An outage therefore does not sign everyone out.
- Resetting an account (which clears `isAdmin` and `managerOf`) drops those rights on the next request; the session itself stays valid.
- A login lockout (`lockedUntil`) does not end a session that is already running.
- Name, language and image are rebuilt from the database as well, so the session follows profile changes without merging client-sent values.
