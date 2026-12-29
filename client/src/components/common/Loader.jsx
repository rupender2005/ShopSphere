import CircularProgress from "@mui/material/CircularProgress";
import Fade from "@mui/material/Fade";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

const Loader = ({ size = 32, text = "Loading...", fullScreen = false }) => {
  const loader = (
    <Fade in timeout={200}>
      <Stack alignItems="center" justifyContent="center" spacing={1.5}>
        <CircularProgress size={size} />

        {text && (
          <Typography variant="body2" color="text.secondary">
            {text}
          </Typography>
        )}
      </Stack>
    </Fade>
  );

  if (fullScreen) {
    return (
      <Stack
        alignItems="center"
        justifyContent="center"
        sx={{
          minHeight: "100vh",
          width: "100%",
        }}
      >
        {loader}
      </Stack>
    );
  }

  return loader;
};

export default Loader;
