import assert from "node:assert/strict";
import test from "node:test";
import { verifyToken, issueToken } from "../src/security/token.js";

const secret = "test-token-secret-with-at-least-thirty-two-bytes";
const user = {
    getIdUser: () => 42,
    getRole: () => "admin"
};
const issuedAt = 1_800_000_000_000;

test("issues a signed JWT and rejects tampered or expired tokens", () => {
    const { token, expiresIn } = issueToken(user, secret, issuedAt);
    assert.equal(expiresIn, 43_200);
    assert.deepEqual(verifyToken(token, secret, issuedAt), {
        id: 42,
        role: "admin"
    });

    const lastCharacter = token.at(-1);
    const tampered = `${token.slice(0, -1)}${lastCharacter === "a" ? "b" : "a"}`;
    assert.throws(() => verifyToken(tampered, secret, issuedAt), {
        code: "invalid_token"
    });
    assert.throws(
        () => verifyToken(token, secret, issuedAt + (expiresIn + 1) * 1000),
        { code: "invalid_token" }
    );
});
