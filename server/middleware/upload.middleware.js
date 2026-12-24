const multer = require("multer");
const sharp = require("sharp");

const storage = multer.memoryStorage();

// File Filter
const fileFilter = (req, file, cb) => {
  try {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      const error = new Error("Only JPEG, PNG, and WebP images are supported");
      error.code = "INVALID_FILE_TYPE";
      return cb(error, false);
    }

    cb(null, true);
  } catch {
    cb(new Error("Error in server > middleware > upload"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

const validateImageSignatures = async (req, res, next) => {
  try {
    for (const file of req.files || []) {
      const { format } = await sharp(file.buffer).metadata();
      if (!["jpeg", "png", "webp"].includes(format)) throw new Error("INVALID_FILE_TYPE");
    }
    next();
  } catch {
    const error = new Error("Only valid JPEG, PNG, and WebP images are supported");
    error.code = "INVALID_FILE_TYPE";
    next(error);
  }
};

module.exports = upload;
module.exports.validateImageSignatures = validateImageSignatures;
