require("dotenv").config();
const axios = require("axios");
const jwt = require("jsonwebtoken");
const { logError, logWarning, logInfo } = require("../utils/logger");

const authenticateToken = async (req, res, next) => {
  const publicPaths = ["/admin/register", "/admin/login", "/staff/login" ];
  const validationPath = ["/staff/validate", "/admin/validate"];

  if (publicPaths.includes(req.path) || validationPath.includes(req.path)) {
    return next();
  }

  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Bearer token is required." });
  }
  const token = authHeader.split(" ")[1];

  if (!token || token.trim() === "") {
    return res
      .status(401)
      .json({ message: "Auth token is missing or invalid" });
  }

  try {
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);

    if (!decodedToken) {
      logWarning("AUTH MIDDLEWARE: Invalid token");
      return res.status(401).json({ message: "Invalid token" });
    }
    const userRole = decodedToken.role;
    logInfo(`AUTH MIDDLEWARE: ${userRole}`);

    const validationEndPoint =
      userRole === "admin"
        ? `${process.env.SERVER}/admin/validate`
        : `${process.env.SERVER}/staff/validate`;


    const res = await axios.get(validationEndPoint, {
      headers: {
        Authorization: `Bearer ${token}`,
        timeout: 10000,
      },  
    });

    if (res.status === 200) {
      req.user = res.data;
      logInfo("AUTH MIDDLEWARE: Token validation successfull.");
      return next();
    } else {
      logError("AUTH MIDDLEWARE: Token validation failed.");
      throw new Error("Token validation failed");
    }
  } catch (error) {
    logError(error.message);
    console.error("Error validating token:", {
      message: error.message,
      stack: error.stack,
      response: error.response ? error.response.data : null,
    });

    if (error.response && error.response.status === 403) {
      return res.status(403).json({ message: "Forbidden access" });
    }

    // Expired/stale/forged token: report 401 so the client re-authenticates
    if (error.response?.status === 401 || error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ message: "Invalid token" });
    }

    return res.status(500).json({ message: "Internal Server Error" });
  }
};

module.exports = {
  authenticateToken,
};
