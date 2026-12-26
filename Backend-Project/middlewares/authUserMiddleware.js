import jwt from "jsonwebtoken"
import User from "../model/userSchema.js"

const authUserMiddleware = async(req,res,next)=>{

    try{
        
        const {token} = req.cookies;

        if(!token){
            return res.status(401).json({
                message: "You need to login First"
            })
        }
        
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "Authentication is temporarily unavailable.",
            });
        }

        const payload = jwt.verify(token,process.env.JWT_SECRET);

        const existingUser = await User.findById(payload.id);

        if(!existingUser){
            return res.status(401).json({
                message: "Your session is no longer valid. Please log in again."
            })
        }
        
        req.user = existingUser;
        next();

    }
    catch(err){
        if (err instanceof jwt.TokenExpiredError || err instanceof jwt.JsonWebTokenError || err instanceof jwt.NotBeforeError) {
            return res.status(401).json({
                message: "Your session is invalid or expired. Please log in again.",
            });
        }

        console.error("Authentication middleware failed.");
        return res.status(500).json({message:"Internal Server Error"})
    }
}


export default authUserMiddleware;
