"""Create synthetic Demo login accounts (DEMO / SIMULATED), link them to public.users, assign roles.
Idempotent. Reads keys from the environment (never printed). Passwords are written only to
DEMO_CREDENTIALS_FILE (default /home/user/work/demo_credentials.txt, outside the repo, mode 600).
"""
import json, os, secrets, string, sys, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
from sb_query import run as sql

URL = "https://fuibcbzujdhrbwrnkzxu.supabase.co"
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
CRED_FILE = os.environ.get("DEMO_CREDENTIALS_FILE", "/home/user/work/demo_credentials.txt")
ACCOUNTS = [  # email, username in public.users, role code
    ("demo.admin@example.com", "demo.admin", "SUPER_ADMIN", "Demo Super Administrator (SIMULATED)"),
    ("demo.analyst@example.com", "demo.analyst", "ANALYST", "Demo Analyst (SIMULATED)"),
    ("demo.qa@example.com", "demo.qa", "QA_OFFICER", "Demo QA Officer (SIMULATED)"),
]

def admin(method, path, body=None):
    req = urllib.request.Request(URL + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"apikey": SERVICE, "Authorization": "Bearer " + SERVICE, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def password():
    alphabet = string.ascii_letters + string.digits + "!#%+-_"
    return "".join(secrets.choice(alphabet) for _ in range(24))

def main():
    existing = {}
    code, body = admin("GET", "/auth/v1/admin/users?per_page=200")
    for u in (body or {}).get("users", []):
        existing[u["email"]] = u["id"]
    creds = []
    for email, username, role, display in ACCOUNTS:
        if email in existing:
            # demo accounts: rotate the password on every run so the credentials file is always valid
            uid = existing[email]
            pw = password()
            code, body = admin("PUT", f"/auth/v1/admin/users/{uid}", {"password": pw})
            if code >= 300:
                print("password reset failed", email, code); sys.exit(1)
            creds.append(f"{email} / {pw}   (role {role})")
        else:
            pw = password()
            code, body = admin("POST", "/auth/v1/admin/users", {
                "email": email, "password": pw, "email_confirm": True,
                "user_metadata": {"display_name": display, "demo": True}})
            if code >= 300:
                print("create failed", email, code); sys.exit(1)
            uid = body["id"]
            creds.append(f"{email} / {pw}   (role {role})")
        # link to the synthetic public.users row and grant the role (SQL is generated from validated constants)
        q = (f"update public.users set auth_user_id = '{uid}' where username = '{username}' and auth_user_id is null;\n"
             f"insert into public.user_roles (user_id, role_id, scope_type, scope_id)\n"
             f"select u.id, r.id, 'organization', o.id from public.users u, public.roles r, public.organizations o\n"
             f"where u.username = '{username}' and r.code = '{role}' and o.code = 'DEMO-ORG'\n"
             f"and not exists (select 1 from public.user_roles ur where ur.user_id = u.id and ur.role_id = r.id);")
        code_sql, out = sql(q)
        if code_sql >= 300:
            print("link failed", username, out[:300]); sys.exit(1)
    with open(CRED_FILE, "w", encoding="utf-8") as f:
        f.write("# SBDMA-LIMS Demo accounts (SIMULATED data only). Do not commit. Rotate before any shared use.\n")
        f.write("\n".join(creds) + "\n")
    os.chmod(CRED_FILE, 0o600)
    print("accounts processed:", len(ACCOUNTS), "credentials file written (not printed)")

if __name__ == "__main__":
    main()
