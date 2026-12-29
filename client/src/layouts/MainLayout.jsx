import { Box } from "@mui/material";
import { Outlet } from "react-router-dom";
import Navbar from "../components/common/Navbar";
import Footer from "../components/common/Footer";

const MainLayout = () => {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: "absolute",
          left: -9999,
          top: 8,
          zIndex: (theme) => theme.zIndex.tooltip + 1,
          px: 2,
          py: 1,
          borderRadius: 1.5,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          fontWeight: 600,
          "&:focus": {
            left: 16,
            outline: "2px solid",
            outlineColor: "primary.light",
            outlineOffset: 2,
          },
        }}
      >
        Skip to content
      </Box>

      <Navbar />

      <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1 }}>
        <Outlet />
      </Box>

      <Footer />
    </Box>
  );
};

export default MainLayout;
