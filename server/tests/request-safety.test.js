const test = require("node:test");
const assert = require("node:assert/strict");
const { Product } = require("../models/product.model");
const { getProducts } = require("../controllers/product.controller");
const errorHandler = require("../middleware/error.middleware");
const rateLimit = require("../middleware/rateLimit.middleware");
const securityHeaders = require("../middleware/securityHeaders.middleware");
const upload = require("../middleware/upload.middleware");
const sharp = require("sharp");
const hashToken = require("../utils/hashToken");

test("product search treats regex metacharacters as literal text", async () => {
  const aggregate = Product.aggregate;
  const pipelines = [];
  Product.aggregate = async (pipeline) => {
    pipelines.push(pipeline);
    return [];
  };

  try {
    await getProducts({ query: { search: ".*" } }, {
      status() { return this; },
      json(body) { return body; },
    });
    const clauses = pipelines[0][0].$match.$or;
    assert.deepEqual(clauses.map(({ name, description, brand }) =>
      name?.$regex || description?.$regex || brand?.$regex), ["\\.\\*", "\\.\\*", "\\.\\*"]);
  } finally {
    Product.aggregate = aggregate;
  }
});

test("unsupported upload types return a client error", () => {
  let status;
  let body;
  const res = {
    status(code) { status = code; return this; },
    json(value) { body = value; return this; },
  };
  const error = new Error("Only JPEG, PNG, and WebP images are supported");
  error.code = "INVALID_FILE_TYPE";

  const logError = console.error;
  console.error = () => {};
  try {
    errorHandler(error, {}, res, () => {});
  } finally {
    console.error = logError;
  }

  assert.equal(status, 400);
  assert.match(body.message, /JPEG, PNG, and WebP/);
});

test("rate limits stop repeated requests and security headers are set", () => {
  const limiter = rateLimit({ limit: 1, windowMs: 60_000 });
  const makeRes = () => ({ headers: {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, set(name, value) { if (typeof name === "object") Object.assign(this.headers, name); else this.headers[name] = value; return this; } });
  const req = { baseUrl: "/test", path: "/login", ip: "test-client" };
  const first = makeRes();
  let next = 0;
  limiter(req, first, () => next++);
  const second = makeRes();
  limiter(req, second, () => next++);
  assert.equal(next, 1);
  assert.equal(second.code, 429);
  assert.ok(second.headers["Retry-After"]);
  const headers = makeRes();
  securityHeaders({}, headers, () => {});
  assert.equal(headers.headers["X-Frame-Options"], "DENY");
  assert.equal(headers.headers["X-Content-Type-Options"], "nosniff");
});

test("uploaded image bytes must match an allowed image format", async () => {
  const image = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } }).png().toBuffer();
  const run = (buffer) => new Promise((resolve) => upload.validateImageSignatures({ files: [{ buffer }] }, {}, (error) => resolve(error)));
  assert.equal(await run(image), undefined);
  assert.equal((await run(Buffer.from("not an image"))).code, "INVALID_FILE_TYPE");
});

test("stored login token values are irreversible hashes", () => {
  const token = "test.jwt.token";
  const hashed = hashToken(token);
  assert.notEqual(hashed, token);
  assert.equal(hashed, hashToken(token));
  assert.match(hashed, /^[a-f0-9]{64}$/);
});

test("unexpected server errors do not disclose internal messages", () => {
  const res = {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const logError = console.error;
  console.error = () => {};
  try {
    errorHandler(new Error("mongodb://user:secret@internal"), {}, res, () => {});
  } finally {
    console.error = logError;
  }
  assert.equal(res.code, 500);
  assert.doesNotMatch(res.body.message, /secret|mongodb/);
});
