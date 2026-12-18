import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import AuthLayout from "./layouts/AuthLayout";
import AdminLayout from "./layouts/AdminLayout";

import ProtectedRoute from "./components/common/ProtectedRoute";
import AdminRoute from "./components/common/AdminRoute";
import Loader from "./components/common/Loader";

import useAuthStore from "./store/authStore";

// Public pages
import Home from "./pages/Home";

// Auth pages
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

const Products = lazy(() => import("./pages/product/Products"));
const ProductDetail = lazy(() => import("./pages/product/ProductDetail"));
const CategoryProducts = lazy(() => import("./pages/category/CategoryProducts"));
const StoreInfo = lazy(() => import("./pages/StoreInfo"));
const Cart = lazy(() => import("./pages/cart/Cart"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminProducts = lazy(() => import("./pages/admin/Products"));
const AdminCategories = lazy(() => import("./pages/admin/Categories"));
const AdminOrders = lazy(() => import("./pages/admin/Orders"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminReviews = lazy(() => import("./pages/admin/Reviews"));

const Checkout = lazy(() => import("./pages/checkout/Checkout"));
const OrderSuccess = lazy(() => import("./pages/checkout/OrderSuccess"));
const Profile = lazy(() => import("./pages/account/Profile"));
const OrderHistory = lazy(() => import("./pages/account/OrderHistory"));
const OrderDetail = lazy(() => import("./pages/account/OrderDetail"));
const NotFound = lazy(() => import("./pages/NotFound"));

const PageBoundary = ({ children }) => (
  <Suspense fallback={<Loader text="Loading page..." />}>
    {children}
  </Suspense>
);

const App = () => {
  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  const isInitialized = useAuthStore((state) => state.isInitialized);

  useEffect(() => {
    initializeAuth().catch(() => {
      // initializeAuth already handles and stores the error.
      // App only needs to continue after auth initialization.
    });
  }, [initializeAuth]);

  if (!isInitialized) {
    return <Loader fullScreen text="Loading ShopSphere..." size={40} />;
  }

  return (
    <Routes>
      {/* Public storefront */}
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<PageBoundary><Products /></PageBoundary>} />
        <Route path="products/:id" element={<PageBoundary><ProductDetail /></PageBoundary>} />
        <Route path="categories/:id" element={<PageBoundary><CategoryProducts /></PageBoundary>} />
        <Route path="help/:topic" element={<PageBoundary><StoreInfo /></PageBoundary>} />

        <Route path="cart" element={<PageBoundary><Cart /></PageBoundary>} />

        <Route path="*" element={<PageBoundary><NotFound /></PageBoundary>} />
      </Route>

      {/* Authentication */}
      <Route element={<AuthLayout />}>
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password/:token" element={<ResetPassword />} />
      </Route>

      {/* Protected customer routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="checkout" element={<PageBoundary><Checkout /></PageBoundary>} />
          <Route path="order-success" element={<PageBoundary><OrderSuccess /></PageBoundary>} />
          <Route path="profile" element={<PageBoundary><Profile /></PageBoundary>} />
          <Route path="orders" element={<PageBoundary><OrderHistory /></PageBoundary>} />
          <Route path="orders/:id" element={<PageBoundary><OrderDetail /></PageBoundary>} />
        </Route>

        {/* Protected admin routes */}
        <Route element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="admin" element={<PageBoundary><Dashboard /></PageBoundary>} />
            <Route path="admin/products" element={<PageBoundary><AdminProducts /></PageBoundary>} />
            <Route path="admin/categories" element={<PageBoundary><AdminCategories /></PageBoundary>} />
            <Route path="admin/orders" element={<PageBoundary><AdminOrders /></PageBoundary>} />
            <Route path="admin/users" element={<PageBoundary><AdminUsers /></PageBoundary>} />
            <Route path="admin/reviews" element={<PageBoundary><AdminReviews /></PageBoundary>} />
          </Route>
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
