import express from "express";
import cors from "cors";    
import imageRoutes from "./routes/imageRoutes.js";
import  {authRouter} from "./routes/authRoutes.js";

const app = express();
app.use(express.json());
app.use(cors()); // Enable CORS for all routes

// POST /api/auth/login
app.use("/api/auth", authRouter);



// 
app.use("/api/images", imageRoutes);



app.listen(3000, () => {
  console.log("Server running on port 3000");
});