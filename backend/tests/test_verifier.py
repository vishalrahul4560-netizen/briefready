import sys
from pathlib import Path
from types import SimpleNamespace
import pytest
from fastapi import HTTPException

# Ensure backend/main.py is importable whether pytest runs from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main
from main import (
    AnalyzeRequest,
    ConfirmedRequirement,
    DeliverableItem,
    DraftBrief,
    LLMExtractionSchema,
    MissingDecision,
    UnclearItem,
    analyze_request,
    build_source_highlights,
    enforce_tbc_defaults,
    find_verbatim_quote,
    health_check,
    normalize_tbc_field,
    scan_vagueness_lexicon,
)


def test_find_verbatim_quote_exact_case_and_stripped_quotes():
    source = "We need a Modern Website with User Sign-Up."
    assert find_verbatim_quote(source, "User Sign-Up") == "User Sign-Up"
    assert find_verbatim_quote(source, "user sign-up") == "User Sign-Up"
    assert find_verbatim_quote(source, '"modern website"') == "Modern Website"


def test_find_verbatim_quote_handles_multiline_whitespace():
    source = "Users can   view a\ndashboard and contact support."
    assert find_verbatim_quote(source, "view a dashboard") == "view a\ndashboard"


def test_find_verbatim_quote_rejects_paraphrased_and_short_strings():
    source = "We want users to sign up and view a dashboard."
    assert find_verbatim_quote(source, "OAuth authentication flow") is None
    assert find_verbatim_quote(source, "a") is None
    assert find_verbatim_quote(source, "   ") is None


def test_tbc_normalization_and_defaults():
    assert normalize_tbc_field("N/A") == "To be confirmed"
    assert normalize_tbc_field("  tbd ") == "To be confirmed"
    assert normalize_tbc_field("not mentioned") == "To be confirmed"
    assert normalize_tbc_field("  Launch in Q3 ") == "Launch in Q3"

    brief = DraftBrief(
        project_goal="Build MVP",
        target_audience="none",
        core_features=[],
        platform_and_tech="unknown",
        timeline="",
        budget_and_constraints="not specified",
        success_criteria="null",
    )
    cleaned = enforce_tbc_defaults(brief)
    assert cleaned.project_goal == "Build MVP"
    assert cleaned.target_audience == "To be confirmed"
    assert cleaned.core_features == ["To be confirmed"]
    assert cleaned.platform_and_tech == "To be confirmed"
    assert cleaned.timeline == "To be confirmed"
    assert cleaned.budget_and_constraints == "To be confirmed"
    assert cleaned.success_criteria == "To be confirmed"


def test_vagueness_lexicon_augments_without_duplicates():
    source = "Need a modern website quickly and ASAP, must feel premium."
    existing = [
        UnclearItem(
            phrase="modern website",
            why_unclear="No visual references provided.",
            suggested_clarification="Share 2-3 reference websites.",
            verified_in_source=True,
        )
    ]
    result = scan_vagueness_lexicon(source, existing)
    phrases = [item.phrase for item in result]

    assert "modern website" in phrases
    assert "modern" not in phrases  # already covered by "modern website"
    assert "quickly" in phrases
    assert "ASAP" in phrases
    assert "premium" in phrases


def test_source_highlights_resolve_overlapping_spans_cleanly():
    source = "We need a modern website for our fintech startup quickly."
    unclear = [
        UnclearItem(
            phrase="modern website",
            why_unclear="Subjective",
            suggested_clarification="Ask for references",
            verified_in_source=True,
        ),
        UnclearItem(
            phrase="quickly",
            why_unclear="No target date",
            suggested_clarification="Ask for launch date",
            verified_in_source=True,
        ),
    ]
    confirmed = [
        ConfirmedRequirement(
            requirement="Website for fintech startup",
            exact_quote="modern website for our fintech startup",
            verified_in_source=True,
        )
    ]

    highlights = build_source_highlights(source, confirmed, unclear)
    assert len(highlights) == 3

    # Verify strict ordering, exact slice fidelity, and zero overlapping indices
    for i, h in enumerate(highlights):
        assert source[h.start : h.end] == h.text
        if i > 0:
            assert highlights[i - 1].end <= h.start

    assert [(h.text, h.category) for h in highlights] == [
        ("modern website", "unclear"),
        ("for our fintech startup", "confirmed"),
        ("quickly", "unclear"),
    ]


def test_analyze_pipeline_blocks_hallucinated_quotes_and_demotes_to_missing(monkeypatch):
    source_text = (
        "We need a modern website quickly. It should look super clean "
        "and allow users to sign up."
    )

    fake_llm_output = LLMExtractionSchema(
        draft_brief=DraftBrief(
            project_goal="Build a website with user sign-up",
            target_audience="N/A",
            core_features=["User sign-up"],
            platform_and_tech="unknown",
            timeline="TBD",
            budget_and_constraints="",
            success_criteria="not specified",
        ),
        confirmed_requirements=[
            ConfirmedRequirement(
                requirement="User sign-up",
                exact_quote="users to sign up",
                verified_in_source=True,
            ),
            ConfirmedRequirement(
                requirement="Stripe billing integration",
                exact_quote="integrate Stripe recurring payments",  # hallucinated
                verified_in_source=True,
            ),
        ],
        unclear_wording=[
            UnclearItem(
                phrase="super clean",
                why_unclear="Subjective UI expectation",
                suggested_clarification="Share design references",
                verified_in_source=True,
            ),
            UnclearItem(
                phrase="blazing fast",  # hallucinated phrase not in source
                why_unclear="Undefined speed",
                suggested_clarification="Set latency targets",
                verified_in_source=True,
            ),
        ],
        missing_decisions=[
            MissingDecision(topic="Budget", impact="Cannot size architecture or scope.")
        ],
        deliverables_checklist=[
            DeliverableItem(
                id="del-1",
                item="User sign-up flow",
                status="Confirmed",
                notes="Explicitly requested",
            ),
            DeliverableItem(
                id="del-2",
                item="Hosting setup",
                status="maybe",
                notes="",
            ),
        ],
        client_questions=[],
    )

    class DummyModels:
        def generate_content(self, **kwargs):
            return SimpleNamespace(text=fake_llm_output.model_dump_json())

    class DummyClient:
        def __init__(self, api_key):
            self.models = DummyModels()

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(main.genai, "Client", DummyClient)

    result = analyze_request(AnalyzeRequest(raw_text=source_text))

    # Verified quote kept, hallucinated quote blocked & demoted to missing_decisions
    assert result.verification_stats["verified_confirmed_count"] == 1
    assert result.verification_stats["rejected_ungrounded_count"] == 1
    assert [r.exact_quote for r in result.confirmed_requirements] == ["users to sign up"]
    assert any(
        "Unverified requirement: Stripe billing integration" in m.topic
        for m in result.missing_decisions
    )

    # Hallucinated unclear phrase dropped; lexicon catches "modern" & "quickly" without duplicating "clean"
    unclear_phrases = {u.phrase for u in result.unclear_wording}
    assert "blazing fast" not in unclear_phrases
    assert {"super clean", "modern", "quickly"}.issubset(unclear_phrases)

    # Unmentioned brief fields & non-confirmed deliverables normalized to "To be confirmed"
    assert result.draft_brief.timeline == "To be confirmed"
    assert result.draft_brief.budget_and_constraints == "To be confirmed"
    assert result.deliverables_checklist[0].status == "Confirmed"
    assert result.deliverables_checklist[1].status == "To be confirmed"
    assert result.deliverables_checklist[1].notes == "To be confirmed"


def test_health_and_whitespace_only_request():
    assert health_check() == {"status": "ok", "service": "BriefReady API"}
    with pytest.raises(HTTPException) as exc_info:
        analyze_request(AnalyzeRequest(raw_text="    "))
    assert exc_info.value.status_code == 400