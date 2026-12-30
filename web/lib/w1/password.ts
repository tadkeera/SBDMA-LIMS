/** NFR-04 password policy: at least 12 characters with upper case, lower case and a digit. */
export function passwordPolicyOk(pw: string): boolean {
  return pw.length >= 12 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
}
