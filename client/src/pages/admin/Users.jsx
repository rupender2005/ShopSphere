import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import ApiError from "../../components/common/ApiError";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getUsers();
      setUsers(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load users.");
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load, reloadKey]);

  const changeRole = async (userId, role) => {
    setBusyUserId(userId);
    setError("");
    setSuccess("");
    try {
      const response = await adminService.updateUserRole(userId, role);
      const updated = response?.data;
      setUsers((current) =>
        current.map((user) =>
          user._id === userId ? { ...user, ...(updated || {}), role } : user,
        ),
      );
      setSuccess(`User role updated to ${role}.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to update this user’s role.");
    } finally {
      setBusyUserId("");
    }
  };

  const removeUser = async () => {
    if (!confirmDelete) return;
    const user = confirmDelete;
    setBusyUserId(user._id);
    setError("");
    setSuccess("");
    try {
      await adminService.deleteUser(user._id);
      setConfirmDelete(null);
      setUsers((current) => current.filter((item) => item._id !== user._id));
      setSuccess(`${user.name || "User"} was deleted.`);
    } catch (requestError) {
      setConfirmDelete(null);
      setError(requestError.message || "Unable to delete this user.");
    } finally {
      setBusyUserId("");
    }
  };

  if (loading) return <Loader />;

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Typography variant="h3" fontWeight={800} mb={4}>
        Users
      </Typography>
      {error && (
        <Box sx={{ mb: 2 }}>
          <ApiError
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </Box>
      )}
      {success && !error && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}
      {users.length === 0 && !error ? (
        <Typography color="text.secondary">There are no users yet.</Typography>
      ) : (
        users.map((user) => (
          <Paper key={user._id} sx={{ p: 3, mb: 2 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              gap={2}
            >
              <Box>
                <Typography fontWeight={800}>
                  {user.name || "Unnamed"}
                </Typography>
                <Typography color="text.secondary">
                  {user.email}
                </Typography>
              </Box>
              <Stack direction="row" gap={1}>
                <Select
                  size="small"
                  aria-label={`Role for ${user.name || user.email}`}
                  value={user.role}
                  disabled={busyUserId === user._id}
                  onChange={(event) =>
                    changeRole(user._id, event.target.value)
                  }
                >
                  <MenuItem value="User">User</MenuItem>
                  <MenuItem value="Admin">Admin</MenuItem>
                </Select>
                {busyUserId === user._id && (
                  <Typography variant="body2" color="text.secondary" alignSelf="center">
                    Saving…
                  </Typography>
                )}
                {user.role !== "Admin" && (
                  <Button
                    color="error"
                    disabled={busyUserId === user._id}
                    onClick={() => setConfirmDelete(user)}
                  >
                    {busyUserId === user._id ? "Deleting…" : "Delete"}
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>
        ))
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete user?"
        message={`Permanently delete ${confirmDelete?.name || confirmDelete?.email || "this user"} and their saved cart?`}
        confirmLabel="Delete user"
        busy={Boolean(confirmDelete && busyUserId === confirmDelete._id)}
        onConfirm={removeUser}
        onClose={() => setConfirmDelete(null)}
      />
    </Container>
  );
};

export default Users;
