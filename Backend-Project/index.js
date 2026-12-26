import dotenv from "dotenv/config"
import express from "express"
import connectDB from "./config/database.js";
import userRouter from "./routes/userRouter.js";
import messageRouter from "./routes/messageRouter.js";
import cookieParser from "cookie-parser";
import chatRouter from "./routes/chatRouter.js";
import corsOriginMiddleware from "./middlewares/corsOriginMiddleware.js";





const app = express();


app.use(corsOriginMiddleware);
app.use(express.json());
app.use(cookieParser());




app.use("/user", userRouter);
app.use("/msg", messageRouter);
app.use("/chat",chatRouter)


const startServer = async ()=>{
    try{
        
        await connectDB();

       const port = process.env.PORT || 3000;
       app.listen(port,()=>{
        console.log(`Server has started listening at port ${port}`);
       })
    }
    catch(err){
        console.log(err);
    }
}


startServer();


