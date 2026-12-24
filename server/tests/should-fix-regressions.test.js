const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { User } = require("../models/user.model");
const { Product } = require("../models/product.model");
const { Order } = require("../models/order.model");
const { Cart } = require("../models/cart.model");
const { Category } = require("../models/category.model");
const { Review } = require("../models/review.model");
const { getDashboardStats, deleteUser: adminDeleteUser } = require("../controllers/admin.controller");
const { deleteUser } = require("../controllers/user.controller");
const { createReview } = require("../controllers/review.controller");
const { createCategory } = require("../controllers/category.controller");
const { updateProductSchema } = require("../validators/product.validator");
const { createOrder } = require("../controllers/order.controller");
const { verifyResetOtp, resetPassword } = require("../controllers/auth.controller");
const razorpayConfig = require("../config/razorpay");

const makeRes = () => ({
  code: null,
  body: null,
  status(code) { this.code = code; return this; },
  json(body) { this.body = body; return this; },
});

test("getDashboardStats aggregates delivered revenue instead of loading all orders", async () => {
  const origUserCount = User.countDocuments;
  const origProductCount = Product.countDocuments;
  const origCategoryCount = Category.countDocuments;
  const origOrderCount = Order.countDocuments;
  const origOrderAggregate = Order.aggregate;
  const origOrderFind = Order.find;
  let findCalled = false;

  User.countDocuments = async () => 5;
  Product.countDocuments = async () => 10;
  Category.countDocuments = async () => 3;
  Order.countDocuments = async () => 4;
  Order.aggregate = async (pipeline) => {
    assert.deepEqual(pipeline[0], { $match: { orderStatus: "Delivered" } });
    return [{ _id: null, totalRevenue: 1234.5 }];
  };
  Order.find = () => { findCalled = true; throw new Error("Order.find should not be called"); };

  try {
    const res = makeRes();
    await getDashboardStats({}, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.data.totalRevenue, 1234.5);
    assert.equal(findCalled, false);
  } finally {
    User.countDocuments = origUserCount;
    Product.countDocuments = origProductCount;
    Category.countDocuments = origCategoryCount;
    Order.countDocuments = origOrderCount;
    Order.aggregate = origOrderAggregate;
    Order.find = origOrderFind;
  }
});

test("createReview aggregates rating with ObjectId and returns 409 on duplicate key", async () => {
  const origProductFindById = Product.findById;
  const origReviewFindOne = Review.findOne;
  const origReviewCreate = Review.create;
  const origReviewAggregate = Review.aggregate;
  const origProductUpdate = Product.findByIdAndUpdate;
  const origReviewFindById = Review.findById;
  const productId = "507f1f77bcf86cd799439011";
  let aggPipeline;
  let updatedStats;

  Product.findById = async () => ({ _id: productId });
  Review.findOne = async () => null;
  Review.create = async () => ({ _id: "r1" });
  Review.aggregate = async (pipeline) => {
    aggPipeline = pipeline;
    return [{ _id: null, numReviews: 2, rating: 4.5 }];
  };
  Product.findByIdAndUpdate = async (_id, data) => { updatedStats = data; };
  Review.findById = () => ({ populate: async () => ({ _id: "r1" }) });

  try {
    let res = makeRes();
    await createReview({ user: { _id: "u1" }, params: { productId }, body: { rating: 5, comment: "Great product" } }, res);
    assert.equal(res.code, 201);
    assert.equal(aggPipeline[0].$match.product instanceof mongoose.Types.ObjectId, true);
    assert.deepEqual(updatedStats, { rating: 4.5, numReviews: 2 });

    Review.create = async () => { const err = new Error("dup"); err.code = 11000; throw err; };
    res = makeRes();
    await createReview({ user: { _id: "u1" }, params: { productId }, body: { rating: 5, comment: "Great product" } }, res);
    assert.equal(res.code, 409);
  } finally {
    Product.findById = origProductFindById;
    Review.findOne = origReviewFindOne;
    Review.create = origReviewCreate;
    Review.aggregate = origReviewAggregate;
    Product.findByIdAndUpdate = origProductUpdate;
    Review.findById = origReviewFindById;
  }
});

test("createCategory returns 409 on duplicate key error", async () => {
  const origFindOne = Category.findOne;
  const origCreate = Category.create;
  Category.findOne = async () => null;
  Category.create = async () => { const err = new Error("dup"); err.code = 11000; throw err; };

  try {
    const res = makeRes();
    await createCategory({ body: { name: "Books" } }, res);
    assert.equal(res.code, 409);
  } finally {
    Category.findOne = origFindOne;
    Category.create = origCreate;
  }
});

test("updateProductSchema turns empty discountPrice string into null", () => {
  const parsed = updateProductSchema.safeParse({ discountPrice: "" });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.discountPrice, null);
});

test("deleting a user also deletes their cart", async () => {
  const origFindById = User.findById;
  const origDeleteUser = User.findByIdAndDelete;
  const origDeleteCart = Cart.deleteOne;
  const deletedCarts = [];

  User.findById = async (id) => ({ _id: id, role: "User" });
  User.findByIdAndDelete = async () => ({});
  Cart.deleteOne = async (filter) => { deletedCarts.push(filter.user); };

  try {
    await deleteUser({ user: { _id: "u1" } }, makeRes());
    await adminDeleteUser({ params: { userId: "u2" } }, makeRes());
    assert.deepEqual(deletedCarts, ["u1", "u2"]);
  } finally {
    User.findById = origFindById;
    User.findByIdAndDelete = origDeleteUser;
    Cart.deleteOne = origDeleteCart;
  }
});

test("verifyPayment rejects bad signatures and mismatched amounts", async () => {
  const origOrderFindOne = Order.findOne;
  const origGetRazorpay = razorpayConfig.getRazorpay;
  const origSecret = process.env.RAZORPAY_KEY_SECRET;
  const origKeyId = process.env.RAZORPAY_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = "test-razorpay-secret";
  process.env.RAZORPAY_KEY_ID = "test-razorpay-key";
  const order = {
    _id: "o1",
    razorpayOrderId: "rp_o1",
    razorpayOrderIds: ["rp_o1"],
    totalAmount: 200,
    paymentStatus: "Pending",
    orderStatus: "Pending",
  };
  Order.findOne = async () => order;
  razorpayConfig.getRazorpay = () => ({
    payments: {
      fetch: async () => ({ order_id: "rp_o1", amount: 10000, currency: "INR", status: "captured" }),
    },
  });
  const paymentControllerPath = require.resolve("../controllers/payment.controller");
  delete require.cache[paymentControllerPath];
  const { verifyPayment: freshVerifyPayment } = require("../controllers/payment.controller");

  try {
    let res = makeRes();
    await freshVerifyPayment({
      user: { _id: "u1" },
      body: { orderId: "o1", razorpayOrderId: "rp_o1", razorpayPaymentId: "pay_1", razorpaySignature: "bad" },
    }, res);
    assert.equal(res.code, 400);

    const validSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update("rp_o1|pay_1")
      .digest("hex");
    res = makeRes();
    await freshVerifyPayment({
      user: { _id: "u1" },
      body: { orderId: "o1", razorpayOrderId: "rp_o1", razorpayPaymentId: "pay_1", razorpaySignature: validSig },
    }, res);
    assert.equal(res.code, 400);
    assert.match(res.body.message, /do not match/);
  } finally {
    Order.findOne = origOrderFindOne;
    razorpayConfig.getRazorpay = origGetRazorpay;
    delete require.cache[paymentControllerPath];
    if (origSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = origSecret;
    if (origKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = origKeyId;
  }
});

test("createOrder computes expected subtotal, shipping, marketplace, and COD fees", async () => {
  const origCartFindOne = Cart.findOne;
  const origOrderCreate = Order.create;
  const origOrderFindById = Order.findById;
  let capturedOrder;

  Cart.findOne = () => ({
    populate: async () => ({
      items: [{ product: { _id: "p1", name: "Item", thumbnail: "", price: 200, discountPrice: 150, stock: 5, isActive: true }, quantity: 2 }],
      save: async () => {},
    }),
  });
  Order.create = async (data) => {
    capturedOrder = Array.isArray(data) ? data[0] : data;
    return { _id: "o1", ...capturedOrder };
  };
  Order.findById = () => ({
    populate: () => ({ populate: async () => ({ _id: "o1", ...capturedOrder }) }),
  });

  try {
    const res = makeRes();
    await createOrder({ user: { _id: "u1" }, body: { shippingAddress: { name: "A" }, paymentMethod: "Razorpay" } }, res);
    assert.equal(res.code, 201);
    assert.equal(capturedOrder.subtotal, 300);
    assert.equal(capturedOrder.shippingFee, 50);
    assert.equal(capturedOrder.marketplaceFee, 5);
    assert.equal(capturedOrder.codFee, 0);
    assert.equal(capturedOrder.totalAmount, 355);
    assert.equal(capturedOrder.inventoryDeducted, false);
  } finally {
    Cart.findOne = origCartFindOne;
    Order.create = origOrderCreate;
    Order.findById = origOrderFindById;
  }
});

test("verifyResetOtp rotates token and resetPassword revokes active loginToken", async () => {
  const origFindOne = User.findOne;
  let userDoc = {
    email: "u@example.test",
    resetPasswordToken: "old-hash",
    resetPasswordOtp: crypto.createHash("sha256").update("123456").digest("hex"),
    resetPasswordExpire: Date.now() + 60_000,
    loginToken: "active-session-hash",
    save: async () => {},
  };
  User.findOne = () => ({ select: async () => userDoc });

  try {
    let res = makeRes();
    await verifyResetOtp({ body: { email: "u@example.test", otp: "123456" } }, res);
    assert.equal(res.code, 200);
    const issuedToken = res.body.data.token;
    assert.equal(userDoc.resetPasswordOtp, undefined);
    assert.equal(userDoc.resetPasswordToken, crypto.createHash("sha256").update(issuedToken).digest("hex"));

    res = makeRes();
    await resetPassword({ params: { token: issuedToken }, body: { password: "new-password-123" } }, res);
    assert.equal(res.code, 200);
    assert.equal(userDoc.loginToken, undefined);
    assert.equal(userDoc.resetPasswordToken, undefined);
  } finally {
    User.findOne = origFindOne;
  }
});
