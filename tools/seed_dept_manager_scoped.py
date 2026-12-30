"""Create ONE SIMULATED DEPT_MANAGER test account restricted to ONE department (DEC-70, Station 2C-1).

Why: the existing test.dept-manager is organization-scoped and passes every department check, so it cannot prove
DEPT_SCOPE_MISMATCH (403). This account has user_roles.scope_type = 'department' and scope_id = the department id of DEMO-MICRO.

Idempotent. Adds only its own credential line to TEST_CREDENTIALS_FILE (mode 600, outside the repo).
It does NOT rewrite the file and does NOT reset other accounts' passwords (unlike seed_test_accounts.py).
The password is never printed. E-mail is on the reserved .invalid domain. No approve_sign role (DEC-58).
Keys are read from the environment: SUPABASE_SERVICE_ROLE_KEY (admin API) and the SQL helper in tools/sb_query.py.
"""
import json, os, secrets, string, sys, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
from sb_query import run as sql

URL = "https://fuibcbzujdhrbwrnkzxu.supabase.co"
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
CRED_FILE = os.environ.get("TEST_CREDENTIALS_FILE", "/home/user/work/test_accounts_credentials.txt")
SLUG = "dept-manager-micro"
EMAIL = f"{SLUG}.test@sbdma-lims.invalid"
USERNAME = "test.dept-manager-micro"
DISPLAY = "Test Department Manager, DEMO-MICRO only (SIMULATED)"
DEPT_CODE = "DEMO-MICRO"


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


def find_existing_uid():
    page = 1
    while True:
        code, body = admin("GET", f"/auth/v1/admin/users?per_page=200&page={page}")
        users = (body or {}).get("users", []) if code < 300 else []
        for u in users:
            if u.get("email") == EMAIL:
                return u["id"]
        if len(users) < 200:
            return None
        page += 1


def main():
    code, out = sql(f"select id from public.departments where code = '{DEPT_CODE}'")
    if code >= 300 or not out or out == "[]":
        print("department not found", DEPT_CODE, code); sys.exit(1)
    dept_id = json.loads(out)[0]["id"]

    uid = find_existing_uid()
    pw = None
    if uid is None:
        pw = password()
        code, body = admin("POST", "/auth/v1/admin/users", {
            "email": EMAIL, "password": pw, "email_confirm": True,
            "user_metadata": {"display_name": DISPLAY, "simulated": True, "test_account": True}})
        if code >= 300:
            print("create failed", code, str(body)[:200]); sys.exit(1)
        uid = body["id"]

    q = (
        f"insert into public.users (username, display_name, status, auth_user_id)\n"
        f"select '{USERNAME}', '{DISPLAY}', 'Active', '{uid}'\n"
        f"where not exists (select 1 from public.users where username = '{USERNAME}');\n"
        f"update public.users set auth_user_id = '{uid}' where username = '{USERNAME}';\n"
        f"insert into public.user_roles (user_id, role_id, scope_type, scope_id)\n"
        f"select u.id, r.id, 'department', '{dept_id}' from public.users u, public.roles r\n"
        f"where u.username = '{USERNAME}' and r.code = 'DEPT_MANAGER'\n"
        f"and not exists (select 1 from public.user_roles ur where ur.user_id = u.id and ur.role_id = r.id);"
    )
    status, out = sql(q)
    if status >= 300:
        print("link failed", status, out[:300]); sys.exit(1)

    # Append the credential line only if this account has no line yet. Mode 600.
    lines = []
    if os.path.exists(CRED_FILE):
        with open(CRED_FILE, encoding="utf-8") as f:
            lines = f.read().splitlines()
    if not any(l.startswith(EMAIL + " ") for l in lines):
        if pw is None:
            print("account exists but no credential line; reset password manually (not printed)"); sys.exit(2)
        lines.append(f"{EMAIL} / {pw}   (username {USERNAME}, role DEPT_MANAGER, scope department {DEPT_CODE} only)")
        with open(CRED_FILE, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
    os.chmod(CRED_FILE, 0o600)
    print("dept-manager scoped account ready:", USERNAME, "| scope:", DEPT_CODE, "| credentials file updated (not printed)")


if __name__ == "__main__":
    main()
