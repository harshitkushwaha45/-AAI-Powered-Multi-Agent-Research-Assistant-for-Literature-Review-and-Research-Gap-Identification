import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { createResearchSession } from "../api/researchApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import TopicForm from "../components/TopicForm.jsx";
import RecentSessionsList from "../components/RecentSessionsList.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

export default function HomePage() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const pendingTopic = location.state?.pendingTopic || "";
  const pendingCutoffYear = location.state?.pendingCutoffYear || "";

  useDocumentTitle("ResearchMind — Multi-Agent AI for Literature Review & Research Gap Discovery");

  async function handleSubmit(topic, cutoffYear) {
    if (!isAuthenticated) {
      navigate("/login", {
        state: {
          from: { pathname: "/" },
          pendingTopic: topic,
          pendingCutoffYear: cutoffYear,
        },
      });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { sessionId } = await createResearchSession(topic, cutoffYear);
      navigate(`/session/${sessionId}`);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-16">
      <h1 className="text-center text-4xl font-bold tracking-tight text-slate-900">
        AI-Powered Multi-Agent Research Assistant for Literature Review<br className="hidden sm:block" /> &amp; Research Gap Discovery
      </h1>
      <p className="mt-4 max-w-2xl text-center text-slate-500 text-sm leading-relaxed">
        Cooperating AI agents search real literature, construct a Temporal Citation Knowledge Graph,
        synthesize structured literature reviews, and rank cross-domain candidate hypotheses using
        Graph-RAG and link prediction &mdash; evaluated with an explainable composite score and historical backtesting.
      </p>

      <div className="mt-8 w-full flex flex-col items-center">
        <TopicForm
          onSubmit={handleSubmit}
          submitting={submitting}
          initialTopic={pendingTopic}
          initialCutoffYear={pendingCutoffYear}
        />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {!authLoading && !isAuthenticated && (
          <div className="mt-4 flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-2xs">
            <span className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-brand-600 shrink-0" />
              <span>
                Sign in to launch new research analyses and manage your private workspace sessions.
              </span>
            </span>
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700 transition"
              >
                Create account
              </Link>
            </div>
          </div>
        )}
      </div>

      <RecentSessionsList />
    </div>
  );
}
