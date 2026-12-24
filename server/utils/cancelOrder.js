const mongoose = require("mongoose");
const { Order } = require("../models/order.model");
const { Product } = require("../models/product.model");
const razorpayConfig = require("../config/razorpay");

const cancelOrder = async ({ orderId, userId }) => {
  const owner = userId ? { user: userId } : {};
  const existing = await Order.findOne({ _id: orderId, ...owner });
  if (!existing) return { error: "Order not found", status: 404 };
  if (existing.orderStatus === "Delivered") return { error: "Order cannot be cancelled", status: 400 };

  const resume = existing.orderStatus === "Cancelled" &&
    (existing.inventoryDeducted || existing.paymentStatus === "Paid");
  if (existing.orderStatus === "Cancelled" && !resume) {
    return { error: "Order cannot be cancelled", status: 400 };
  }

  let order = existing;
  const previousStatus = existing.orderStatus;
  if (!resume) {
    order = await Order.findOneAndUpdate(
      { _id: orderId, ...owner, orderStatus: { $nin: ["Cancelled", "Delivered"] } },
      { $set: { orderStatus: "Cancelled", cancelledAt: new Date() } },
      { new: true },
    );
    if (!order) return { error: "Order cannot be cancelled", status: 409 };
  }

  let refund;
  if (order.paymentStatus === "Paid") {
    if (!order.razorpayPaymentId) {
      if (!resume) {
        order.orderStatus = previousStatus;
        order.cancelledAt = null;
        await order.save();
      }
      return { error: "Paid order cannot be cancelled because its payment reference is missing", status: 409 };
    }
    try {
      const razorpay = razorpayConfig.getRazorpay();
      const payment = await razorpay.payments.fetch(order.razorpayPaymentId);
      const knownOrderIds = [order.razorpayOrderId, ...(order.razorpayOrderIds || [])];
      if (!knownOrderIds.includes(payment.order_id) || Number(payment.amount) !== Math.round(order.totalAmount * 100) || payment.currency !== "INR" || (payment.status !== "captured" && payment.captured !== true)) {
        throw new Error("Payment does not match the order");
      }
      const receipt = `cancel_${order._id}_${order.razorpayRefundAttempt || 0}`;
      const remainingAmount = Number(payment.amount) - Number(payment.amount_refunded || 0);
      const existingRefunds = await razorpay.payments.fetchMultipleRefund(order.razorpayPaymentId, { count: 100 });
      refund = existingRefunds.items?.find(
        (item) =>
          item.receipt === receipt ||
          (item.status === "pending" &&
            (Number(item.amount) === remainingAmount ||
              Number(item.amount) === Number(payment.amount))) ||
          (item.status === "processed" && Number(item.amount) === Number(payment.amount)),
      );
      if (!refund) {
        if (remainingAmount <= 0) throw new Error("Payment has already been refunded");
        refund = await razorpay.payments.refund(order.razorpayPaymentId, {
          amount: remainingAmount,
          speed: "normal",
          receipt,
          notes: { orderId: order._id.toString() },
        });
      }
      if (refund?.status === "failed") {
        await Order.updateOne({ _id: order._id }, { $inc: { razorpayRefundAttempt: 1 } });
        throw new Error("Refund failed");
      }
      if (!refund?.id || !["processed", "pending"].includes(refund.status)) throw new Error("Refund was not verified");
    } catch {
      if (!resume) {
        order.orderStatus = previousStatus;
        order.cancelledAt = null;
        await order.save();
      }
      return { error: "Payment refund could not be completed. The order was not cancelled.", status: 502 };
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const current = await Order.findOne({ _id: order._id, orderStatus: "Cancelled" }).session(session);
      if (!current) throw new Error("Order cancellation was interrupted");
      const update = {};
      if (refund) {
        update.razorpayRefundId = refund.id;
        update.paymentStatus = refund.status === "processed" ? "Refunded" : "Refund pending";
      }
      if (current.inventoryDeducted) {
        const claimed = await Order.updateOne(
          { _id: order._id, orderStatus: "Cancelled", inventoryDeducted: true },
          { $set: { ...update, inventoryDeducted: false } },
          { session },
        );
        if (claimed.modifiedCount === 1) {
          for (const item of current.items) {
            await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
          }
        }
      } else if (Object.keys(update).length) {
        await Order.updateOne({ _id: order._id, orderStatus: "Cancelled" }, { $set: update }, { session });
      }
    });
  } finally {
    await session.endSession();
  }
  return { order: await Order.findById(order._id) };
};

module.exports = { cancelOrder };
