const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { User } = require("../models/user.model");
const { register } = require("../controllers/auth.controller");
const { protect } = require("../middleware/auth.middleware");
const hashToken = require("../utils/hashToken");

const response = () => ({ status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });

test("registration does not reveal whether an email already exists", async () => {
  const original = User.findOne;
  User.findOne = async () => ({ _id: "existing-user" });
  const res = response();
  try {
    await register({ body: { name: "Existing User", email: "existing@example.test", password: "correct-horse" } }, res);
  } finally {
    User.findOne = original;
  }
  assert.equal(res.code, 201);
  assert.equal(res.body.message, "Registration request received. You can now try signing in.");
  assert.equal(res.body.data, null);
});

test("authentication migrates legacy raw tokens and rejects revoked tokens", async () => {
  const original = User.findById;
  const secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-only-secret";
  const token = jwt.sign({ userId: "test-user" }, process.env.JWT_SECRET, { expiresIn: "1m" });
  const user = { _id: "test-user", loginToken: token, save: async () => {} };
  User.findById = () => ({ select: async () => user });
  let next = false;
  try {
    await protect({ headers: { authorization: `Bearer ${token}` } }, response(), () => { next = true; });
    assert.equal(next, true);
    assert.equal(user.loginToken, hashToken(token));
    user.loginToken = hashToken("revoked token");
    next = false;
    const res = response();
    await protect({ headers: { authorization: `Bearer ${token}` } }, res, () => { next = true; });
    assert.equal(next, false);
    assert.equal(res.code, 401);
  } finally {
    User.findById = original;
    if (secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = secret;
  }
});
