import React, { useState, useEffect } from "react";
import {
  FileCheck2,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  RotateCcw,
  Plus,
  Trash2,
  ShieldCheck,
  Mail,
  FileText,
  ListChecks,
  MessageSquareWarning,
  Loader2,
  Eye,
  Edit3,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const STORAGE_KEY = "briefready_workspace_v1";

const SAMPLE_REQUESTS = [
  {
    label: "Vague Startup Website",
    text: "Hi team, we need a modern website for our new fintech startup quickly. It should look super clean, feel premium, and work smoothly on mobile. We want users to sign up, view a dashboard, and contact support. Let's get this launched ASAP!",
  },
  {
    label: "WhatsApp E-Commerce Brief",
    text: "Hey! Looking to rebuild our Shopify store into a custom web app. Need product filters, cart, Stripe checkout, and maybe an AI-powered size recommender later. Budget-friendly please, aiming for end of next month. Will share brand logo soon.",
  },
  {
    label: "Internal Ops Portal",
    text: "We need a simple internal portal for 45 field technicians to log daily equipment inspections, upload site photos, and export weekly PDF reports for managers. Must work on Android tablets in low-network areas.",
  },
];

function isTbc(val) {
  if (!val) return true;
  return val.trim().toLowerCase() === "to be confirmed";
}

function renderHighlightedSource(text, highlights, activePhrase, onSelectHighlight) {
  if (!text) return null;
  if (!highlights || highlights.length === 0) {
    return <span className="whitespace-pre-wrap">{text}</span>;
  }

  const sorted = [...highlights]
    .filter((h) => h.start >= 0 && h.end <= text.length && h.start < h.end)
    .sort((a, b) => a.start - b.start);

  const parts = [];
  let cursor = 0;

  sorted.forEach((h, idx) => {
    if (h.start < cursor) return;
    if (h.start > cursor) {
      parts.push(
        <span key={`txt-${idx}`} className="whitespace-pre-wrap">
          {text.slice(cursor, h.start)}
        </span>
      );
    }

    const isUnclear = h.category === "unclear";
    const isSelected = activePhrase && activePhrase.toLowerCase() === h.text.toLowerCase();

    parts.push(
      <mark
        key={`hl-${idx}`}
        onClick={() => onSelectHighlight(h)}
        title={
          isUnclear
            ? "Unclear wording — click to inspect risk"
            : "Confirmed requirement quote — verified in source"
        }
        className={`cursor-pointer rounded px-1 py-0.5 transition-all whitespace-pre-wrap ${
          isUnclear
            ? `bg-amber-100 text-amber-950 border-b-2 border-amber-500 hover:bg-amber-200 ${
                isSelected ? "ring-2 ring-amber-500" : ""
              }`
            : `bg-emerald-100 text-emerald-950 border-b-2 border-emerald-500 hover:bg-emerald-200 ${
                isSelected ? "ring-2 ring-emerald-500" : ""
              }`
        }`}
      >
        {text.slice(h.start, h.end)}
      </mark>
    );
    cursor = h.end;
  });

  if (cursor < text.length) {
    parts.push(
      <span key="txt-end" className="whitespace-pre-wrap">
        {text.slice(cursor)}
      </span>
    );
  }

  return parts;
}

export default function App() {
  const [rawText, setRawText] = useState("");
  const [auditData, setAuditData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  const [error, setError] = useState("");
  const [sourceMode, setSourceMode] = useState("annotated");
  const [leftTab, setLeftTab] = useState("unclear");
  const [rightTab, setRightTab] = useState("brief");
  const [activePhrase, setActivePhrase] = useState("");
  const [copiedType, setCopiedType] = useState("");

  useEffect(() => {
    fetch(`${API_BASE_URL}/`, { mode: "no-cors" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!loading) {
      setLoadingSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setLoadingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.rawText) setRawText(parsed.rawText);
        if (parsed.auditData) setAuditData(parsed.auditData);
      }
    } catch {
      // Storage unavailable
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rawText, auditData }));
    } catch {
      // Storage unavailable
    }
  }, [rawText, auditData]);

  async function handleAnalyze(textToAnalyze = rawText) {
    const trimmed = textToAnalyze.trim();
    if (!trimmed) {
      setError("Paste a client message, email, or rough scope note first.");
      return;
    }

    setLoading(true);
    setError("");
    setActivePhrase("");

    try {
      const res = await fetch(`${API_BASE_URL}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_text: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to analyze project request.");
      }

      setAuditData(data);
      setSourceMode("annotated");
      if (data.unclear_wording?.length > 0) {
        setLeftTab("unclear");
      } else if (data.confirmed_requirements?.length > 0) {
        setLeftTab("confirmed");
      } else {
        setLeftTab("missing");
      }
      setRightTab("brief");
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Could not reach the audit server. If the free-tier backend is waking up, wait a few seconds and try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setRawText("");
    setAuditData(null);
    setError("");
    setActivePhrase("");
    setSourceMode("edit");
    localStorage.removeItem(STORAGE_KEY);
  }

  function handleSelectHighlight(highlight) {
    setActivePhrase(highlight.text);
    setLeftTab(highlight.category === "unclear" ? "unclear" : "confirmed");
  }

  function updateBriefField(field, value) {
    setAuditData((prev) => ({
      ...prev,
      draft_brief: {
        ...prev.draft_brief,
        [field]: value,
      },
    }));
  }

  function updateCoreFeature(index, value) {
    setAuditData((prev) => {
      const next = [...prev.draft_brief.core_features];
      next[index] = value;
      return {
        ...prev,
        draft_brief: { ...prev.draft_brief, core_features: next },
      };
    });
  }

  function addCoreFeature() {
    setAuditData((prev) => ({
      ...prev,
      draft_brief: {
        ...prev.draft_brief,
        core_features: [...prev.draft_brief.core_features, "To be confirmed"],
      },
    }));
  }

  function removeCoreFeature(index) {
    setAuditData((prev) => {
      const next = prev.draft_brief.core_features.filter((_, i) => i !== index);
      return {
        ...prev,
        draft_brief: {
          ...prev.draft_brief,
          core_features: next.length ? next : ["To be confirmed"],
        },
      };
    });
  }

  function updateDeliverable(index, key, value) {
    setAuditData((prev) => {
      const next = [...prev.deliverables_checklist];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, deliverables_checklist: next };
    });
  }

  function toggleDeliverableStatus(index) {
    setAuditData((prev) => {
      const next = [...prev.deliverables_checklist];
      const current = next[index].status;
      next[index] = {
        ...next[index],
        status: current === "Confirmed" ? "To be confirmed" : "Confirmed",
      };
      return { ...prev, deliverables_checklist: next };
    });
  }

  function addDeliverable() {
    setAuditData((prev) => ({
      ...prev,
      deliverables_checklist: [
        ...prev.deliverables_checklist,
        {
          id: `DEL-0${prev.deliverables_checklist.length + 1}`,
          item: "New deliverable item",
          status: "To be confirmed",
          notes: "Requires client confirmation",
        },
      ],
    }));
  }

  function removeDeliverable(index) {
    setAuditData((prev) => ({
      ...prev,
      deliverables_checklist: prev.deliverables_checklist.filter((_, i) => i !== index),
    }));
  }

  function updateQuestion(index, key, value) {
    setAuditData((prev) => {
      const next = [...prev.client_questions];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, client_questions: next };
    });
  }

  function copyFullBrief() {
    if (!auditData) return;
    const { draft_brief, confirmed_requirements, deliverables_checklist, client_questions } =
      auditData;

    const md = [
      `# Project Scoping Brief`,
      ``,
      `## 1. Overview & Parameters`,
      `- **Project Goal:** ${draft_brief.project_goal}`,
      `- **Target Audience:** ${draft_brief.target_audience}`,
      `- **Platform & Tech:** ${draft_brief.platform_and_tech}`,
      `- **Timeline:** ${draft_brief.timeline}`,
      `- **Budget & Constraints:** ${draft_brief.budget_and_constraints}`,
      `- **Success Criteria:** ${draft_brief.success_criteria}`,
      ``,
      `## 2. Core Features`,
      ...draft_brief.core_features.map((f) => `- ${f}`),
      ``,
      `## 3. Confirmed Requirements (Source-Grounded)`,
      ...(confirmed_requirements.length
        ? confirmed_requirements.map((c) => `- ${c.requirement} *(Source: "${c.exact_quote}")*`)
        : [`- None explicitly confirmed yet`]),
      ``,
      `## 4. Deliverables Checklist`,
      ...deliverables_checklist.map(
        (d) => `- [${d.status === "Confirmed" ? "x" : " "}] **${d.item}** — *${d.status}* (${d.notes})`
      ),
      ``,
      `## 5. Open Questions for Client Sign-Off`,
      ...client_questions.map((q, idx) => `${idx + 1}. **[${q.priority}]** ${q.question}`),
    ].join("\n");

    navigator.clipboard.writeText(md);
    setCopiedType("brief");
    setTimeout(() => setCopiedType(""), 2200);
  }

  function copyClientQuestions() {
    if (!auditData) return;
    const blockers = auditData.client_questions.filter((q) => q.priority === "Blocker");
    const shifters = auditData.client_questions.filter((q) => q.priority !== "Blocker");

    const lines = [
      `Hi,`,
      ``,
      `Thanks for sharing your project details! Before we lock in the final timeline and estimate, could you clarify a few quick points so we build the exact right scope?`,
      ``,
    ];

    if (blockers.length) {
      lines.push(`**Must-Confirm Before Kickoff:**`);
      blockers.forEach((q, i) => lines.push(`${i + 1}. ${q.question}`));
      lines.push(``);
    }

    if (shifters.length) {
      lines.push(`**Scope & Estimate Drivers:**`);
      shifters.forEach((q, i) => lines.push(`${i + 1}. ${q.question}`));
      lines.push(``);
    }

    lines.push(`Once confirmed, we'll finalize the deliverables checklist and get started!`);

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedType("questions");
    setTimeout(() => setCopiedType(""), 2200);
  }

  const briefFields = [
    { key: "project_goal", label: "Project Goal", multiline: true },
    { key: "target_audience", label: "Target Audience", multiline: false },
    { key: "platform_and_tech", label: "Platform & Tech Stack", multiline: false },
    { key: "timeline", label: "Target Timeline", multiline: false },
    { key: "budget_and_constraints", label: "Budget & Constraints", multiline: false },
    { key: "success_criteria", label: "Success Criteria", multiline: true },
  ];

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
            <FileCheck2 className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900">BriefReady</h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                Zero-Hallucination Scoping Auditor
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Turn messy client messages into source-grounded briefs, checklists &amp; sign-off questions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {auditData && (
            <>
              <button
                onClick={copyClientQuestions}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-300 bg-white text-slate-700 hover:bg-stone-100 transition cursor-pointer"
              >
                {copiedType === "questions" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Questions Copied</span>
                  </>
                ) : (
                  <>
                    <Mail className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy Client Email</span>
                  </>
                )}
              </button>

              <button
                onClick={copyFullBrief}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer"
              >
                {copiedType === "brief" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Brief Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Full Brief</span>
                  </>
                )}
              </button>
            </>
          )}

          {(rawText || auditData) && (
            <button
              onClick={handleReset}
              title="Clear workspace and start fresh"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-500 hover:text-slate-800 hover:bg-stone-100 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white rounded-xl border border-stone-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-2 bg-stone-50/70">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Client Request Source
                </span>
                {auditData && (
                  <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px]">
                    <button
                      onClick={() => setSourceMode("annotated")}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        sourceMode === "annotated"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Highlights
                    </button>
                    <button
                      onClick={() => setSourceMode("edit")}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        sourceMode === "edit"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit Text
                    </button>
                  </div>
                )}
              </div>

              <span className="text-[11px] text-slate-400">{rawText.length} chars</span>
            </div>

            <div className="px-4 pt-3 pb-1 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Try sample:</span>
              {SAMPLE_REQUESTS.map((sample) => (
                <button
                  key={sample.label}
                  onClick={() => {
                    setRawText(sample.text);
                    setSourceMode("edit");
                    handleAnalyze(sample.text);
                  }}
                  disabled={loading}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-slate-700 font-medium transition cursor-pointer disabled:opacity-50"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="p-4">
              {auditData && sourceMode === "annotated" ? (
                <div>
                  <div className="min-h-[160px] max-h-[260px] overflow-y-auto p-3.5 rounded-lg bg-stone-50 border border-stone-200 text-sm leading-relaxed text-slate-800">
                    {renderHighlightedSource(
                      auditData.original_request,
                      auditData.source_highlights,
                      activePhrase,
                      handleSelectHighlight
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-amber-300 border border-amber-500" />
                        Unclear / Vague
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-emerald-300 border border-emerald-500" />
                        Confirmed Quote
                      </span>
                    </div>
                    <span>Click any highlight to inspect</span>
                  </div>
                </div>
              ) : (
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={7}
                  placeholder="Paste a messy client email, WhatsApp thread, or discovery call note here..."
                  className="w-full rounded-lg border border-stone-300 bg-white p-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              )}

              {error && (
                <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleAnalyze(rawText)}
                  disabled={loading || !rawText.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {loadingSeconds >= 5
                          ? `Waking server & auditing... (${loadingSeconds}s)`
                          : "Auditing Scope & Verifying Quotes..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 text-emerald-400" />
                      <span>{auditData ? "Re-Audit Request" : "Audit & Generate Brief"}</span>
                    </>
                  )}
                </button>
              </div>

              {loading && loadingSeconds >= 5 && (
                <p className="mt-2 text-[11px] text-center text-slate-500">
                  First request wakes up the free-tier server (~30–50s). Follow-up audits complete in a few seconds.
                </p>
              )}
            </div>
          </div>

          {auditData && (
            <div className="bg-white rounded-xl border border-stone-200 shadow-2xs overflow-hidden">
              <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between text-[11px] text-emerald-900">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Deterministic Quote Verifier Active
                </span>
                <span>
                  {auditData.verification_stats?.verified_confirmed_count ?? 0} verified •{" "}
                  {auditData.verification_stats?.rejected_ungrounded_count ?? 0} ungrounded blocked
                </span>
              </div>

              <div className="grid grid-cols-3 border-b border-stone-200 bg-stone-50/60 text-xs font-medium">
                <button
                  onClick={() => setLeftTab("unclear")}
                  className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
                    leftTab === "unclear"
                      ? "border-amber-500 text-amber-950 bg-white"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span>Unclear ({auditData.unclear_wording.length})</span>
                </button>

                <button
                  onClick={() => setLeftTab("confirmed")}
                  className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
                    leftTab === "confirmed"
                      ? "border-emerald-600 text-emerald-950 bg-white"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Confirmed ({auditData.confirmed_requirements.length})</span>
                </button>

                <button
                  onClick={() => setLeftTab("missing")}
                  className={`py-2.5 px-2 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
                    leftTab === "missing"
                      ? "border-slate-900 text-slate-900 bg-white"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5 text-slate-600" />
                  <span>Missing ({auditData.missing_decisions.length})</span>
                </button>
              </div>

              <div className="p-4 max-h-[420px] overflow-y-auto space-y-3">
                {leftTab === "unclear" &&
                  (auditData.unclear_wording.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      No vague or ambiguous wording detected.
                    </p>
                  ) : (
                    auditData.unclear_wording.map((item, idx) => {
                      const highlighted =
                        activePhrase && activePhrase.toLowerCase() === item.phrase.toLowerCase();
                      return (
                        <div
                          key={idx}
                          onClick={() => setActivePhrase(item.phrase)}
                          className={`p-3 rounded-lg border transition cursor-pointer ${
                            highlighted
                              ? "border-amber-400 bg-amber-50/70"
                              : "border-stone-200 bg-stone-50/50 hover:border-amber-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300">
                              &ldquo;{item.phrase}&rdquo;
                            </span>
                            <span className="text-[10px] font-medium text-amber-800">
                              Verbatim match
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 mt-1.5">{item.why_unclear}</p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            <strong className="text-slate-700">Fix:</strong>{" "}
                            {item.suggested_clarification}
                          </p>
                        </div>
                      );
                    })
                  ))}

                {leftTab === "confirmed" &&
                  (auditData.confirmed_requirements.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      No concrete requirements could be verified verbatim from the source.
                    </p>
                  ) : (
                    auditData.confirmed_requirements.map((item, idx) => (
                      <div
                        key={idx}
                        onClick={() => setActivePhrase(item.exact_quote)}
                        className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40 hover:border-emerald-400 transition cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">{item.requirement}</p>
                          <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            Verified
                          </span>
                        </div>
                        <blockquote className="mt-1.5 pl-2.5 border-l-2 border-emerald-400 text-[11px] italic text-slate-600">
                          &ldquo;{item.exact_quote}&rdquo;
                        </blockquote>
                      </div>
                    ))
                  ))}

                {leftTab === "missing" &&
                  (auditData.missing_decisions.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      No missing scoping decisions flagged.
                    </p>
                  ) : (
                    auditData.missing_decisions.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-stone-200 bg-stone-50/70"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{item.topic}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            To be confirmed
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{item.impact}</p>
                      </div>
                    ))
                  ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white rounded-xl border border-stone-200 shadow-2xs overflow-hidden">
          {!auditData ? (
            <div className="p-10 text-center flex flex-col items-center justify-center min-h-[460px]">
              <div className="h-12 w-12 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center mb-3">
                <FileText className="h-6 w-6 text-slate-500" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">
                Ready to Audit Your Client Request
              </h2>
              <p className="text-xs text-slate-500 max-w-md mt-1.5 leading-relaxed">
                Paste any vague message on the left—or click one of the sample buttons—to generate an
                editable draft brief, a deliverables checklist with explicit{" "}
                <span className="font-medium text-amber-800">&ldquo;To be confirmed&rdquo;</span>{" "}
                placeholders, and prioritized follow-up questions.
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-stone-200 bg-stone-50/70 px-4 pt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setRightTab("brief")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer ${
                      rightTab === "brief"
                        ? "bg-white text-slate-900 border-stone-200 -mb-px"
                        : "bg-transparent text-slate-500 border-transparent hover:text-slate-800"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Draft Brief</span>
                  </button>

                  <button
                    onClick={() => setRightTab("deliverables")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer ${
                      rightTab === "deliverables"
                        ? "bg-white text-slate-900 border-stone-200 -mb-px"
                        : "bg-transparent text-slate-500 border-transparent hover:text-slate-800"
                    }`}
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    <span>Deliverables ({auditData.deliverables_checklist.length})</span>
                  </button>

                  <button
                    onClick={() => setRightTab("questions")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition cursor-pointer ${
                      rightTab === "questions"
                        ? "bg-white text-slate-900 border-stone-200 -mb-px"
                        : "bg-transparent text-slate-500 border-transparent hover:text-slate-800"
                    }`}
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5" />
                    <span>Client Questions ({auditData.client_questions.length})</span>
                  </button>
                </div>

                <span className="text-[11px] text-slate-400 pb-2">
                  All fields inline-editable • Auto-saved
                </span>
              </div>

              {rightTab === "brief" && (
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {briefFields.map(({ key, label, multiline }) => {
                      const val = auditData.draft_brief[key] || "";
                      const tbc = isTbc(val);
                      return (
                        <div
                          key={key}
                          className={`${
                            multiline ? "md:col-span-2" : ""
                          } p-3 rounded-lg border transition ${
                            tbc
                              ? "border-amber-200 bg-amber-50/30"
                              : "border-stone-200 bg-stone-50/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              {label}
                            </label>
                            {tbc ? (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                To be confirmed
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Grounded / Edited
                              </span>
                            )}
                          </div>

                          {multiline ? (
                            <textarea
                              rows={2}
                              value={val}
                              onChange={(e) => updateBriefField(key, e.target.value)}
                              className="w-full text-sm text-slate-900 bg-white rounded border border-stone-200 px-2.5 py-1.5 focus:outline-none focus:border-slate-900"
                            />
                          ) : (
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => updateBriefField(key, e.target.value)}
                              className="w-full text-sm text-slate-900 bg-white rounded border border-stone-200 px-2.5 py-1.5 focus:outline-none focus:border-slate-900"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3.5 rounded-lg border border-stone-200 bg-stone-50/40">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Core Features &amp; Scope Items
                      </span>
                      <button
                        onClick={addCoreFeature}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Feature
                      </button>
                    </div>
                    <div className="space-y-2">
                      {auditData.draft_brief.core_features.map((feat, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={feat}
                            onChange={(e) => updateCoreFeature(idx, e.target.value)}
                            className={`flex-1 text-sm rounded border px-2.5 py-1.5 bg-white focus:outline-none focus:border-slate-900 ${
                              isTbc(feat) ? "border-amber-300 text-amber-900" : "border-stone-200"
                            }`}
                          />
                          <button
                            onClick={() => removeCoreFeature(idx)}
                            title="Remove feature"
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {rightTab === "deliverables" && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      Click any status badge to toggle between{" "}
                      <strong className="text-emerald-700">Confirmed</strong> and{" "}
                      <strong className="text-amber-800">To be confirmed</strong>.
                    </p>
                    <button
                      onClick={addDeliverable}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-stone-300 hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Deliverable
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {auditData.deliverables_checklist.map((del, idx) => {
                      const confirmed = del.status === "Confirmed";
                      return (
                        <div
                          key={del.id || idx}
                          className={`p-3.5 rounded-lg border transition ${
                            confirmed
                              ? "border-emerald-200 bg-emerald-50/30"
                              : "border-amber-200 bg-amber-50/30"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => toggleDeliverableStatus(idx)}
                              className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition cursor-pointer ${
                                confirmed
                                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                  : "bg-amber-100 text-amber-900 border-amber-300"
                              }`}
                            >
                              {del.status}
                            </button>

                            <input
                              type="text"
                              value={del.item}
                              onChange={(e) => updateDeliverable(idx, "item", e.target.value)}
                              className="flex-1 min-w-[180px] text-sm font-medium text-slate-900 bg-white rounded border border-stone-200 px-2.5 py-1 focus:outline-none focus:border-slate-900"
                            />

                            <button
                              onClick={() => removeDeliverable(idx)}
                              title="Remove deliverable"
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <input
                            type="text"
                            value={del.notes}
                            onChange={(e) => updateDeliverable(idx, "notes", e.target.value)}
                            placeholder="Scope notes or client sign-off condition..."
                            className="mt-2 w-full text-xs text-slate-600 bg-white/80 rounded border border-stone-200 px-2.5 py-1 focus:outline-none focus:border-slate-900"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {rightTab === "questions" && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      Edit any question below, then click{" "}
                      <strong className="text-slate-800">Copy Client Email</strong> at the top to
                      send directly.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {auditData.client_questions.map((q, idx) => {
                      const isBlocker = q.priority === "Blocker";
                      return (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg border border-stone-200 bg-stone-50/50 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                                isBlocker
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {q.priority}
                            </span>
                            <span className="text-[11px] text-slate-400">Question #{idx + 1}</span>
                          </div>

                          <input
                            type="text"
                            value={q.question}
                            onChange={(e) => updateQuestion(idx, "question", e.target.value)}
                            className="w-full text-sm font-medium text-slate-900 bg-white rounded border border-stone-200 px-2.5 py-1.5 focus:outline-none focus:border-slate-900"
                          />

                          <p className="text-xs text-slate-500">
                            <strong className="text-slate-700">Why ask:</strong> {q.reason}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}