import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { Add, Delete, Remove } from "@mui/icons-material";
import useCartStore from "../../store/cartStore";
import useAuthStore from "../../store/authStore";
import Loader from "../../components/common/Loader";
import SafeImage from "../../components/common/SafeImage";
import ApiError from "../../components/common/ApiError";
import { formatINR } from "../../utils/format";

const Cart = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { cart, isLoading, error, fetchCart, updateCartItem, removeFromCart } =
    useCartStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) fetchCart().catch(() => {});
  }, [fetchCart, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <Container maxWidth="sm" sx={{ py: 10, textAlign: "center" }}>
        <Typography variant="h4" fontWeight={800}>
          Sign in to view your cart
        </Typography>
        <Typography color="text.secondary" my={2}>
          Your saved items will appear here once you sign in.
        </Typography>
        <Stack direction="row" spacing={1.5} justifyContent="center">
          <Button component={Link} to="/login?redirect=/cart" variant="contained">
            Sign in
          </Button>
          <Button component={Link} to="/signup?redirect=/cart" variant="outlined">
            Create account
          </Button>
        </Stack>
      </Container>
    );
  }

  // Store actions record failures for the page to display.
  const runAction = async (action) => {
    try {
      await action();
    } catch {
      // The store retains the error and the last successfully loaded cart.
    }
  };
  const retry = () => runAction(fetchCart);
  const adjustmentsNotice = cart?.adjustments?.length > 0 && (
    <Alert severity="warning" sx={{ mb: 3 }}>
      <Typography fontWeight={700}>Your cart was updated due to availability.</Typography>
      {cart.adjustments.map((item) => (
        <Typography key={item.productId} variant="body2">
          {item.reason === "quantity_reduced"
            ? `${item.name || "Product"} was reduced from ${item.previousQuantity} to ${item.quantity}.`
            : `${item.name || "A product"} was removed because it is unavailable.`}
        </Typography>
      ))}
    </Alert>
  );

  if (!cart) {
    if (error && !isLoading) {
      return (
        <Container maxWidth="sm" sx={{ py: 8 }}>
          <ApiError message={error} onRetry={retry} />
        </Container>
      );
    }
    return <Loader fullScreen text="Loading your cart..." />;
  }

  if (!cart.items?.length) {
    return (
      <Container sx={{ py: 10, textAlign: "center" }}>
        {adjustmentsNotice}
        {error && <ApiError message={error} onRetry={retry} />}
        <Typography variant="h3" fontWeight={800}>
          Your cart is empty
        </Typography>
        <Typography color="text.secondary" my={2}>
          Add something you love and it will appear here.
        </Typography>
        <Button component={Link} to="/products" variant="contained">
          Start shopping
        </Button>
      </Container>
    );
  }

  const subtotal = Number(cart.pricing?.subtotal ?? cart.totalPrice) || 0;
  const freeShippingThreshold = Number(cart.pricing?.freeShippingThreshold) || 0;
  const remainingForFreeShipping =
    freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : 0;

  return (
    <Container maxWidth="lg" sx={{ py: 6 }} aria-busy={isLoading}>
      <Typography variant="h3" fontWeight={800} mb={4}>
        Shopping cart
      </Typography>
      {adjustmentsNotice}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} action={
          <Button color="inherit" size="small" disabled={isLoading} onClick={retry}>
            Refresh
          </Button>
        }>
          {error}
        </Alert>
      )}
      <Box sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
        gap: 5,
      }}>
        <Box>
          {cart.items.map((item) => {
            const unitPrice = Number(item.product.discountPrice ?? item.product.price) || 0;
            return (
              <Box key={item.product._id} sx={{
                display: "flex",
                gap: 2,
                alignItems: "center",
                py: 2,
                borderBottom: "1px solid",
                borderColor: "divider",
              }}>
                <SafeImage
                  src={item.product.thumbnail || item.product.images?.[0]}
                  alt={`${item.product.name} product`}
                  sx={{ width: { xs: 70, sm: 100 }, height: { xs: 70, sm: 100 }, objectFit: "cover", borderRadius: 2 }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    component={Link}
                    to={`/products/${item.product._id}`}
                    fontWeight={700}
                    sx={{ "&:hover": { textDecoration: "underline" } }}
                  >
                    {item.product.name}
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    {formatINR(unitPrice)} each
                  </Typography>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mt={1} flexWrap="wrap">
                    <Stack direction="row" alignItems="center" gap={1}>
                      <IconButton size="small" aria-label={`Decrease quantity of ${item.product.name}`}
                        disabled={isLoading || item.quantity <= 1}
                        onClick={() => runAction(() => updateCartItem(item.product._id, item.quantity - 1))}>
                        <Remove />
                      </IconButton>
                      <Typography>{item.quantity}</Typography>
                      <IconButton size="small" aria-label={`Increase quantity of ${item.product.name}`}
                        disabled={isLoading || item.quantity >= item.product.stock}
                        onClick={() => runAction(() => updateCartItem(item.product._id, item.quantity + 1))}>
                        <Add />
                      </IconButton>
                    </Stack>
                    <Typography fontWeight={700}>
                      {formatINR(unitPrice * item.quantity)}
                    </Typography>
                  </Stack>
                </Box>
                <IconButton color="error" disabled={isLoading}
                  aria-label={`Remove ${item.product.name} from cart`}
                  onClick={() => runAction(() => removeFromCart(item.product._id))}>
                  <Delete />
                </IconButton>
              </Box>
            );
          })}
        </Box>
        <Box sx={{ p: 3, bgcolor: "background.paper", borderRadius: 3, border: "1px solid", borderColor: "divider", boxShadow: 1, height: "fit-content" }}>
          <Typography variant="h6" fontWeight={800}>Summary</Typography>
          {freeShippingThreshold > 0 && (
            <Alert
              severity={remainingForFreeShipping === 0 ? "success" : "info"}
              sx={{ mt: 2 }}
            >
              {remainingForFreeShipping === 0
                ? "You’ve unlocked free delivery!"
                : `Add ${formatINR(remainingForFreeShipping)} more for free delivery.`}
            </Alert>
          )}
          <Stack direction="row" justifyContent="space-between" my={2}>
            <Typography>Items</Typography>
            <Typography>{cart.totalItems}</Typography>
          </Stack>
          <Divider />
          <Stack direction="row" justifyContent="space-between" my={2}>
            <Typography variant="h6">Subtotal</Typography>
            <Typography variant="h6">{formatINR(subtotal)}</Typography>
          </Stack>
          <Button fullWidth variant="contained" disabled={isLoading} onClick={() => navigate("/checkout")}>
            Checkout
          </Button>
          <Button component={Link} to="/products" fullWidth sx={{ mt: 1 }}>
            Continue shopping
          </Button>
        </Box>
      </Box>
    </Container>
  );
};

export default Cart;
