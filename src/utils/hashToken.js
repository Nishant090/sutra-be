import crypto from "node:crypto";

// One-way "fingerprint" of a token. We save the fingerprint in the database
// and email the real token, so a leaked database can't be used to reset
// anyone's password.
export const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};