const { ResponseHandler } = require("../utils/responseHandler");

const windows = new Map();

// shortcut: process-local limits, use shared storage when deploying multiple instances.
const rateLimit = ({ limit, windowMs }) => (req, res, next) => {
  const now = Date.now();
  const key = `${req.baseUrl}${req.route?.path || req.path}:${req.ip}`;
  let entry = windows.get(key);
  if (!entry || entry.resetAt <= now) entry = { count: 0, resetAt: now + windowMs };
  if (windows.size > 10000) {
    for (const [storedKey, stored] of windows) if (stored.resetAt <= now) windows.delete(storedKey);
  }
  if (!windows.has(key) && windows.size >= 10000) {
    return ResponseHandler(res, 429, false, "Too many requests. Please try again later.");
  }
  if (entry.count >= limit) {
    res.set("Retry-After", Math.ceil((entry.resetAt - now) / 1000));
    return ResponseHandler(res, 429, false, "Too many requests. Please try again later.");
  }
  entry.count++;
  windows.set(key, entry);
  return next();
};

module.exports = rateLimit;
