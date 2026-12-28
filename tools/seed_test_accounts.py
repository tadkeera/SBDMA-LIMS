"""Create SIMULATED test accounts for the Wave 1 OQ roles (DEC-64, owner decision 2026-12-28).

Idempotent. Reads keys from the environment (never printed). Passwords are written only to
TEST_CREDENTIALS_FILE (default /home/user/work/test_accounts_credentials.txt, outside the repo, mode 600).
Accounts are synthetic: e-mail on the reserved .invalid domain, display name and metadata marked SIMULATED.
No account is granted approve_sign through a derived role (DEC-58); the role mapping is in docs/validation/TEST_ACCOUNTS.md.
"""
import json, os, secrets, string, sys, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
from sb_query import run as sql

URL = "https://fuibcbzujdhrbwrnkzxu.supabase.co"
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
CRED_FILE = os.environ.get("TEST_CREDENTIALS_FILE", "/home/user/work/test_accounts_credentials.txt")
ORG_CODE = "DEMO-ORG"  # the only organization in this project (synthetic)

# slug, role code (database), display name
ACCOUNTS = [
    ("reception", "RECEPTION_OFFICER", "Test Sample Reception Officer"),
    ("dept-manager", "DEPT_MANAGER", "Test Department Manager"),
    ("tech-reviewer", "TECH_REVIEWER", "Test Technical Reviewer"),
    ("auth-approver", "AUTH_APPROVER", "Test Authorized Approver"),
    ("auditor", "AUDITOR", "Test Auditor"),
    ("instrument-officer", "INSTRUMENT_OFFICER", "Test Instrument Officer"),
    ("inventory-officer", "INVENTORY_OFFICER", "Test Inventory Officer"),
    ("training-coordinator", "TRAINING_COORDINATOR", "Test Training Coordinator"),
    ("ai-service", "AI_SERVICE", "Test AI Service Account"),
    ("lab-director", "LAB_DIRECTOR", "Test Laboratory Director"),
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
    page = 1
    while True:
        code, body = admin("GET", f"/auth/v1/admin/users?per_page=200&page={page}")
        users = (body or {}).get("users", []) if code < 300 else []
        for u in users:
            existing[u["email"]] = u["id"]
        if len(users) < 200:
            break
        page += 1

    creds = []
    for slug, role, display in ACCOUNTS:
        email = f"{slug}.test@sbdma-lims.invalid"
        username = f"test.{slug}"
        if email in existing:
            uid = existing[email]
            pw = password()
            code, _ = admin("PUT", f"/auth/v1/admin/users/{uid}", {"password": pw})
            if code >= 300:
                print("password reset failed", email, code); sys.exit(1)
        else:
            pw = password()
            code, body = admin("POST", "/auth/v1/admin/users", {
                "email": email, "password": pw, "email_confirm": True,
                "user_metadata": {"display_name": display + " (SIMULATED)", "simulated": True, "test_account": True}})
            if code >= 300:
                print("create failed", email, code, str(body)[:200]); sys.exit(1)
            uid = body["id"]
        q = (
            f"insert into public.users (username, display_name, status, auth_user_id)\n"
            f"select '{username}', '{display} (SIMULATED)', 'Active', '{uid}'\n"
            f"where not exists (select 1 from public.users where username = '{username}');\n"
            f"update public.users set auth_user_id = '{uid}' where username = '{username}';\n"
            f"insert into public.user_roles (user_id, role_id, scope_type, scope_id)\n"
            f"select u.id, r.id, 'organization', o.id from public.users u, public.roles r, public.organizations o\n"
            f"where u.username = '{username}' and r.code = '{role}' and o.code = '{ORG_CODE}'\n"
            f"and not exists (select 1 from public.user_roles ur where ur.user_id = u.id and ur.role_id = r.id);"
        )
        status, out = sql(q)
        if status >= 300:
            print("link failed", username, out[:300]); sys.exit(1)
        creds.append(f"{email} / {pw}   (username {username}, role {role})")

    with open(CRED_FILE, "w", encoding="utf-8") as f:
        f.write("# SBDMA-LIMS Wave 1 TEST accounts (SIMULATED data only). Do not commit. Rotate before any shared use.\n")
        f.write("\n".join(creds) + "\n")
    os.chmod(CRED_FILE, 0o600)
    print("test accounts processed:", len(ACCOUNTS), "| credentials file written (not printed)")


if __name__ == "__main__":
    main()
