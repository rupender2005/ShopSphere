import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Rating,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import reviewService from "../../services/reviewService";

const ProductReviews = ({
  productId,
  reviews,
  reviewsError,
  isAuthenticated,
  user,
  onReviewCreated,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [notice, setNotice] = useState("");

  const hasReviewed = Boolean(
    user?._id &&
      reviews.some(
        (review) => String(review.user?._id || review.user) === String(user._id),
      ),
  );

  const submitReview = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError("");
    setNotice("");

    try {
      const response = await reviewService.createReview(productId, {
        rating,
        comment,
      });
      onReviewCreated?.(response.data);
      setComment("");
      setRating(5);
      setNotice("Thanks! Your review has been posted.");
    } catch (requestError) {
      setSubmitError(requestError.message || "Unable to submit your review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Typography variant="h4" fontWeight={800} mb={3}>
        Reviews
      </Typography>

      {submitError && (
        <Alert severity="error" sx={{ mb: 3, maxWidth: 650 }}>
          {submitError}
        </Alert>
      )}

      {isAuthenticated ? (
        hasReviewed ? (
          <Alert severity="info" sx={{ mb: 4, maxWidth: 650 }}>
            You&apos;ve already reviewed this product.
          </Alert>
        ) : (
          <Box
            component="form"
            onSubmit={submitReview}
            sx={{ maxWidth: 650, mb: 5 }}
          >
            <Rating
              value={rating}
              onChange={(_, value) => value && setRating(value)}
            />
            <TextField
              label="Your review"
              multiline
              minRows={3}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              helperText={
                comment.length > 0 && comment.trim().length < 5
                  ? "At least 5 characters"
                  : undefined
              }
              sx={{ my: 2 }}
              required
            />
            <Button
              type="submit"
              variant="contained"
              disabled={submitting || comment.trim().length < 5}
            >
              {submitting ? "Submitting…" : "Submit review"}
            </Button>
          </Box>
        )
      ) : (
        <Alert severity="info" sx={{ mb: 4, maxWidth: 650 }}>
          Please <Link to={`/login?redirect=/products/${productId}`}>sign in</Link>{" "}
          to write a review.
        </Alert>
      )}

      {reviewsError ? (
        <Alert severity="error" sx={{ maxWidth: 650 }}>
          {reviewsError}
        </Alert>
      ) : reviews.length === 0 ? (
        <Typography color="text.secondary">
          No reviews yet. Be the first to review this product.
        </Typography>
      ) : (
        reviews.map((review) => (
          <Box
            key={review._id}
            sx={{
              mb: 3,
              p: 3,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 2,
            }}
          >
            <Stack direction="row" justifyContent="space-between" gap={2}>
              <Typography fontWeight={700}>
                {review.user?.name || "Customer"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {review.createdAt
                  ? new Date(review.createdAt).toLocaleDateString()
                  : ""}
              </Typography>
            </Stack>
            <Rating
              value={Number(review.rating || 0)}
              readOnly
              size="small"
            />
            <Typography mt={1}>{review.comment}</Typography>
          </Box>
        ))
      )}

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4000}
        onClose={() => setNotice("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
};

export default ProductReviews;
