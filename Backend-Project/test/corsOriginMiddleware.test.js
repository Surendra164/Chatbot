import test from "node:test";
import assert from "node:assert/strict";
import corsOriginMiddleware, { parseAllowedOrigins } from "../middlewares/corsOriginMiddleware.js";

function makeRequest(method, headers = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );

  return {
    method,
    headers: normalizedHeaders,
    get(name) { return normalizedHeaders[name.toLowerCase()]; },
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    varied: [],
    body: null,
    ended: false,
    vary(name) { this.varied.push(name); return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end() { this.ended = true; return this; },
  };
}

test("allowed local browser origins receive credentialed CORS headers", () => {
  const req = makeRequest("POST", { Origin: "http://localhost:5173" });
  const res = makeResponse();
  let calledNext = false;

  corsOriginMiddleware(req, res, () => { calledNext = true; });

  assert.equal(calledNext, true);
  assert.equal(res.headers["Access-Control-Allow-Origin"], "http://localhost:5173");
  assert.equal(res.headers["Access-Control-Allow-Credentials"], "true");
});

test("allowed preflight requests permit the frontend's JSON and idempotency headers", () => {
  const req = makeRequest("OPTIONS", {
    Origin: "http://localhost:5173",
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "content-type, idempotency-key",
  });
  const res = makeResponse();

  corsOriginMiddleware(req, res, () => assert.fail("preflight should end in the middleware"));

  assert.equal(res.statusCode, 204);
  assert.equal(res.ended, true);
  assert.equal(res.headers["Access-Control-Allow-Credentials"], "true");
  assert.equal(res.headers["Access-Control-Allow-Headers"], "Content-Type, Idempotency-Key");
});

test("unlisted browser origins are rejected", () => {
  const req = makeRequest("POST", { Origin: "https://unlisted.example" });
  const res = makeResponse();
  let calledNext = false;

  corsOriginMiddleware(req, res, () => { calledNext = true; });

  assert.equal(res.statusCode, 403);
  assert.equal(calledNext, false);
  assert.equal(res.headers["Access-Control-Allow-Origin"], undefined);
});

test("requests without Origin remain available to non-browser clients", () => {
  const req = makeRequest("POST");
  const res = makeResponse();
  let calledNext = false;

  corsOriginMiddleware(req, res, () => { calledNext = true; });

  assert.equal(calledNext, true);
  assert.equal(res.headers["Access-Control-Allow-Origin"], undefined);
});

test("origin configuration accepts exact origins and rejects paths", () => {
  assert.deepEqual(
    [...parseAllowedOrigins("https://app.example.com, http://localhost:5173")],
    ["https://app.example.com", "http://localhost:5173"],
  );
  assert.throws(() => parseAllowedOrigins("https://app.example.com/path"), /exact origins/);
});
