const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { User } = require("../models/user.model");
const { Product } = require("../models/product.model");
const { Order } = require("../models/order.model");
const { Cart } = require("../models/cart.model");
const { validate } = require("../middleware/validate.middleware");
const { getProductsQuerySchema } = require("../validators/product.validator");
const { updateUserSchema } = require("../validators/user.validator");
const { createCategorySchema, updateCategorySchema } = require("../validators/category.validator");
const { googleLogin, forgotPassword } = require("../controllers/auth.controller");
const { updateProduct } = require("../controllers/product.controller");
const { updateOrderStatus, updateUserRole } = require("../controllers/admin.controller");
const { addToCart } = require("../controllers/cart.controller");
const { createOrder } = require("../controllers/order.controller");
const { completePaidOrder } = require("../utils/completePaidOrder");
const { cancelOrder } = require("../utils/cancelOrder");
const razorpayConfig = require("../config/razorpay");
const nodemailerConfig = require("../config/nodemailer");
const authRouter = require("../routes/auth.route");
const { OAuth2Client } = require("google-auth-library");

const makeRes = () => ({
  code: null,
  body: null,
  status(code) { this.code = code; return this; },
  json(body) { this.body = body; return this; },
});

test("googleLogin selects +googleId and rejects mismatched Google accounts", async () => {
  const origFindOne = User.findOne;
  const origVerify = OAuth2Client.prototype.verifyIdToken;
  const origClientId = process.env.GOOGLE_CLIENT_ID;
  let capturedSelect = "";
  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({ sub: "google-new", email: "user@example.test", email_verified: true }),
  });
  User.findOne = () => ({
    select: async (fields) => {
      capturedSelect = fields;
      return { _id: "u1", email: "user@example.test", googleId: "google-existing" };
    },
  });

  try {
    const res = makeRes();
    await googleLogin({ body: { credential: "x".repeat(30) } }, res);
    assert.match(capturedSelect, /\+googleId/);
    assert.equal(res.code, 409);
  } finally {
    User.findOne = origFindOne;
    OAuth2Client.prototype.verifyIdToken = origVerify;
    if (origClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = origClientId;
  }
});

test("forgotPassword uses only the first origin from CLIENT_URL", async () => {
  const origFindOne = User.findOne;
  const origSendMail = nodemailerConfig.transporter.sendMail;
  const origClientUrl = process.env.CLIENT_URL;
  let sentHtml = "";
  process.env.CLIENT_URL = " , https://shop.example.test/, https://preview.example.test";
  User.findOne = () => ({
    select: async () => ({ email: "user@example.test", save: async () => {} }),
  });
  nodemailerConfig.transporter.sendMail = async (msg) => { sentHtml = msg.html; };

  try {
    const res = makeRes();
    await forgotPassword({ body: { email: "user@example.test" } }, res);
    assert.equal(res.code, 200);
    assert.match(sentHtml, /https:\/\/shop\.example\.test\/reset-password\/[a-f0-9]{64}/);
    assert.doesNotMatch(sentHtml, /preview\.example\.test/);
  } finally {
    User.findOne = origFindOne;
    nodemailerConfig.transporter.sendMail = origSendMail;
    if (origClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = origClientUrl;
  }
});

test("validate writes cleaned query values even when req.query is a getter", () => {
  const req = {};
  Object.defineProperty(req, "query", {
    get: () => ({ search: "  phone  ", limit: "12" }),
    configurable: true,
  });
  let nextCalled = false;
  validate(getProductsQuerySchema, "query")(req, makeRes(), () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.query.search, "phone");
  assert.equal(req.query.limit, 12);
  assert.equal(req.query.page, 1);
});

test("updateProduct rejects discountPrice above existing price when price is omitted", async () => {
  const origFindById = Product.findById;
  let saved = false;
  Product.findById = async () => ({
    price: 500,
    discountPrice: null,
    save: async () => { saved = true; },
  });

  try {
    const res = makeRes();
    await updateProduct({ params: { productId: "p1" }, body: { discountPrice: 999 } }, res);
    assert.equal(res.code, 400);
    assert.equal(saved, false);
  } finally {
    Product.findById = origFindById;
  }
});

test("admin order status and role guards block illegal transitions and last-admin demotion", async () => {
  const origOrderFindById = Order.findById;
  const origUserFindById = User.findById;
  const origUserCount = User.countDocuments;
  const origStartSession = mongoose.startSession;
  let usedSession = false;
  try {
    Order.findById = async () => ({ orderStatus: "Cancelled", paymentMethod: "COD", paymentStatus: "Pending" });
    let res = makeRes();
    await updateOrderStatus({ params: { orderId: "o1" }, body: { orderStatus: "Delivered" } }, res);
    assert.equal(res.code, 400);

    Order.findById = async () => ({ orderStatus: "Pending", paymentMethod: "Razorpay", paymentStatus: "Pending" });
    res = makeRes();
    await updateOrderStatus({ params: { orderId: "o2" }, body: { orderStatus: "Delivered" } }, res);
    assert.equal(res.code, 400);

    mongoose.startSession = async () => ({
      withTransaction: async (fn) => { usedSession = true; return fn(); },
      endSession: async () => {},
    });
    User.findById = () => ({ session: async () => ({ _id: "a1", role: "Admin" }) });
    User.countDocuments = () => ({ session: async () => 1 });
    res = makeRes();
    await updateUserRole({ user: { _id: "a1" }, params: { userId: "a1" }, body: { role: "User" } }, res);
    assert.equal(res.code, 400);

    res = makeRes();
    await updateUserRole({ user: { _id: "a2" }, params: { userId: "a1" }, body: { role: "User" } }, res);
    assert.equal(res.code, 400);
    assert.equal(usedSession, true);
  } finally {
    Order.findById = origOrderFindById;
    User.findById = origUserFindById;
    User.countDocuments = origUserCount;
    mongoose.startSession = origStartSession;
  }
});

test("createProduct destroys uploaded Cloudinary images when Product.create fails", async () => {
  const { Category } = require("../models/category.model");
  const { cloudinary } = require("../config/cloudinary");
  const { createProduct } = require("../controllers/product.controller");
  const origCatFind = Category.findById;
  const origCreate = Product.create;
  const origUploadStream = cloudinary.uploader.upload_stream;
  const origDestroy = cloudinary.uploader.destroy;
  const destroyed = [];

  Category.findById = async () => ({ _id: "c1" });
  Product.create = async () => { throw new Error("db write failed"); };
  cloudinary.uploader.upload_stream = (_opts, cb) => ({
    end: () => cb(null, { secure_url: "https://cdn.test/img.png", public_id: "ShopSphere/products/img1" }),
  });
  cloudinary.uploader.destroy = async (id) => { destroyed.push(id); };

  try {
    const res = makeRes();
    await createProduct({
      body: { name: "Item", description: "A test description", price: 100, category: "c1" },
      files: [{ buffer: Buffer.from("img") }],
    }, res);
    assert.equal(res.code, 500);
    assert.deepEqual(destroyed, ["ShopSphere/products/img1"]);
  } finally {
    Category.findById = origCatFind;
    Product.create = origCreate;
    cloudinary.uploader.upload_stream = origUploadStream;
    cloudinary.uploader.destroy = origDestroy;
  }
});

test("URL schemas reject javascript: and data: URLs and allow https and empty", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,<script>1</script>"]) {
    assert.equal(updateUserSchema.safeParse({ avatar: bad }).success, false);
    assert.equal(createCategorySchema.safeParse({ name: "Test", image: bad }).success, false);
    assert.equal(updateCategorySchema.safeParse({ image: bad }).success, false);
  }
  assert.equal(updateUserSchema.safeParse({ avatar: "https://example.test/a.png" }).success, true);
  assert.equal(updateUserSchema.safeParse({ avatar: "" }).success, true);
  assert.equal(createCategorySchema.safeParse({ name: "Test", image: "https://example.test/c.png" }).success, true);
});

test("profile and order schemas reject invalid phone numbers and postal codes", () => {
  const { shippingAddressSchema } = require("../validators/order.validator");
  assert.equal(updateUserSchema.safeParse({ phone: "not-a-phone" }).success, false);
  assert.equal(updateUserSchema.safeParse({ address: { postalCode: "ABCDEF" } }).success, false);
  assert.equal(updateUserSchema.safeParse({ phone: "+91 98765 43210", address: { postalCode: "110001" } }).success, true);
  assert.equal(updateUserSchema.safeParse({ phone: "", address: { postalCode: "" } }).success, true);
  assert.equal(
    shippingAddressSchema.safeParse({
      name: "Test User",
      phone: "not-a-phone",
      street: "123 Main St",
      city: "Delhi",
      state: "DL",
      postalCode: "ABCDEF",
    }).success,
    false,
  );
  assert.equal(
    shippingAddressSchema.safeParse({
      name: "Test User",
      phone: "9876543210",
      street: "123 Main St",
      city: "Delhi",
      state: "DL",
      postalCode: "110001",
    }).success,
    true,
  );
});

test("reset-password route rate limit shares one bucket across different tokens", () => {
  const rateLimit = require("../middleware/rateLimit.middleware");
  const layer = authRouter.stack.find((entry) => entry.route?.path === "/reset-password/:token");
  assert.ok(layer);
  const limiter = rateLimit({ limit: 1, windowMs: 60_000 });
  let nextCount = 0;
  const req1 = { baseUrl: "/api/auth", path: "/reset-password/tok1", route: { path: "/reset-password/:token" }, ip: "1.2.3.4" };
  const req2 = { baseUrl: "/api/auth", path: "/reset-password/tok2", route: { path: "/reset-password/:token" }, ip: "1.2.3.4" };
  const res1 = makeRes();
  res1.set = () => {};
  const res2 = makeRes();
  res2.set = () => {};
  limiter(req1, res1, () => nextCount++);
  limiter(req2, res2, () => nextCount++);
  assert.equal(nextCount, 1);
  assert.equal(res2.code, 429);
});

test("addToCart upserts and retries atomically without rewriting cart.items", async () => {
  const origProductFindOne = Product.findOne;
  const origCartUpdate = Cart.findOneAndUpdate;
  const origCartUpdateOne = Cart.updateOne;
  let calls = 0;
  let saveCalled = false;
  let totalsUpdate = null;
  Product.findOne = async () => ({ _id: "p1", isActive: true, stock: 5 });
  Cart.findOneAndUpdate = async (filter, update) => {
    calls++;
    if (update.$setOnInsert) return { _id: "c1", items: [] };
    if (calls === 2) return null; // Not in cart yet.
    if (calls === 3) return null; // Concurrent request inserted it first.
    return {
      _id: "c1",
      items: [{ product: "p1", quantity: 2 }],
      save: async () => { saveCalled = true; },
      populate: async () => {},
    };
  };
  Cart.updateOne = async (_filter, update) => { totalsUpdate = update; };
  const origProductFind = Product.find;
  Product.find = async () => [{ _id: "p1", price: 100, discountPrice: null, stock: 5, isActive: true }];

  try {
    const res = makeRes();
    await addToCart({ user: { _id: "u1" }, body: { productId: "p1", quantity: 2 } }, res);
    assert.equal(res.code, 200);
    assert.equal(calls, 4);
    assert.equal(saveCalled, false);
    assert.deepEqual(totalsUpdate, { $set: { totalItems: 2, totalPrice: 200 } });
  } finally {
    Product.findOne = origProductFindOne;
    Product.find = origProductFind;
    Cart.findOneAndUpdate = origCartUpdate;
    Cart.updateOne = origCartUpdateOne;
  }
});

test("createOrder and completePaidOrder reject inactive products", async () => {
  const origCartFindOne = Cart.findOne;
  const origStartSession = mongoose.startSession;
  const origOrderFindOne = Order.findOne;
  const origProductUpdateOne = Product.updateOne;
  let capturedFilter = null;

  Cart.findOne = () => ({
    populate: async () => ({ items: [{ product: { _id: "p1", name: "Old", isActive: false, stock: 5 }, quantity: 1 }] }),
  });

  try {
    const res = makeRes();
    await createOrder({ user: { _id: "u1" }, body: { shippingAddress: { name: "A" }, paymentMethod: "Razorpay" } }, res);
    assert.equal(res.code, 404);

    mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} });
    Order.findOne = () => ({
      session: async () => ({
        _id: "o1",
        orderStatus: "Pending",
        paymentStatus: "Pending",
        inventoryDeducted: false,
        items: [{ product: "p1", name: "Old", quantity: 1 }],
      }),
    });
    Product.updateOne = async (filter) => {
      capturedFilter = filter;
      return { modifiedCount: 0 };
    };

    await assert.rejects(
      () => completePaidOrder({ orderId: "o1", userId: "u1", paymentId: "pay1", signature: "sig1" }),
      { code: "ORDER_INVENTORY_UNAVAILABLE" },
    );
    assert.equal(capturedFilter.isActive, true);
  } finally {
    Cart.findOne = origCartFindOne;
    mongoose.startSession = origStartSession;
    Order.findOne = origOrderFindOne;
    Product.updateOne = origProductUpdateOne;
  }
});

test("cancelOrder reuses a matching pending refund regardless of receipt prefix", async () => {
  const origOrderFindOne = Order.findOne;
  const origOrderUpdateOne = Order.updateOne;
  const origOrderFindById = Order.findById;
  const origStartSession = mongoose.startSession;
  const origGetRazorpay = razorpayConfig.getRazorpay;
  let newRefundCalls = 0;
  const saved = {
    _id: "paid-pending",
    orderStatus: "Cancelled",
    paymentStatus: "Paid",
    razorpayPaymentId: "pay-pending",
    razorpayOrderId: "rp-order-pending",
    totalAmount: 100,
    inventoryDeducted: false,
    items: [],
  };

  Order.findOne = (filter) => (filter.orderStatus ? { session: async () => saved } : Promise.resolve(saved));
  Order.updateOne = async (_filter, update) => {
    Object.assign(saved, update.$set);
    return { modifiedCount: 1 };
  };
  Order.findById = async () => saved;
  mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} });
  razorpayConfig.getRazorpay = () => ({
    payments: {
      // Simulate Razorpay counting the pending full refund inside amount_refunded (remainingAmount === 0).
      fetch: async () => ({ order_id: "rp-order-pending", amount: 10000, amount_refunded: 10000, currency: "INR", status: "captured" }),
      fetchMultipleRefund: async () => ({
        items: [{ id: "rfnd_existing", receipt: "ss_otherhash", status: "pending", amount: 10000 }],
      }),
      refund: async () => { newRefundCalls++; return { id: "rfnd_dup", status: "processed" }; },
    },
  });

  try {
    const result = await cancelOrder({ orderId: saved._id });
    assert.equal(newRefundCalls, 0);
    assert.equal(result.order.razorpayRefundId, "rfnd_existing");
    assert.equal(result.order.paymentStatus, "Refund pending");
  } finally {
    Order.findOne = origOrderFindOne;
    Order.updateOne = origOrderUpdateOne;
    Order.findById = origOrderFindById;
    mongoose.startSession = origStartSession;
    razorpayConfig.getRazorpay = origGetRazorpay;
  }
});
