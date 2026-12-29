import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import productService from "../services/productService";
import categoryService from "../services/categoryService";
import ProductCard from "../components/product/ProductCard";
import ProductGridSkeleton from "../components/product/ProductGridSkeleton";
import CategoryCard from "../components/category/CategoryCard";
import ApiError from "../components/common/ApiError";

const Home = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [categoriesError, setCategoriesError] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setProductsError("");
    try {
      const response = await productService.getProducts({ featured: "true", limit: 8 });
      setProducts(response.data?.products || []);
    } catch (error) {
      setProductsError(error.message || "Unable to load featured products.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    setCategoriesError("");
    try {
      const response = await categoryService.getCategories();
      setCategories(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setCategoriesError(error.message || "Unable to load categories.");
    }
  }, []);

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, [loadProducts, loadCategories]);

  return (
    <Box>
      <Box
        sx={{
          bgcolor: "primary.main",
          color: "primary.contrastText",
          py: { xs: 9, md: 13 },
        }}
      >
        <Container maxWidth="lg">
          <Typography
            variant="h2"
            sx={{ fontWeight: 800, maxWidth: 760, mb: 2 }}
          >
            Shop smarter. Live better.
          </Typography>
          <Typography variant="h6" sx={{ maxWidth: 620, opacity: 0.8, mb: 4 }}>
            Discover quality products with a simple, secure shopping experience
            built for ShopSphere.
          </Typography>
          <Button
            component={Link}
            to="/products"
            variant="contained"
            size="large"
            sx={{
              bgcolor: "#fff",
              color: "primary.main",
              "&:hover": { bgcolor: "grey.100" },
            }}
          >
            Shop products
          </Button>
        </Container>
      </Box>

      <Box sx={{ bgcolor: "#f8fafc", py: { xs: 6, md: 8 } }}>
        <Container maxWidth="lg">
          {categoriesError && <ApiError message={categoriesError} onRetry={loadCategories} />}
          {categories.length > 0 && (
            <Box sx={{ mb: { xs: 7, md: 9 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "flex-end" }}
                gap={2}
                sx={{ mb: 3 }}
              >
                <Box>
                  <Typography
                    variant="overline"
                    sx={{
                      fontWeight: 800,
                      letterSpacing: ".13em",
                      color: "primary.main",
                    }}
                  >
                    Browse
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={900}
                    sx={{ letterSpacing: "-.02em" }}
                  >
                    Shop by category
                  </Typography>
                  <Typography
                    color="text.secondary"
                    sx={{ mt: 0.75, maxWidth: 560 }}
                  >
                    Find what you need faster with our hand-picked product
                    categories.
                  </Typography>
                </Box>

                <Button
                  component={Link}
                  to="/products"
                  variant="text"
                  sx={{ fontWeight: 800 }}
                >
                  View all products →
                </Button>
              </Stack>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(1, minmax(0, 1fr))",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                    lg: "repeat(5, minmax(0, 1fr))",
                  },
                  gap: 2.25,
                }}
              >
                {categories.slice(0, 5).map((category, index) => (
                  <CategoryCard
                    key={category._id}
                    category={category}
                    index={index}
                  />
                ))}
              </Box>
              {categories.length > 5 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                  +{categories.length - 5} more {categories.length - 5 === 1 ? "category" : "categories"} available in{" "}
                  <Link to="/products" style={{ textDecoration: "underline", fontWeight: 600 }}>
                    all products
                  </Link>
                  .
                </Typography>
              )}
            </Box>
          )}

          <Box component="section">
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", sm: "flex-end" }}
              gap={2}
              sx={{ mb: 3 }}
            >
              <Box>
                <Typography
                  variant="overline"
                  sx={{
                    fontWeight: 800,
                    letterSpacing: ".13em",
                    color: "primary.main",
                  }}
                >
                  Curated for you
                </Typography>
                <Typography
                  variant="h4"
                  fontWeight={900}
                  sx={{ letterSpacing: "-.02em" }}
                >
                  Featured products
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75 }}>
                  Popular picks worth taking a closer look at.
                </Typography>
              </Box>

              <Button
                component={Link}
                to="/products"
                variant="outlined"
                sx={{ fontWeight: 800 }}
              >
                Browse shop
              </Button>
            </Stack>

            {productsError ? (
              <ApiError message={productsError} onRetry={loadProducts} />
            ) : loading ? (
              <ProductGridSkeleton
                count={8}
                gridTemplateColumns={{
                  xs: "repeat(1, minmax(0, 1fr))",
                  sm: "repeat(2, minmax(0, 1fr))",
                  md: "repeat(3, minmax(0, 1fr))",
                  lg: "repeat(4, minmax(0, 1fr))",
                }}
              />
            ) : products.length === 0 ? (
              <Card
                elevation={0}
                sx={{ border: "1px solid rgba(15,23,42,.08)", borderRadius: 4 }}
              >
                <CardContent sx={{ py: 7, textAlign: "center" }}>
                  <Typography variant="h6" fontWeight={800}>
                    Featured products are on the way
                  </Typography>
                  <Typography color="text.secondary" sx={{ mt: 1, mb: 2.5 }}>
                    Add a few featured products from the admin panel to populate
                    this section.
                  </Typography>
                  <Button component={Link} to="/products" variant="contained">
                    Explore products
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(1, minmax(0, 1fr))",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                    lg: "repeat(4, minmax(0, 1fr))",
                  },
                  gap: { xs: 2, md: 2.5 },
                }}
              >
                {products.map((product) => (
                  <ProductCard key={product._id} data={product} />
                ))}
              </Box>
            )}
          </Box>
        </Container>
      </Box>
    </Box>
  );
};

export default Home;
