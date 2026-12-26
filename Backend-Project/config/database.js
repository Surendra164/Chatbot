import mongoose from "mongoose";

let connectionPromise;

const connectDB = async ()=>{
    if (mongoose.connection.readyState === 1) return mongoose.connection;
    if (mongoose.connection.readyState === 2) {
        return connectionPromise || mongoose.connection.asPromise();
    }

    if (!connectionPromise) {
        connectionPromise = mongoose.connect(process.env.MONGO_URL)
            .then((connection) => {
                connectionPromise = undefined;
                console.log("Connected to Database Successfully");
                return connection;
            })
            .catch((error) => {
                connectionPromise = undefined;
                throw error;
            });
    }

    return connectionPromise;
}



export default connectDB;
