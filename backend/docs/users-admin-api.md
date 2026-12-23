# User administration API

Superuser JWT required for all routes under `/api/v1/admin/users`.

- `GET /api/v1/admin/users` — list every registered user (`UserRead` shape)
- `PATCH /api/v1/admin/users/{id}` — update `is_active` and/or `is_superuser`

Guards:

- An administrator cannot deactivate their own account.
- The last remaining superuser cannot be demoted (including self-demotion).

Registration and password changes stay on `/api/v1/auth/*`; there is no UI or API here to set another user's password.