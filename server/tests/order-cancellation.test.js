const test = require("node:test");
const assert = require("node:assert/strict");
const isAdmin = require("../middleware/admin.middleware");

const response = () => ({ code: null, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });

test("admin cancellation route middleware rejects non-admin users", () => {
  const res = response();
  let nextCalled = false;
  isAdmin({ user: { role: "User" } }, res, () => { nextCalled = true; });
  assert.equal(res.code, 403);
  assert.equal(nextCalled, false);
});

test("cancellation is claimed once and inventory is restored once", async () => {
  const { Order } = require("../models/order.model");
  const { Product } = require("../models/product.model");
  const mongoose = require("mongoose");
  const saved = { _id: "order-1", orderStatus: "Confirmed", paymentStatus: "Pending", inventoryDeducted: true,
    items: [{ product: "product-1", quantity: 2 }], save: async () => {} };
  let cancelled = false;
  let restored = 0;
  let inventoryClaimed = false;
  const orig = {
    findOneAndUpdate: Order.findOneAndUpdate,
    findOne: Order.findOne,
    updateOne: Order.updateOne,
    findById: Order.findById,
    productUpdateOne: Product.updateOne,
    startSession: mongoose.startSession,
  };
  Order.findOneAndUpdate = async (filter, _update) => {
    if (cancelled) return null;
    cancelled = true;
    saved.orderStatus = "Cancelled";
    return saved;
  };
  Order.findOne = (_filter) => _filter.orderStatus
    ? { session: async () => saved }
    : Promise.resolve(saved);
  Order.updateOne = async () => {
    if (inventoryClaimed) return { modifiedCount: 0 };
    inventoryClaimed = true;
    saved.inventoryDeducted = false;
    return { modifiedCount: 1 };
  };
  Order.findById = async () => saved;
  Product.updateOne = async () => { restored++; };
  mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} });
  const { cancelOrder } = require("../utils/cancelOrder");
  try {
    const first = await cancelOrder({ orderId: "order-1" });
    const second = await cancelOrder({ orderId: "order-1" });
    assert.equal(first.order, saved);
    assert.equal(second.status, 400);
    assert.equal(restored, 1);
  } finally {
    Order.findOneAndUpdate = orig.findOneAndUpdate;
    Order.findOne = orig.findOne;
    Order.updateOne = orig.updateOne;
    Order.findById = orig.findById;
    Product.updateOne = orig.productUpdateOne;
    mongoose.startSession = orig.startSession;
  }
});

test("refund failure leaves a paid order uncancelled and does not restore stock", async () => {
  const { Order } = require("../models/order.model");
  const { Product } = require("../models/product.model");
  const razorpay = require("../config/razorpay");
  const saved = { _id: "paid-1", orderStatus: "Confirmed", paymentStatus: "Paid", razorpayPaymentId: "pay-test",
    totalAmount: 100, inventoryDeducted: true, items: [], save: async () => {} };
  let restored = 0;
  const orig = {
    findOne: Order.findOne,
    findOneAndUpdate: Order.findOneAndUpdate,
    productUpdateOne: Product.updateOne,
    getRazorpay: razorpay.getRazorpay,
  };
  Order.findOne = async () => ({ orderStatus: "Confirmed" });
  Order.findOneAndUpdate = async (_filter, update) => { saved.orderStatus = update.$set.orderStatus; return saved; };
  Product.updateOne = async () => { restored++; };
  razorpay.getRazorpay = () => ({ payments: { refund: async () => { throw new Error("test refund failure"); } } });
  const { cancelOrder } = require("../utils/cancelOrder");
  try {
    const result = await cancelOrder({ orderId: "paid-1" });
    assert.equal(result.status, 502);
    assert.equal(saved.orderStatus, "Confirmed");
    assert.equal(restored, 0);
  } finally {
    Order.findOne = orig.findOne;
    Order.findOneAndUpdate = orig.findOneAndUpdate;
    Product.updateOne = orig.productUpdateOne;
    razorpay.getRazorpay = orig.getRazorpay;
  }
});

test("failed refunds can retry safely and repeated cancellation cannot refund twice", async () => {
  const { Order } = require("../models/order.model");
  const { Product } = require("../models/product.model");
  const mongoose = require("mongoose");
  const razorpay = require("../config/razorpay");
  const saved = { _id: "paid-2", orderStatus: "Confirmed", paymentStatus: "Paid", razorpayPaymentId: "pay-test-2",
    razorpayOrderId: "rp-order-2", totalAmount: 100, inventoryDeducted: true,
    items: [{ product: "product-2", quantity: 1 }], save: async () => {} };
  let refundCalls = 0;
  let restored = 0;
  let refundAttempt = 0;
  const orig = {
    findOne: Order.findOne,
    findOneAndUpdate: Order.findOneAndUpdate,
    updateOne: Order.updateOne,
    findById: Order.findById,
    productUpdateOne: Product.updateOne,
    startSession: mongoose.startSession,
    getRazorpay: razorpay.getRazorpay,
  };
  Order.findOne = (filter) => filter.orderStatus
    ? { session: async () => saved }
    : Promise.resolve(saved);
  Order.findOneAndUpdate = async (_filter, update) => { Object.assign(saved, update.$set); return saved; };
  Order.updateOne = async (_filter, update) => {
    if (update.$inc) {
      refundAttempt += update.$inc.razorpayRefundAttempt;
      saved.razorpayRefundAttempt = refundAttempt;
    }
    else Object.assign(saved, update.$set);
    return { modifiedCount: 1 };
  };
  Order.findById = async () => saved;
  Product.updateOne = async () => { restored++; };
  mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} });
  razorpay.getRazorpay = () => ({ payments: {
    fetch: async () => ({ order_id: "rp-order-2", amount: 10000, amount_refunded: 0, currency: "INR", status: "captured" }),
    fetchMultipleRefund: async () => ({ items: [] }),
    refund: async (_id, request) => {
      refundCalls++;
      return { id: `refund-test-${refundCalls}`, status: refundCalls === 1 ? "failed" : "processed", receipt: request.receipt };
    },
  } });
  const { cancelOrder } = require("../utils/cancelOrder");
  try {
    const failed = await cancelOrder({ orderId: saved._id });
    const first = await cancelOrder({ orderId: saved._id });
    const second = await cancelOrder({ orderId: saved._id });
    assert.equal(failed.status, 502);
    assert.equal(first.order.paymentStatus, "Refunded");
    assert.equal(second.status, 400);
    assert.equal(refundAttempt, 1);
    assert.equal(refundCalls, 2);
    assert.equal(restored, 1);
  } finally {
    Order.findOne = orig.findOne;
    Order.findOneAndUpdate = orig.findOneAndUpdate;
    Order.updateOne = orig.updateOne;
    Order.findById = orig.findById;
    Product.updateOne = orig.productUpdateOne;
    mongoose.startSession = orig.startSession;
    razorpay.getRazorpay = orig.getRazorpay;
  }
});
