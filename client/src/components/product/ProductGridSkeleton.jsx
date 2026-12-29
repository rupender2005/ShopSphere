import { Box, Card, CardContent, Skeleton, Stack } from "@mui/material";

const ProductGridSkeleton = ({ count = 8, gridTemplateColumns }) => (
  <Box
    aria-label="Loading products"
    role="status"
    sx={{ display: "grid", gridTemplateColumns, gap: { xs: 2, md: 2.5 } }}
  >
    {Array.from({ length: count }, (_, index) => (
      <Card
        key={index}
        elevation={0}
        sx={{ border: "1px solid rgba(15,23,42,.08)", borderRadius: 4, overflow: "hidden" }}
      >
        <Skeleton variant="rectangular" sx={{ aspectRatio: "1 / 1", width: "100%", height: "auto" }} />
        <CardContent sx={{ p: 2.25 }}>
          <Stack spacing={1.2}>
            <Skeleton width="35%" height={14} />
            <Skeleton width="90%" height={22} />
            <Skeleton width="55%" height={18} />
            <Skeleton width="40%" height={28} />
            <Skeleton variant="rounded" height={40} />
          </Stack>
        </CardContent>
      </Card>
    ))}
  </Box>
);

export default ProductGridSkeleton;
