import "dotenv/config";
import express from 'express';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { connectToSocket, getRoomRoster } from './controllers/socketManager.js';
import cors from 'cors';
import userRoutes from "./routes/users.routes.js";

const parseAllowedOrigins = () => {
    const raw = process.env.CORS_ORIGIN?.trim();
    if (!raw || raw === "*") return true;
    const list = raw.split(",").map((origin) => origin.trim()).filter(Boolean);
    return list.length > 0 ? list : true;
};

const app = express();
const server = createServer(app);
const allowedOrigins = parseAllowedOrigins();
const io = connectToSocket(server, allowedOrigins);

app.set("port", (process.env.PORT || 8000));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ limit: "40kb", extended: true }));

let dbConnectPromise = null;

const connectToDatabase = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!dbConnectPromise) {
        const mongoUri = process.env.MONGO_URI?.trim();
        if (!mongoUri) {
            throw new Error("MONGO_URI is not configured in environment variables.");
        }

        dbConnectPromise = mongoose
            .connect(mongoUri, {
                serverSelectionTimeoutMS: 10000,
                family: 4
            })
            .then((connectionDb) => {
                console.log(`Mongo connected DB Host : ${connectionDb.connection.host}`);
                return connectionDb;
            })
            .catch((err) => {
                dbConnectPromise = null;
                throw err;
            });
    }

    return dbConnectPromise;
};

app.use("/api/v1/users", async (req, res, next) => {
    try {
        await connectToDatabase();
        next();
    } catch (err) {
        console.log("Database Connection Error:", err.message);
        return res.status(503).json({
            message: "Database is still connecting. Please try again in a moment."
        });
    }
}, userRoutes);

app.get("/api/v1/room_roster", (req, res) => {
    const room = req.query.room;
    return res.json(getRoomRoster(room));
});

app.get("/home", (req, res) => {
    return res.json({ "Hello": "World" });
});

const start = () => {
    server.listen(app.get("port"), () => {
        console.log("Listening on port 8000");
    });

    connectToDatabase().catch((err) => {
        console.log("Initial Mongo connection error:", err.message);
    });
};

start();