import axios from "axios";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

const S2_API_URL = "https://api.semanticscholar.org/graph/v1/paper/search";
const FIELDS = "title,abstract,year,authors,externalIds,citationCount,url";

async function fetchWithRetry(url, options, maxRetries = 2, baseDelayMs = 1200) {
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await axios.get(url, options);
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      const isRateLimit = status === 429;
      const isServerError = status >= 500;
      const isTimeout = err.code === "ECONNABORTED" || err.message?.toLowerCase().includes("timeout");

      if ((isRateLimit || isServerError || isTimeout) && attempt < maxRetries) {
        const retryHeader = err.response?.headers?.["retry-after"];
        const retrySec = Number(retryHeader);
        const waitMs =
          Number.isFinite(retrySec) && retrySec > 0
            ? retrySec * 1000
            : baseDelayMs * Math.pow(2, attempt);

        logger.warn(
          `Semantic Scholar ${isRateLimit ? "rate limit (429)" : err.message}; retrying in ${waitMs}ms (attempt ${attempt + 1}/${maxRetries})...`
        );
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

/**
 * Searches Semantic Scholar's Graph API.
 * Uses SEMANTIC_SCHOLAR_API_KEY when configured to enable elevated rate limits,
 * and incorporates automatic exponential backoff retry on 429 rate limits.
 */
export async function searchSemanticScholar(topic, maxResults = 20) {
  try {
    const apiKey = (env.semanticScholarApiKey || "").trim();
    const headers = apiKey ? { "x-api-key": apiKey } : undefined;

    const { data } = await fetchWithRetry(
      S2_API_URL,
      {
        params: {
          query: topic,
          limit: Math.min(maxResults, 25),
          fields: FIELDS,
        },
        headers,
        timeout: 12000,
      },
      2,
      1200
    );

    const papers = (data?.data || []).map((paper) => ({
      externalId: paper.paperId,
      source: "semanticscholar",
      title: (paper.title || "Untitled").trim(),
      abstract: (paper.abstract || "").trim(),
      authors: (paper.authors || []).map((a) => a.name).filter(Boolean),
      year: paper.year || undefined,
      doi: paper.externalIds?.DOI || undefined,
      url: paper.url || (paper.paperId ? `https://www.semanticscholar.org/paper/${paper.paperId}` : ""),
      citationCount: paper.citationCount || 0,
    }));

    logger.info(`Semantic Scholar: retrieved ${papers.length} papers for "${topic}"`);
    return papers;
  } catch (err) {
    logger.warn(`Semantic Scholar search skipped (${err.message})`);
    return [];
  }
}
