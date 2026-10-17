import jwt from "jsonwebtoken";

export function authenticate(req, res, next) {

  const token = req.cookies.token;

  if (!token) return res.status(401).json({ message: "Unauthorized" });
  

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { userId, role }
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

// Optional: restrict to specific roles
export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden." });
    }
    next();
  };
}
