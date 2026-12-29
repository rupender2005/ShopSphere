import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import userService from "../../services/userService";
import useAuthStore from "../../store/authStore";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const Profile = () => {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;

    setForm({
      name: user.name || "",
      phone: user.phone || "",
      street: user.address?.street || "",
      city: user.address?.city || "",
      state: user.address?.state || "",
      postalCode: user.address?.postalCode || "",
      country: user.address?.country || "India",
    });
  }, [user]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await userService.updateUser({
        name: form.name,
        phone: form.phone,
        address: {
          street: form.street,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        },
      });

      // The user service returns the backend response payload:
      // { success, message, data: updatedUser }.
      const updatedUser = response?.data || response;

      // Update the existing authenticated user in Zustand. The token is
      // intentionally preserved, so the user remains logged in.
      updateUser(updatedUser);

      setMessage("Profile saved. Your checkout address will use these details.");
    } catch (serviceError) {
      setError(serviceError.message || "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError("");
    try {
      await userService.deleteUser();
      await logout();
      navigate("/", { replace: true });
    } catch (serviceError) {
      setConfirmDeleteOpen(false);
      setError(serviceError.message || "Failed to delete account");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper sx={{ p: { xs: 3, sm: 5 } }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          gap={2}
          mb={3}
        >
          <Box>
            <Typography variant="h4" fontWeight={800}>
              My profile
            </Typography>
            {user?.email && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {user.email}
              </Typography>
            )}
          </Box>
          <Button component={Link} to="/orders" variant="outlined">
            My orders
          </Button>
        </Stack>

        {message && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            name="name"
            label="Name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            slotProps={{ htmlInput: { minLength: 2, maxLength: 50 } }}
            required
          />
          <TextField
            name="phone"
            label="Phone"
            autoComplete="tel"
            value={form.phone}
            onChange={handleChange}
            slotProps={{ htmlInput: { inputMode: "tel" } }}
          />
          <TextField
            name="street"
            label="Street address"
            autoComplete="street-address"
            value={form.street}
            onChange={handleChange}
            sx={{ gridColumn: { sm: "1 / -1" } }}
          />
          <TextField
            name="city"
            label="City"
            autoComplete="address-level2"
            value={form.city}
            onChange={handleChange}
          />
          <TextField
            name="state"
            label="State"
            autoComplete="address-level1"
            value={form.state}
            onChange={handleChange}
          />
          <TextField
            name="postalCode"
            label="Postal code"
            autoComplete="postal-code"
            value={form.postalCode}
            onChange={handleChange}
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
          />
          <TextField
            name="country"
            label="Country"
            autoComplete="country-name"
            value={form.country}
            onChange={handleChange}
          />

          <Button
            type="submit"
            variant="contained"
            disabled={isSaving}
            sx={{ gridColumn: "1 / -1" }}
          >
            {isSaving ? "Saving..." : "Save changes"}
          </Button>
        </Box>

        <Button color="error" onClick={() => setConfirmDeleteOpen(true)} sx={{ mt: 3 }}>
          Delete account
        </Button>
      </Paper>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete your account?"
        message="This permanently removes your ShopSphere account and saved cart. This action cannot be undone."
        confirmLabel="Delete account"
        busy={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </Container>
  );
};

export default Profile;
