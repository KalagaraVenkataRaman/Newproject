# Security

Please report vulnerabilities privately — do not open a public issue.
Use GitHub's **Security → Report a vulnerability** on this repository.

## Practices in this codebase
- Secrets only in environment variables; only `.env.example` files are committed.
- The frontend receives only public values (`NEXT_PUBLIC_*`, the Supabase anon key).
- Every database table has Row Level Security; farmers can only read their own records (tested in CI).
- Passwords: Supabase Auth in production; scrypt hashes in local development mode.
- Uploads: real file type checked from file contents, 8 MB limit, rate limits on auth and detection.
