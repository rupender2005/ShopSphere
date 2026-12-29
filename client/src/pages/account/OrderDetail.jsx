import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import orderService from "../../services/orderService";
import Loader from "../../components/common/Loader";
import PaymentButton from "../../components/checkout/PaymentButton";
import ApiError from "../../components/common/ApiError";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import CopyOrderIdButton from "../../components/common/CopyOrderIdButton";
import SafeImage from "../../components/common/SafeImage";
import { formatINR } from "../../utils/format";
const OrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [o, setO] = useState(null),
    [loading, setLoading] = useState(true),
    [cancelling, setCancelling] = useState(false),
    [confirmCancelOpen, setConfirmCancelOpen] = useState(false),
    [error, setError] = useState(""),
    [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setO(null);
    orderService
      .getOrder(id)
      .then((r) => {
        if (active) setO(r.data);
      })
      .catch((e) => {
        if (active) setError(e.message || "Unable to load this order.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);
  if (loading) return <Loader fullScreen />;
  if (!o)
    return (
      <Container sx={{ py: 8 }}>
        <ApiError
          message={error || "Order not found"}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </Container>
    );
  const cancel = async () => {
    setCancelling(true);
    setError("");
    try {
      const r = await orderService.cancelOrder(id);
      setO(r.data);
      setConfirmCancelOpen(false);
    } catch (e) {
      setConfirmCancelOpen(false);
      setError(e.message);
    } finally {
      setCancelling(false);
    }
  };
  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        gap={1}
      >
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Typography variant="h4" fontWeight={800}>
            Order #{o._id.slice(-8)}
          </Typography>
          <CopyOrderIdButton orderId={o._id} />
        </Stack>
        <Typography fontWeight={600}>{o.orderStatus}</Typography>
      </Stack>
      <Typography color="text.secondary" my={1}>
        {new Date(o.createdAt).toLocaleString()}
      </Typography>
      <Typography color="text.secondary">
        Payment: {o.paymentMethod} · {o.paymentStatus}
      </Typography>
      <Divider sx={{ my: 3 }} />
      {o.items?.map((i) => (
        <Stack
          key={i.product?._id || i.name}
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          gap={2}
          sx={{ py: 2 }}
        >
          <Stack direction="row" alignItems="center" gap={2} sx={{ minWidth: 0 }}>
            <SafeImage
              src={i.product?.thumbnail || i.image}
              alt={`${i.name} product`}
              sx={{
                width: 56,
                height: 56,
                flexShrink: 0,
                objectFit: "cover",
                borderRadius: 1.5,
                border: "1px solid",
                borderColor: "divider",
              }}
            />
            <Typography>
              {i.name} × {i.quantity}
            </Typography>
          </Stack>
          <Typography fontWeight={600}>{formatINR(i.price * i.quantity)}</Typography>
        </Stack>
      ))}
      <Divider sx={{ my: 2 }} />
      <Typography>
        Items subtotal: {formatINR(o.subtotal)}
      </Typography>
      <Typography>
        Marketplace fee: {formatINR(o.marketplaceFee || 0)}
      </Typography>
      <Typography>
        Delivery: {Number(o.shippingFee) === 0
          ? "FREE"
          : formatINR(o.shippingFee)}
      </Typography>
      {Number(o.codFee) > 0 && (
        <Typography>
          Cash on Delivery fee: {formatINR(o.codFee)}
        </Typography>
      )}
      <Typography>
        {o.taxIncluded ? "GST included in item prices" : "Tax"}:{" "}
        {formatINR(o.tax)}
      </Typography>
      <Typography variant="h5" fontWeight={800} mt={2}>
        Total: {formatINR(o.totalAmount)}
      </Typography>
      <Paper sx={{ p: 3, mt: 4 }}>
        <Typography fontWeight={800}>Shipping to</Typography>
        <Typography>
          {o.shippingAddress.name}, {o.shippingAddress.phone}
        </Typography>
        <Typography>
          {o.shippingAddress.street}, {o.shippingAddress.city},{" "}
          {o.shippingAddress.state} - {o.shippingAddress.postalCode},{" "}
          {o.shippingAddress.country}
        </Typography>
      </Paper>
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
      <Stack direction="row" gap={2} mt={3}>
        <Button component={Link} to="/orders">
          Back to orders
        </Button>
        {o.paymentMethod === "Razorpay" &&
          o.paymentStatus === "Pending" &&
          o.orderStatus === "Pending" && (
            <PaymentButton
              orderId={o._id}
              onSuccess={() => navigate(`/order-success?id=${o._id}`)}
            />
          )}
        {!["Delivered", "Cancelled"].includes(o.orderStatus) && (
          <Button color="error" disabled={cancelling} onClick={() => setConfirmCancelOpen(true)}>
            {cancelling ? "Cancelling…" : "Cancel order"}
          </Button>
        )}
      </Stack>

      <ConfirmDialog
        open={confirmCancelOpen}
        title={`Cancel order #${o._id.slice(-8)}?`}
        message={
          o.paymentMethod === "Razorpay" && o.paymentStatus === "Paid"
            ? "ShopSphere will request a refund for your paid Razorpay order when the cancellation is accepted."
            : "This order will be cancelled and cannot be reopened."
        }
        confirmLabel="Cancel order"
        busy={cancelling}
        onConfirm={cancel}
        onClose={() => setConfirmCancelOpen(false)}
      />
    </Container>
  );
};
export default OrderDetail;
