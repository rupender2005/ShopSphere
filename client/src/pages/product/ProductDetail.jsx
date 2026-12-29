import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  IconButton,
  Rating,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { Add, Remove, ShoppingCart } from "@mui/icons-material";
import productService from "../../services/productService";
import reviewService from "../../services/reviewService";
import useCartStore from "../../store/cartStore";
import useAuthStore from "../../store/authStore";
import AuthRequiredDialog from "../../components/common/AuthRequiredDialog";
import Loader from "../../components/common/Loader";
import ProductReviews from "../../components/product/ProductReviews";
import SafeImage from "../../components/common/SafeImage";
import { formatINR } from "../../utils/format";

const ProductDetail = () => {
  const { id } = useParams();
  const addToCart = useCartStore((state) => state.addToCart);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsError, setReviewsError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [error, setError] = useState("");
  const [cartNotice, setCartNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setReviewsError("");
    setProduct(null);
    setReviews([]);
    setQuantity(1);
    setSelectedImageIndex(0);
    setCartNotice("");

    Promise.allSettled([
      productService.getProduct(id),
      reviewService.getProductReviews(id),
    ])
      .then(([productResult, reviewResult]) => {
        if (!active) return;

        if (productResult.status === "fulfilled") {
          setProduct(productResult.value.data);
        } else {
          setError(productResult.reason?.message || "Unable to load product.");
        }

        if (reviewResult.status === "fulfilled") {
          setReviews(
            Array.isArray(reviewResult.value.data) ? reviewResult.value.data : [],
          );
        } else {
          setReviewsError(
            reviewResult.reason?.message || "Unable to load reviews.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Loader fullScreen />;

  if (!product) {
    return (
      <Container sx={{ py: 8 }}>
        <Alert severity="error">{error || "Product not found"}</Alert>
      </Container>
    );
  }

  const price = product.discountPrice ?? product.price;
  const hasDiscount =
    product.discountPrice != null &&
    Number(product.discountPrice) < Number(product.price);
  const galleryItems = [];
  const seenImages = new Set();
  (product.images || []).forEach((src, index) => {
    if (src && !seenImages.has(src)) {
      seenImages.add(src);
      galleryItems.push({ src, imageNumber: index + 1 });
    }
  });
  if (product.thumbnail && !seenImages.has(product.thumbnail)) {
    galleryItems.unshift({ src: product.thumbnail, imageNumber: null });
  }
  const activeGalleryItem = galleryItems[selectedImageIndex] || galleryItems[0] || { src: "", imageNumber: null };
  const activeImage = activeGalleryItem.src;
  const activeCredit =
    activeGalleryItem.imageNumber != null
      ? product.imageAttributions?.find(
          (credit) => credit.imageNumber === activeGalleryItem.imageNumber,
        )
      : null;
  const stockCount = Number(product.stock || 0);
  const stockLabel =
    stockCount <= 0
      ? "Out of stock"
      : stockCount <= 5
        ? `Only ${stockCount} left`
        : "In stock";
  const stockColor =
    stockCount <= 0 ? "error" : stockCount <= 5 ? "warning" : "success";

  const addItemToCart = async () => {
    setBusy(true);
    setError("");
    setCartNotice("");

    try {
      await addToCart(product._id, quantity);
      setCartNotice(
        quantity === 1 ? "Added to cart." : `${quantity} items added to cart.`,
      );
    } catch (requestError) {
      setError(
        requestError.message || "Unable to add this product to your cart.",
      );
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }

    await addItemToCart();
  };

  const addAfterAuthentication = addItemToCart;

  const handleReviewCreated = (review) => {
    setReviews((current) => [review, ...current]);
    setProduct((current) =>
      current ? { ...current, numReviews: (current.numReviews || 0) + 1 } : current,
    );
  };

  return (
    <>
      <Container maxWidth="lg" sx={{ py: 6 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: { xs: 4, md: 6 },
          }}
        >
          <Box>
            <SafeImage
              src={activeImage}
              alt={`${product.name} image ${selectedImageIndex + 1}`}
              sx={{
                width: "100%",
                aspectRatio: "1",
                objectFit: "cover",
                borderRadius: 3,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "background.paper",
              }}
            />
            {galleryItems.length > 1 && (
              <Stack
                direction="row"
                spacing={1.25}
                sx={{ mt: 1.5, overflowX: "auto", pb: 0.5 }}
                role="group"
                aria-label="Product image gallery"
              >
                {galleryItems.map(({ src }, index) => {
                  const selected = index === selectedImageIndex;
                  return (
                    <Box
                      key={src}
                      component="button"
                      type="button"
                      aria-label={`View image ${index + 1} of ${galleryItems.length}`}
                      aria-pressed={selected}
                      onClick={() => setSelectedImageIndex(index)}
                      sx={{
                        p: 0,
                        flexShrink: 0,
                        width: 68,
                        height: 68,
                        borderRadius: 2,
                        overflow: "hidden",
                        cursor: "pointer",
                        border: "2px solid",
                        borderColor: selected ? "primary.main" : "divider",
                        bgcolor: "background.paper",
                        opacity: selected ? 1 : 0.78,
                        "&:hover": { opacity: 1 },
                        "&:focus-visible": {
                          outline: "2px solid",
                          outlineColor: "primary.main",
                          outlineOffset: 2,
                        },
                      }}
                    >
                      <SafeImage
                        src={src}
                        alt=""
                        sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    </Box>
                  );
                })}
              </Stack>
            )}
            {activeCredit && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                Photo by{" "}
                <a href={activeCredit.photoUrl} target="_blank" rel="noreferrer">
                  {activeCredit.photographer}
                </a>{" "}
                on <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a>
              </Typography>
            )}
          </Box>

          <Box>
            {product.brand && (
              <Typography
                color="text.secondary"
                sx={{ textTransform: "uppercase", letterSpacing: ".08em" }}
              >
                {product.brand}
              </Typography>
            )}

            <Typography variant="h3" fontWeight={800} my={1}>
              {product.name}
            </Typography>

            <Stack direction="row" spacing={1} alignItems="center">
              <Rating
                value={
                  reviews.length
                    ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
                    : 0
                }
                precision={0.5}
                readOnly
              />
              <Typography variant="body2" color="text.secondary">
                ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
              </Typography>
            </Stack>

            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ my: 3 }}>
              <Typography variant="h4" fontWeight={800}>
                {formatINR(price)}
                {hasDiscount && (
                  <Typography
                    component="span"
                    color="text.secondary"
                    sx={{
                      textDecoration: "line-through",
                      fontSize: "1rem",
                      ml: 1.5,
                    }}
                  >
                    {formatINR(product.price)}
                  </Typography>
                )}
              </Typography>
              <Chip label={stockLabel} color={stockColor} size="small" variant={stockCount <= 0 ? "filled" : "outlined"} />
            </Stack>

            <Typography color="text.secondary" sx={{ lineHeight: 1.8 }}>
              {product.description}
            </Typography>

            <Divider sx={{ my: 4 }} />

            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              <IconButton
                disabled={quantity <= 1}
                onClick={() => setQuantity((value) => value - 1)}
                aria-label="Decrease quantity"
              >
                <Remove />
              </IconButton>

              <Typography
                sx={{ minWidth: 28, textAlign: "center", fontWeight: 700 }}
              >
                {quantity}
              </Typography>

              <IconButton
                disabled={quantity >= product.stock}
                onClick={() => setQuantity((value) => value + 1)}
                aria-label="Increase quantity"
              >
                <Add />
              </IconButton>

              <Button
                startIcon={<ShoppingCart />}
                variant="contained"
                onClick={add}
                disabled={busy || !product.stock}
                sx={{ ml: 1 }}
              >
                {busy
                  ? "Adding…"
                  : product.stock
                    ? "Add to cart"
                    : "Out of stock"}
              </Button>
            </Stack>

            {!isAuthenticated && (
              <Typography mt={2} variant="body2" color="text.secondary">
                You can browse freely. Sign in when you’re ready to add to your
                cart or post a review.
              </Typography>
            )}
          </Box>
        </Box>

        <Divider sx={{ my: 7 }} />

        <ProductReviews
          key={id}
          productId={id}
          reviews={reviews}
          reviewsError={reviewsError}
          isAuthenticated={isAuthenticated}
          user={user}
          onReviewCreated={handleReviewCreated}
        />
      </Container>

      <Snackbar
        open={Boolean(cartNotice)}
        autoHideDuration={5000}
        onClose={() => setCartNotice("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setCartNotice("")}
          action={
            <Button component={Link} to="/cart" color="inherit" size="small">
              View cart
            </Button>
          }
        >
          {cartNotice}
        </Alert>
      </Snackbar>

      <AuthRequiredDialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={addAfterAuthentication}
      />
    </>
  );
};

export default ProductDetail;
