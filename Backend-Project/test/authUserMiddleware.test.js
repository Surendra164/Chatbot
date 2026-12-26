import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import User from "../model/userSchema.js";
import authUserMiddleware from "../middlewares/authUserMiddleware.js";

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("auth middleware distinguishes authentication failures from server failures", async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const originalConsoleError = console.error;
  const testSecret = "commons-middleware-test-secret";
  process.env.JWT_SECRET = testSecret;

  try {
    for (const token of [
      "not-a-valid-jwt",
      jwt.sign({ id: "test-user" }, testSecret, { expiresIn: -1 }),
    ]) {
      const response = makeResponse();
      let calledNext = false;
      await authUserMiddleware({ cookies: { token } }, response, () => { calledNext = true; });
      assert.equal(response.statusCode, 401);
      assert.equal(calledNext, false);
    }

    const missingUserToken = jwt.sign({ id: "missing-user" }, testSecret);
    User.findById = async () => null;
    const missingUserResponse = makeResponse();
    await authUserMiddleware({ cookies: { token: missingUserToken } }, missingUserResponse, () => {});
    assert.equal(missingUserResponse.statusCode, 401);

    User.findById = async () => { throw new Error("simulated database failure"); };
    console.error = () => {};
    const databaseErrorResponse = makeResponse();
    await authUserMiddleware({ cookies: { token: missingUserToken } }, databaseErrorResponse, () => {});
    assert.equal(databaseErrorResponse.statusCode, 500);
  } finally {
    User.findById = originalFindById;
    console.error = originalConsoleError;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
