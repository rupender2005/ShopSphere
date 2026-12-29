import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button,
  Box,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  Chip,
  Step,
  StepLabel,
  Stepper,
} from "@mui/material";
import orderService from "../../services/orderService";
import Loader from "../../components/common/Loader";
import PaymentButton from "../../components/checkout/PaymentButton";
import ApiError from "../../components/common/ApiError";
import { formatINR } from "../../utils/format";

const deliverySteps = ["Order placed", "Confirmed", "Processing", "Shipped", "Delivered"];

const OrderHistory = () => {
  const navigate = useNavigate();
  const [o, setO] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await orderService.getMyOrders();
      setO(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load your orders.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadOrders();
  }, [loadOrders]);
  if (loading) return <Loader fullScreen />;
  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography variant="h3" fontWeight={800} mb={4}>
        My orders
      </Typography>
      {error ? (
        <ApiError message={error} onRetry={loadOrders} />
      ) : !o.length ? (
        <Paper sx={{ p: { xs: 4, sm: 6 }, textAlign: "center" }}>
          <Typography variant="h6" fontWeight={700}>
            No orders yet
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 2.5 }}>
            You haven&apos;t placed any orders yet.
          </Typography>
          <Button component={Link} to="/products" variant="contained">
            Start shopping
          </Button>
        </Paper>
      ) : (
        o.map((x) => (
          <Paper key={x._id} sx={{ p: 3, mb: 2 }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              gap={2}
            >
              <BoxTitle id={x._id} />
              <Chip label={x.orderStatus} />
            </Stack>
            <Typography color="text.secondary" mt={1}>
              {new Date(x.createdAt).toLocaleString()}
            </Typography>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "flex-start", sm: "center" }}
              gap={1}
              sx={{ mt: 2 }}
            >
              <Typography variant="body2" fontWeight={700}>
                Payment
              </Typography>
              <Chip
                size="small"
                label={`${x.paymentMethod}: ${x.paymentStatus}`}
                color={
                  x.paymentStatus === "Paid"
                    ? "success"
                    : x.paymentStatus === "Refund pending"
                      ? "warning"
                      : "default"
                }
              />
            </Stack>
            {x.orderStatus === "Cancelled" ? (
              <Typography color="text.secondary" variant="body2" sx={{ mt: 2 }}>
                This order was cancelled.
              </Typography>
            ) : (
              <BoxProgress status={x.orderStatus} />
            )}
            <Typography fontWeight={700} mt={2}>
              {formatINR(x.totalAmount)}
            </Typography>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "flex-start" }}
              gap={1.5}
              sx={{ mt: 2 }}
            >
              <Button component={Link} to={`/orders/${x._id}`} variant="outlined">
                View order
              </Button>
              {x.paymentMethod === "Razorpay" &&
                x.paymentStatus === "Pending" &&
                x.orderStatus === "Pending" && (
                  <PaymentButton
                    orderId={x._id}
                    onSuccess={() => navigate(`/order-success?id=${x._id}`)}
                  />
                )}
            </Stack>
          </Paper>
        ))
      )}
    </Container>
  );
};

const BoxProgress = ({ status }) => {
  const activeStep = Math.max(deliverySteps.indexOf(status), 0);
  const progressValue = ((activeStep + 1) / deliverySteps.length) * 100;
  return (
    <Box sx={{ mt: 2 }} aria-label={`Delivery progress: ${status}`}>
      <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>
        Delivery progress: {status}
      </Typography>
      <Box sx={{ display: { xs: "block", sm: "none" } }}>
        <LinearProgress
          variant="determinate"
          value={progressValue}
          sx={{ height: 8, borderRadius: 4, mb: 0.75 }}
        />
        <Typography variant="caption" color="text.secondary">
          Step {activeStep + 1} of {deliverySteps.length} · {deliverySteps[activeStep]}
        </Typography>
      </Box>
      <Box sx={{ display: { xs: "none", sm: "block" } }}>
        <Stepper activeStep={activeStep} alternativeLabel>
          {deliverySteps.map((step) => (
            <Step key={step}>
              <StepLabel
                sx={{
                  "& .MuiStepLabel-label": {
                    fontSize: "0.75rem",
                  },
                }}
              >
                {step}
              </StepLabel>
            </Step>
          ))}
        </Stepper>
      </Box>
    </Box>
  );
};

const BoxTitle = ({ id }) => (
  <Typography fontWeight={800}>Order #{id.slice(-8)}</Typography>
);
export default OrderHistory;
