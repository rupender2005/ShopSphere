import { useEffect, useState } from "react";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import productService from "../../services/productService";
import SafeImage from "../common/SafeImage";

const ProductForm = ({ product, categories, onSaved }) => {
  const [values, setValues] = useState({
    name: product?.name || "",
    description: product?.description || "",
    price: product?.price ?? "",
    discountPrice: product?.discountPrice ?? "",
    stock: product?.stock ?? 0,
    category: product?.category?._id || product?.category || "",
    brand: product?.brand || "",
    isFeatured: product?.isFeatured || false,
  });
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  const existingImages = product?.images?.length
    ? product.images
    : product?.thumbnail
      ? [product.thumbnail]
      : [];
  const displayedImages = previews.length ? previews : existingImages;

  const updateValue = (name, value) =>
    setValues((current) => ({ ...current, [name]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const priceNum = Number(values.price);
    const stockNum = Number(values.stock);
    const hasDiscount = values.discountPrice !== "" && values.discountPrice !== null;
    const discountNum = hasDiscount ? Number(values.discountPrice) : null;

    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError("Price must be zero or higher.");
      return;
    }
    if (hasDiscount && (!Number.isFinite(discountNum) || discountNum < 0)) {
      setError("Discount price must be zero or higher.");
      return;
    }
    if (hasDiscount && discountNum > priceNum) {
      setError("Discount price cannot be greater than price.");
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      setError("Stock must be a whole number that is zero or higher.");
      return;
    }
    if (!product && files.length === 0) {
      setError("Please choose at least one product image.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const formData = new FormData();
      Object.entries(values).forEach(([name, value]) => {
        if (value !== "" && value !== null) formData.append(name, value);
        else if (product && name === "discountPrice") formData.append(name, "");
      });
      files.forEach((file) => formData.append("images", file));

      if (product) {
        await productService.updateProduct(product._id, formData);
      } else {
        await productService.createProduct(formData);
      }
      await onSaved();
    } catch (requestError) {
      setError(requestError.message || "Unable to save this product.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: "grid", gap: 2, py: 2 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Name"
        value={values.name}
        onChange={(event) => updateValue("name", event.target.value)}
        slotProps={{ htmlInput: { minLength: 2, maxLength: 200 } }}
        required
      />
      <TextField
        label="Description"
        multiline
        minRows={4}
        value={values.description}
        onChange={(event) => updateValue("description", event.target.value)}
        slotProps={{ htmlInput: { minLength: 10, maxLength: 5000 } }}
        required
      />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2,
        }}
      >
        <TextField
          label="Price"
          type="number"
          value={values.price}
          onChange={(event) => updateValue("price", event.target.value)}
          slotProps={{ htmlInput: { min: 0, step: "any" } }}
          required
        />
        <TextField
          label="Discount price"
          type="number"
          value={values.discountPrice}
          onChange={(event) => updateValue("discountPrice", event.target.value)}
          slotProps={{ htmlInput: { min: 0, step: "any" } }}
        />
        <TextField
          label="Stock"
          type="number"
          value={values.stock}
          onChange={(event) => updateValue("stock", event.target.value)}
          slotProps={{ htmlInput: { min: 0, step: 1 } }}
          required
        />
        <TextField
          select
          label="Category"
          value={values.category}
          onChange={(event) => updateValue("category", event.target.value)}
          required
        >
          {categories.map((category) => (
            <MenuItem key={category._id} value={category._id}>
              {category.name}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <TextField
        label="Brand"
        value={values.brand}
        onChange={(event) => updateValue("brand", event.target.value)}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />
      <TextField
        select
        label="Featured on home page"
        value={values.isFeatured ? "true" : "false"}
        onChange={(event) =>
          updateValue("isFeatured", event.target.value === "true")
        }
      >
        <MenuItem value="true">Yes</MenuItem>
        <MenuItem value="false">No</MenuItem>
      </TextField>
      <Button component="label" variant="outlined">
        {files.length ? `${files.length} image(s) selected` : "Choose images"}
        <input
          hidden
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => setFiles(Array.from(event.target.files || []))}
        />
      </Button>
      {product && (
        <Typography variant="caption" color="text.secondary">
          Uploading new images replaces the existing product photos.
        </Typography>
      )}
      {displayedImages.length > 0 && (
        <Stack direction="row" spacing={1.25} sx={{ overflowX: "auto", pb: 0.5 }}>
          {displayedImages.map((src, index) => (
            <SafeImage
              key={`${src}-${index}`}
              src={src}
              alt={`${previews.length ? "Selected" : "Current"} product image ${index + 1}`}
              sx={{
                width: 72,
                height: 72,
                flexShrink: 0,
                objectFit: "cover",
                borderRadius: 1.5,
                border: "1px solid",
                borderColor: "divider",
              }}
            />
          ))}
        </Stack>
      )}
      <Button type="submit" variant="contained" disabled={busy}>
        {busy ? "Saving product…" : "Save product"}
      </Button>
    </Box>
  );
};

export default ProductForm;
