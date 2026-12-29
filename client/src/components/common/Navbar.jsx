import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import AppBar from "@mui/material/AppBar";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";

import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import LogoutIcon from "@mui/icons-material/Logout";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";

import useAuthStore from "../../store/authStore";
import useCartStore from "../../store/cartStore";

const navItems = [
  {
    label: "Home",
    path: "/",
  },
  {
    label: "Products",
    path: "/products",
  },
];

const Navbar = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);

  const cart = useCartStore((state) => state.cart);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const cartCount = cart?.totalItems || 0;

  useEffect(() => {
    if (isAuthenticated && !cart) fetchCart().catch(() => {});
  }, [isAuthenticated, cart, fetchCart]);

  const closeDrawer = () => {
    setIsDrawerOpen(false);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const query = searchTerm.trim();
    closeDrawer();
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
  };

  const handleLogout = async () => {
    try {
      await logout();

      closeDrawer();
      navigate("/");
    } catch {
      console.error("Logout failed");
    }
  };

  const linkStyle = {
    color: "text.secondary",
    fontWeight: 500,
    textTransform: "none",
    minWidth: "auto",
    "&.active": {
      color: "text.primary",
      fontWeight: 600,
    },
  };

  const searchForm = (sx) => (
    <Box component="form" onSubmit={handleSearch} role="search" sx={sx}>
      <TextField
        size="small"
        type="search"
        placeholder="Search products…"
        value={searchTerm}
        onChange={(event) => setSearchTerm(event.target.value)}
        slotProps={{
          htmlInput: { "aria-label": "Search products" },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  type="submit"
                  size="small"
                  aria-label="Submit search"
                  edge="end"
                >
                  <SearchIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
    </Box>
  );

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        color="inherit"
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          backgroundColor: "background.paper",
        }}
      >
        <Container maxWidth="xl">
          <Toolbar
            disableGutters
            sx={{
              minHeight: { xs: 64, md: 72 },
              justifyContent: "space-between",
            }}
          >
            {/* Logo */}
            <Typography
              component={Link}
              to="/"
              variant="h6"
              sx={{
                textDecoration: "none",
                color: "text.primary",
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              ShopSphere
            </Typography>

            {/* Desktop navigation */}
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{
                display: { xs: "none", md: "flex" },
                ml: 4,
                flexGrow: 1,
                minWidth: 0,
              }}
            >
              {navItems.map((item) => (
                <Button
                  key={item.path}
                  component={NavLink}
                  to={item.path}
                  end={item.path === "/"}
                  sx={linkStyle}
                >
                  {item.label}
                </Button>
              ))}

              {searchForm({ ml: 2, width: { md: 180, lg: 260 } })}
            </Stack>

            {/* Desktop actions */}
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{
                display: { xs: "none", md: "flex" },
              }}
            >
              <IconButton
                component={Link}
                to="/cart"
                color="inherit"
                aria-label="Shopping cart"
              >
                <Badge
                  badgeContent={cartCount || 0}
                  color="primary"
                  invisible={!cartCount}
                >
                  <ShoppingCartIcon />
                </Badge>
              </IconButton>

              {isAuthenticated ? (
                <>
                  <Button
                    component={NavLink}
                    to="/orders"
                    startIcon={<ReceiptLongIcon />}
                    sx={linkStyle}
                  >
                    Orders
                  </Button>

                  <Button
                    component={NavLink}
                    to="/profile"
                    startIcon={<PersonOutlineIcon />}
                    sx={{ ...linkStyle, maxWidth: 160 }}
                  >
                    <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {user?.name || "Profile"}
                    </Box>
                  </Button>

                  {user?.role === "Admin" && (
                    <Button
                      component={NavLink}
                      to="/admin"
                      startIcon={<AdminPanelSettingsIcon />}
                      sx={linkStyle}
                    >
                      Admin
                    </Button>
                  )}

                  <Button
                    onClick={handleLogout}
                    startIcon={<LogoutIcon />}
                    sx={linkStyle}
                  >
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Button component={Link} to="/login" sx={linkStyle}>
                    Login
                  </Button>

                  <Button component={Link} to="/signup" variant="contained">
                    Sign up
                  </Button>
                </>
              )}
            </Stack>

            {/* Mobile actions */}
            <Stack
              direction="row"
              spacing={0.5}
              alignItems="center"
              sx={{
                display: { xs: "flex", md: "none" },
              }}
            >
              <IconButton
                component={Link}
                to="/cart"
                color="inherit"
                aria-label="Shopping cart"
              >
                <Badge
                  badgeContent={cartCount || 0}
                  color="primary"
                  invisible={!cartCount}
                >
                  <ShoppingCartIcon />
                </Badge>
              </IconButton>

              <IconButton
                onClick={() => setIsDrawerOpen(true)}
                color="inherit"
                aria-label="Open navigation menu"
              >
                <MenuIcon />
              </IconButton>
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      {/* Mobile navigation */}
      <Drawer
        anchor="right"
        open={isDrawerOpen}
        onClose={closeDrawer}
        slotProps={{
          paper: {
            sx: {
              width: { xs: "85%", sm: 360 },
            },
          },
        }}
      >
        <Box sx={{ p: 2 }}>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography variant="h6" fontWeight={700}>
              ShopSphere
            </Typography>

            <IconButton
              onClick={closeDrawer}
              aria-label="Close navigation menu"
            >
              <CloseIcon />
            </IconButton>
          </Stack>
        </Box>

        <Divider />

        {searchForm({ px: 2, pt: 2 })}

        <List sx={{ p: 1.5 }}>
          {navItems.map((item) => (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                component={NavLink}
                to={item.path}
                end={item.path === "/"}
                onClick={closeDrawer}
                sx={{
                  borderRadius: 2,
                  mb: 0.5,
                }}
              >
                {item.label}
              </ListItemButton>
            </ListItem>
          ))}

          <ListItem disablePadding>
            <ListItemButton
              component={NavLink}
              to="/cart"
              onClick={closeDrawer}
              sx={{
                borderRadius: 2,
                mb: 0.5,
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ width: "100%" }}
              >
                <Stack direction="row" alignItems="center" spacing={1.5}>
                  <ShoppingCartIcon fontSize="small" />
                  <span>Cart</span>
                </Stack>
                {cartCount > 0 && (
                  <Chip label={cartCount} size="small" color="primary" />
                )}
              </Stack>
            </ListItemButton>
          </ListItem>

          {isAuthenticated ? (
            <>
              <ListItem disablePadding>
                <ListItemButton
                  component={NavLink}
                  to="/profile"
                  onClick={closeDrawer}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1.5}
                  >
                    <PersonOutlineIcon fontSize="small" />
                    <span>Profile</span>
                  </Stack>
                </ListItemButton>
              </ListItem>

              <ListItem disablePadding>
                <ListItemButton
                  component={NavLink}
                  to="/orders"
                  onClick={closeDrawer}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                  }}
                >
                  Orders
                </ListItemButton>
              </ListItem>

              {user?.role === "Admin" && (
                <ListItem disablePadding>
                  <ListItemButton
                    component={Link}
                    to="/admin"
                    onClick={closeDrawer}
                    sx={{
                      borderRadius: 2,
                      mb: 0.5,
                    }}
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1.5}
                    >
                      <AdminPanelSettingsIcon fontSize="small" />
                      <span>Admin Panel</span>
                    </Stack>
                  </ListItemButton>
                </ListItem>
              )}

              <Divider sx={{ my: 1 }} />

              <ListItem disablePadding>
                <ListItemButton
                  onClick={handleLogout}
                  sx={{
                    borderRadius: 2,
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1.5}
                  >
                    <LogoutIcon fontSize="small" />
                    <span>Logout</span>
                  </Stack>
                </ListItemButton>
              </ListItem>
            </>
          ) : (
            <>
              <ListItem disablePadding>
                <ListItemButton
                  component={NavLink}
                  to="/login"
                  onClick={closeDrawer}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                  }}
                >
                  Login
                </ListItemButton>
              </ListItem>

              <ListItem disablePadding>
                <ListItemButton
                  component={NavLink}
                  to="/signup"
                  onClick={closeDrawer}
                  sx={{
                    borderRadius: 2,
                  }}
                >
                  Sign up
                </ListItemButton>
              </ListItem>
            </>
          )}
        </List>
      </Drawer>
    </>
  );
};

export default Navbar;
