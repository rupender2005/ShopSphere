import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Container, Typography, Box, Button } from "@mui/material";
import categoryService from "../../services/categoryService";
import productService from "../../services/productService";
import ProductCard from "../../components/product/ProductCard";
import Loader from "../../components/common/Loader";
import ApiError from "../../components/common/ApiError";
const CategoryProducts = () => {
  const { id } = useParams();
  const [category, setCategory] = useState(null),
    [products, setProducts] = useState([]),
    [page, setPage] = useState(1),
    [totalPages, setTotalPages] = useState(1),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    setPage(1);
  }, [id]);
  const loadCategory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [categoryResponse, productsResponse] = await Promise.all([
        categoryService.getCategory(id),
        productService.getProducts({ category: id, page, limit: 24 }),
      ]);
      setCategory(categoryResponse.data);
      setProducts(productsResponse.data?.products || []);
      setTotalPages(Math.max(productsResponse.data?.totalPages || 1, 1));
    } catch (requestError) {
      setError(requestError.message || "Unable to load this category.");
    } finally {
      setLoading(false);
    }
  }, [id, page]);
  useEffect(() => {
    loadCategory();
  }, [loadCategory]);
  return (
    <Container maxWidth="lg" sx={{ py: 6 }}>
      {loading ? (
        <Loader />
      ) : error ? (
        <ApiError message={error} onRetry={loadCategory} />
      ) : (
        <>
          <Typography variant="h3" fontWeight={800}>
            {category?.name || "Category"}
          </Typography>
          <Typography color="text.secondary" mb={4}>
            {category?.description}
          </Typography>
          {products.length ? (
            <>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))",
                  gap: 3,
                }}
              >
                {products.map((p) => (
                  <ProductCard key={p._id} data={p} />
                ))}
              </Box>
              {totalPages > 1 && (
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 2,
                    mt: 5,
                  }}
                >
                  <Button
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Previous
                  </Button>
                  <Typography>
                    Page {page} of {totalPages}
                  </Typography>
                  <Button
                    disabled={page >= totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </Box>
              )}
            </>
          ) : (
            <>
              <Typography>No products in this category.</Typography>
              <Button component={Link} to="/products" sx={{ mt: 2 }}>
                Browse all products
              </Button>
            </>
          )}
        </>
      )}
    </Container>
  );
};
export default CategoryProducts;
