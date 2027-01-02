"""Regression tests for final production-readiness remediation fixes."""

from decimal import Decimal
import io
from unittest import mock
import httpx
import pytest
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

import main as main_mod
import market_data
import ai.provider as provider_mod
from ai.tools import get_account_summary, execute_tool
from jwt_utils import create_access_token
from models import Category, FinancialAccount, Statement, Transaction, User
from schemas import InvestmentCreate, InvestmentUpdate
from ingest import MAX_FILE_BYTES


def _auth_header(client, email, password="StrongPassword1!", full_name="Test User"):
    res = client.post(
        "/auth/signup",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_category_ownership_validation_on_rules_and_budgets(client, db_session):
    hdr_a = _auth_header(client, "owner_a@example.com")
    hdr_b = _auth_header(client, "owner_b@example.com")

    # User A creates a custom category
    cat_a = client.post(
        "/categories",
        json={"name": "PrivateA", "category_type": "expense"},
        headers=hdr_a,
    )
    assert cat_a.status_code == 201
    cat_a_id = cat_a.json()["id"]

    # Valid owned category works on rule & budget
    r_ok = client.post(
        "/categories/rules",
        json={"pattern": "ACME", "category_name": "UnknownLabel", "category_id": cat_a_id},
        headers=hdr_a,
    )
    assert r_ok.status_code == 201
    assert r_ok.json()["category_id"] == cat_a_id

    b_ok = client.post(
        "/budgets",
        json={
            "month": 1,
            "year": 2027,
            "total_budget_limit": "10000.00",
            "allocations": [
                {"category_name": "PrivateA", "category_id": cat_a_id, "allocated_amount": "5000.00"}
            ],
        },
        headers=hdr_a,
    )
    assert b_ok.status_code == 201
    budget_a_id = b_ok.json()["id"]

    # Nonexistent category_id rejected on rule, create budget, and update budget
    for resp in (
        client.post(
            "/categories/rules",
            json={"pattern": "BAD1", "category_name": "NoMatch", "category_id": 999999},
            headers=hdr_a,
        ),
        client.post(
            "/budgets",
            json={
                "month": 2,
                "year": 2027,
                "allocations": [
                    {"category_name": "NoMatch", "category_id": 999999, "allocated_amount": "100.00"}
                ],
            },
            headers=hdr_a,
        ),
        client.put(
            f"/budgets/{budget_a_id}",
            json={
                "allocations": [
                    {"category_name": "NoMatch", "category_id": 999999, "allocated_amount": "100.00"}
                ],
            },
            headers=hdr_a,
        ),
    ):
        assert resp.status_code == 404, resp.text

    # Another user's category_id rejected on rule, create budget, and update budget
    for resp in (
        client.post(
            "/categories/rules",
            json={"pattern": "STEAL", "category_name": "NoMatch", "category_id": cat_a_id},
            headers=hdr_b,
        ),
        client.post(
            "/budgets",
            json={
                "month": 3,
                "year": 2027,
                "allocations": [
                    {"category_name": "NoMatch", "category_id": cat_a_id, "allocated_amount": "100.00"}
                ],
            },
            headers=hdr_b,
        ),
    ):
        assert resp.status_code == 404, resp.text

    b_b = client.post("/budgets", json={"month": 4, "year": 2027, "allocations": []}, headers=hdr_b)
    assert b_b.status_code == 201
    put_cross = client.put(
        f"/budgets/{b_b.json()['id']}",
        json={
            "allocations": [
                {"category_name": "NoMatch", "category_id": cat_a_id, "allocated_amount": "100.00"}
            ],
        },
        headers=hdr_b,
    )
    assert put_cross.status_code == 404


def test_atomic_statement_upload_rolls_back_on_ingest_failure(client, db_session, monkeypatch):
    hdr = _auth_header(client, "atomic@example.com")
    csv_bytes = b"Date,Description,Amount,Type\n2026-12-01,COFFEE SHOP,120.00,debit\n"

    # Simulate failure during normalized transaction ingestion
    def _boom(*args, **kwargs):
        raise RuntimeError("simulated ingestion failure")

    monkeypatch.setattr(main_mod, "ingest_statement_transactions", _boom)

    with pytest.raises(RuntimeError, match="simulated ingestion failure"):
        client.post(
            "/upload-statement",
            files={"file": ("stmt.csv", io.BytesIO(csv_bytes), "text/csv")},
            headers=hdr,
        )

    assert db_session.query(Statement).count() == 0
    assert db_session.query(Transaction).count() == 0


def test_chunked_upload_size_limit(client):
    hdr = _auth_header(client, "upload_limit@example.com")
    oversized = b"Date,Description,Amount,Type\n" + (b"a" * (MAX_FILE_BYTES + 10))
    resp = client.post(
        "/upload-statement/preview",
        files={"file": ("big.csv", io.BytesIO(oversized), "text/csv")},
        headers=hdr,
    )
    assert resp.status_code == 413
    assert resp.json()["detail"]["code"] == "file_too_large"

    valid = b"Date,Description,Amount,Type\n2026-12-01,GROCERY,500.00,debit\n"
    ok_resp = client.post(
        "/upload-statement/preview",
        files={"file": ("ok.csv", io.BytesIO(valid), "text/csv")},
        headers=hdr,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["total_rows"] == 1


def test_security_headers_health_and_auto_create_default(client, monkeypatch):
    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.headers.get("x-content-type-options") == "nosniff"
    assert r_health.headers.get("x-frame-options") == "DENY"
    assert r_health.headers.get("referrer-policy") == "strict-origin-when-cross-origin"

    r_ready = client.get("/health/ready")
    assert r_ready.status_code == 200

    monkeypatch.delenv("AUTO_CREATE_TABLES", raising=False)
    monkeypatch.setenv("ENVIRONMENT", "production")
    assert main_mod.should_auto_create_tables() is False

    monkeypatch.setenv("ENVIRONMENT", "development")
    assert main_mod.should_auto_create_tables() is True


def test_get_account_summary_separates_liabilities_and_investment_cash(db_session):
    user = User(email="acct_sep@example.com", hashed_password="x", full_name="Sep User")
    db_session.add(user)
    db_session.flush()

    bank = FinancialAccount(
        user_id=user.id, name="Savings", account_type="savings",
        opening_balance=Decimal("100000.00"), is_reconciled=True, is_archived=False,
    )
    inv = FinancialAccount(
        user_id=user.id, name="Brokerage", account_type="investment",
        opening_balance=Decimal("50000.00"), is_reconciled=True, is_archived=False,
    )
    cc = FinancialAccount(
        user_id=user.id, name="Card", account_type="credit_card",
        opening_balance=Decimal("-20000.00"), is_reconciled=True, is_archived=False,
    )
    db_session.add_all([bank, inv, cc])
    db_session.commit()

    summary = get_account_summary(db_session, user)
    assert summary["total_liquid_verified_balance"] == 100000.0
    assert summary["verified_liquid_balance"] == 100000.0
    assert summary["investment_cash_balance"] == 50000.0
    assert summary["total_liabilities"] == 20000.0
    assert summary["verified_account_net_worth"] == 130000.0


def test_ai_provider_does_not_retry_invalid_json_and_sanitizes_tool_errors(db_session):
    bad_json_resp = mock.MagicMock(spec=httpx.Response)
    bad_json_resp.status_code = 200
    bad_json_resp.raise_for_status.return_value = None
    bad_json_resp.json.side_effect = ValueError("not json")

    with mock.patch("httpx.Client.post", return_value=bad_json_resp) as mock_post:
        with pytest.raises(RuntimeError, match="invalid JSON response"):
            provider_mod._post_json_with_retry(
                "https://example.invalid/chat", {}, {}, "Gemini", attempts=3
            )
        assert mock_post.call_count == 1

    user = User(email="tool_err@example.com", hashed_password="x", full_name="Err User")
    db_session.add(user)
    db_session.commit()
    with mock.patch.dict(
        "ai.tools.TOOL_FUNCTIONS",
        {"get_account_summary": mock.MagicMock(side_effect=RuntimeError("secret DB detail"))},
    ):
        res = execute_tool("get_account_summary", {}, db_session, user)
        assert res == {"error": "Tool execution failed due to an internal error."}
        assert "secret DB detail" not in str(res)


def test_signup_integrity_error_and_strict_jwt_user_id(client, db_session, monkeypatch):
    # Malformed non-int user_id claims must return 401
    for bad_payload in ({"user_id": "not-an-int"}, {"user_id": True}, {"user_id": None}):
        tok = create_access_token(bad_payload)
        r = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 401

    monkeypatch.setenv("RATE_LIMIT_ENABLED", "false")
    # Simulated concurrent IntegrityError on signup returns 400, not 500
    orig_commit = db_session.commit
    with mock.patch.object(
        db_session,
        "commit",
        side_effect=IntegrityError("INSERT", {}, Exception("unique violation")),
    ):
        r_dup = client.post(
            "/auth/signup",
            json={"email": "race@example.com", "password": "StrongPassword1!", "full_name": "Race"},
        )
        assert r_dup.status_code == 400
        assert "already registered" in r_dup.json()["detail"].lower()
    # Restore cleanly
    db_session.commit = orig_commit


def test_scheme_code_validation_blocks_path_traversal():
    for bad in ("../../admin", "12345?foo=bar", "123/456", "abc#frag", "bad code"):
        with pytest.raises(ValidationError):
            InvestmentCreate(name="MF", category="market", invested_amount=1000, scheme_code=bad)
        with pytest.raises(ValidationError):
            InvestmentUpdate(scheme_code=bad)
        with mock.patch("requests.get") as mock_get:
            assert market_data.get_mutual_fund_nav(bad) is None
            assert market_data.get_scheme_nav_history(bad) is None
            mock_get.assert_not_called()

    inv = InvestmentCreate(name="Nifty", category="market", invested_amount=1000, scheme_code="120716")
    assert inv.scheme_code == "120716"
