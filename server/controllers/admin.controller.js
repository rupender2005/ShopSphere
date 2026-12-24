const mongoose = require("mongoose");
const { User } = require("../models/user.model");
const { Product } = require("../models/product.model");
const { Order } = require("../models/order.model");
const { Category } = require("../models/category.model");
const { Cart } = require("../models/cart.model");
const { ResponseHandler } = require("../utils/responseHandler");
const { cancelOrder } = require("../utils/cancelOrder");

// Get Dashboard Stats
const getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({
      role: "User",
    });

    const totalProducts = await Product.countDocuments({
      isActive: true,
    });

    const totalCategories = await Category.countDocuments({
      isActive: true,
    });

    const totalOrders = await Order.countDocuments();

    const [revenueResult] = await Order.aggregate([
      { $match: { orderStatus: "Delivered" } },
      { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" } } },
    ]);
    const totalRevenue = revenueResult?.totalRevenue || 0;

    const pendingOrders = await Order.countDocuments({
      orderStatus: "Pending",
    });

    return ResponseHandler(
      res,
      200,
      true,
      "Dashboard stats fetched successfully",
      {
        totalUsers,
        totalProducts,
        totalCategories,
        totalOrders,
        totalRevenue,
        pendingOrders,
      },
    );
  } catch (error) {
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

// Get All Users
const getUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password -loginToken -resetPasswordToken -resetPasswordExpire")
      .sort({ createdAt: -1 });

    return ResponseHandler(res, 200, true, "Users fetched successfully", users);
  } catch (error) {
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

// Get All Orders
const getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .populate("items.product", "name thumbnail")
      .sort({ createdAt: -1 });

    return ResponseHandler(
      res,
      200,
      true,
      "Orders fetched successfully",
      orders,
    );
  } catch (error) {
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

// Update Order Status
const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    if (!orderStatus) {
      return ResponseHandler(res, 400, false, "Order status is required");
    }

    const validStatuses = [
      "Pending",
      "Confirmed",
      "Processing",
      "Shipped",
      "Delivered",
      "Cancelled",
    ];

    if (!validStatuses.includes(orderStatus)) {
      return ResponseHandler(res, 400, false, "Invalid order status");
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return ResponseHandler(res, 404, false, "Order not found");
    }

    if (orderStatus === "Cancelled") {
      const result = await cancelOrder({ orderId });
      return result.error
        ? ResponseHandler(res, result.status, false, result.error)
        : ResponseHandler(res, 200, true, "Order status updated successfully", result.order);
    }

    if (["Cancelled", "Delivered"].includes(order.orderStatus) && orderStatus !== order.orderStatus) {
      return ResponseHandler(res, 400, false, `Cannot change status of a ${order.orderStatus.toLowerCase()} order`);
    }

    if (
      order.paymentMethod === "Razorpay" &&
      order.paymentStatus !== "Paid" &&
      ["Confirmed", "Processing", "Shipped", "Delivered"].includes(orderStatus)
    ) {
      return ResponseHandler(res, 400, false, "Unpaid Razorpay order cannot move past Pending");
    }

    order.orderStatus = orderStatus;

    if (orderStatus === "Delivered") {
      order.deliveredAt = new Date();
    }

    await order.save();

    return ResponseHandler(
      res,
      200,
      true,
      "Order status updated successfully",
      order,
    );
  } catch (error) {
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

// Update User Role
const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!role) {
      return ResponseHandler(res, 400, false, "Role is required");
    }

    if (!["Admin", "User"].includes(role)) {
      return ResponseHandler(res, 400, false, "Invalid role");
    }

    if (String(req.user._id) === String(userId) && role !== "Admin") {
      return ResponseHandler(res, 400, false, "You cannot remove your own admin role");
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const user = await User.findById(userId).session(session);
        if (!user) {
          const err = new Error("User not found");
          err.statusCode = 404;
          throw err;
        }
        if (user.role === "Admin" && role !== "Admin") {
          const adminCount = await User.countDocuments({ role: "Admin" }).session(session);
          if (adminCount <= 1) {
            const err = new Error("Cannot demote the last admin");
            err.statusCode = 400;
            throw err;
          }
        }
        user.role = role;
        await user.save({ session });
      });
    } finally {
      await session.endSession();
    }

    const updatedUser = await User.findById(userId).select(
      "-password -loginToken -resetPasswordToken -resetPasswordExpire",
    );

    return ResponseHandler(
      res,
      200,
      true,
      "User role updated successfully",
      updatedUser,
    );
  } catch (error) {
    if (error?.statusCode) {
      return ResponseHandler(res, error.statusCode, false, error.message);
    }
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

// Delete User
const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);

    if (!user) {
      return ResponseHandler(res, 404, false, "User not found");
    }

    if (user.role === "Admin") {
      return ResponseHandler(res, 400, false, "Admin user cannot be deleted");
    }

    await User.findByIdAndDelete(userId);
    await Cart.deleteOne({ user: userId });

    return ResponseHandler(res, 200, true, "User deleted successfully");
  } catch (error) {
    return ResponseHandler(
      res,
      500,
      false,
      "Error in server > controllers > admin",
    );
  }
};

module.exports = {
  getDashboardStats,
  getUsers,
  getOrders,
  updateOrderStatus,
  updateUserRole,
  deleteUser,
};
