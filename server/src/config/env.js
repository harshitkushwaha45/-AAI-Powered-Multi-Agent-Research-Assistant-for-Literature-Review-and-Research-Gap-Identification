import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Attempt to load .env from server directory first, then fallback/merge with CWD .env
dotenv.config({ path: path.resolve(__dirname, "../../.env"), override: true });
dotenv.config({ override: true });

const required = ["GEMINI_API_KEY", "MONGODB_URI", "JWT_SECRET"];

function loadEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0 && process.env.NODE_ENV !== "test") {
    console.warn(
      `[env] Missing recommended environment variables: ${missing.join(", ")}. ` +
        "Copy server/.env.example to server/.env and fill them in."
    );
  }

  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv: process.env.NODE_ENV || "development",
    // Trailing slash stripped defensively: the CORS middleware echoes this back verbatim
    // in Access-Control-Allow-Origin, which browsers require to exactly match the
    // Origin header they send — and Origin headers never have a trailing slash.
    clientOrigin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, ""),
    mongodbUri: (process.env.MONGODB_URI || "mongodb://localhost:27017/researchmind").trim(),
    vectorIndexName: (process.env.VECTOR_INDEX_NAME || "paper_vector_index").trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
    geminiModel: (process.env.GEMINI_MODEL || "gemini-flash-lite-latest").trim(),
    semanticScholarApiKey: (process.env.SEMANTIC_SCHOLAR_API_KEY || "").trim(),
    maxPapersPerSearch: Number(process.env.MAX_PAPERS_PER_SEARCH) || 20,
    neo4jUri: process.env.NEO4J_URI || "",
    neo4jUser: process.env.NEO4J_USER || "neo4j",
    neo4jPassword: process.env.NEO4J_PASSWORD || "",
    neo4jDatabase: process.env.NEO4J_DATABASE || "neo4j",
    mlServiceUrl: process.env.ML_SERVICE_URL || "http://localhost:8000",
    jwtSecret: (process.env.JWT_SECRET || "").trim(),
    jwtExpiresIn: (process.env.JWT_EXPIRES_IN || "7d").trim(),
  };
}

export const env = loadEnv();
