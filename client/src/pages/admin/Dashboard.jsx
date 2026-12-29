import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Box, Container, Paper, Typography } from "@mui/material";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import ApiError from "../../components/common/ApiError";
import { formatINR } from "../../utils/format";
const Dashboard = () => {
  const [s, setS] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getDashboardStats();
      setS(response.data);
    } catch (requestError) {
      setError(requestError.message || "Unable to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);
  if (loading) return <Loader />;
  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Typography variant="h3" fontWeight={800} mb={4}>
          Store overview
        </Typography>
        <ApiError message={error} onRetry={loadDashboard} />
      </Container>
    );
  }
  const cards = [
    ["Users", s.totalUsers, "/admin/users"],
    ["Products", s.totalProducts, "/admin/products"],
    ["Categories", s.totalCategories, "/admin/categories"],
    ["Orders", s.totalOrders, "/admin/orders"],
    ["Revenue", formatINR(s.totalRevenue), "/admin/orders"],
    ["Pending", s.pendingOrders, "/admin/orders"],
  ];
  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Typography variant="h3" fontWeight={800} mb={4}>
        Store overview
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
          gap: 3,
        }}
      >
        {cards.map(([k, v, to]) => (
          <Paper
            key={k}
            component={Link}
            to={to}
            sx={{
              p: 3,
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
              "&:hover": {
                transform: "translateY(-2px)",
                boxShadow: 3,
              },
              "&:focus-visible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: 2,
              },
            }}
          >
            <Typography color="text.secondary">{k}</Typography>
            <Typography variant="h4" fontWeight={800} mt={1}>
              {v}
            </Typography>
          </Paper>
        ))}
      </Box>
    </Container>
  );
};
export default Dashboard;
