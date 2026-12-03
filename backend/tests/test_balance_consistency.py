"""
Regression test suite for overlapping transaction balance calculations and
cross-module account balance consistency.

Covers:
1. Normal account balances.
2. Duplicate overlapping statement imports.
3. Multiple overlapping statement periods.
4. Reconciliation of unreconciled transactions into existing accounts.
5. Merging accounts containing overlapping transactions.
6. Legitimate transactions with identical amounts.
7. Internal transfers affecting individual balances correctly.
8. Missing or null transaction metadata.
9. Decimal precision.
10. Cross-user isolation.
11. Consistency between account balances, dashboard (/analytics/cash-flow),
    reports (/reports/summary), and AI Copilot (get_account_summary).
"""

import datetime as dt
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app
from auth_utils import hash_password
from jwt_utils import create_access_token
from models import User, FinancialAccount, Statement, Transaction
from backfill import ingest_statement_transactions
from transactions import (
    is_overlap_metadata,
    is_overlap_transaction,
    should_contribute_to_balance,
    calculate_account_balance_totals,
)
from ai.tools import get_account_summary


@pytest.fixture
def balance_env():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSession()

    user_a = User(
        email="bal_user_a@example.com",
        full_name="Balance User A",
        hashed_password=hash_password("StrongPass123!"),
    )
    user_b = User(
        email="bal_user_b@example.com",
        full_name="Balance User B",
        hashed_password=hash_password("StrongPass123!"),
    )
    db.add_all([user_a, user_b])
    db.commit()
    db.refresh(user_a)
    db.refresh(user_b)

    token_a = create_access_token(data={"sub": user_a.email, "user_id": user_a.id})
    token_b = create_access_token(data={"sub": user_b.email, "user_id": user_b.id})

    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield {
            "client": client,
            "db": db,
            "user_a": user_a,
            "user_b": user_b,
            "headers_a": {"Authorization": f"Bearer {token_a}"},
            "headers_b": {"Authorization": f"Bearer {token_b}"},
        }

    app.dependency_overrides.clear()
    db.close()
    Base.metadata.drop_all(bind=engine)


def _create_verified_account(db, user_id: int, name: str, opening: Decimal) -> FinancialAccount:
    acc = FinancialAccount(
        user_id=user_id,
        name=name,
        account_type="savings",
        currency="INR",
        opening_balance=opening,
        is_reconciled=True,
        is_archived=False,
    )
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


def test_1_normal_account_balance_and_decimal_precision(balance_env):
    """Test #1 & #9: Normal balance math and exact Decimal paise precision."""
    client = balance_env["client"]
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    headers_a = balance_env["headers_a"]

    acc = _create_verified_account(db, user_a.id, "Primary Savings", Decimal("1000.10"))

    tx1 = Transaction(
        user_id=user_a.id,
        account_id=acc.id,
        date=dt.date(2026, 6, 1),
        description="Freelance payout",
        amount=Decimal("250.20"),
        type="credit",
        classification="income",
        category="Income",
        transaction_key="k1",
    )
    tx2 = Transaction(
        user_id=user_a.id,
        account_id=acc.id,
        date=dt.date(2026, 6, 2),
        description="Coffee & snacks",
        amount=Decimal("100.15"),
        type="debit",
        classification="expense",
        category="Food",
        transaction_key="k2",
    )
    db.add_all([tx1, tx2])
    db.commit()

    # 1000.10 + 250.20 - 100.15 = 1150.15 (avoids binary float 0.1+0.2 drift)
    bal, credits, debits = calculate_account_balance_totals(db, acc)
    assert bal == Decimal("1150.15")
    assert credits == Decimal("250.20")
    assert debits == Decimal("100.15")

    res = client.get(f"/accounts/{acc.id}", headers=headers_a)
    assert res.status_code == 200
    assert res.json()["calculated_balance"] == "1150.15"


def test_2_and_6_duplicate_overlapping_imports_and_identical_legit_txns(balance_env):
    """Test #2 & #6: Duplicate statement uploads exclude overlaps while preserving identical same-day repeats."""
    client = balance_env["client"]
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    headers_a = balance_env["headers_a"]

    acc = _create_verified_account(db, user_a.id, "HDFC Bank", Decimal("5000.00"))

    # Statement 1 has Salary (30000) and TWO legitimate identical Rs. 150.00 coffee debits
    stmt1 = Statement(
        user_id=user_a.id,
        filename="jan_feb.csv",
        result={
            "transactions": [
                {"date": "2026-01-05", "description": "UPI-SALARY-101", "amount": 30000.00, "type": "credit", "category": "Salary"},
                {"date": "2026-01-06", "description": "UPI-STARBUCKS-111", "amount": 150.00, "type": "debit", "category": "Food"},
                {"date": "2026-01-06", "description": "UPI-STARBUCKS-222", "amount": 150.00, "type": "debit", "category": "Food"},
            ]
        },
    )
    db.add(stmt1)
    db.commit()
    db.refresh(stmt1)
    res1 = ingest_statement_transactions(db, stmt1, account_id=acc.id)
    assert res1["rows_inserted"] == 3
    assert res1["overlap_detected"] == 0

    # Statement 2 re-uploads overlapping window (Salary + 1 coffee + 1 new rent debit 10000)
    stmt2 = Statement(
        user_id=user_a.id,
        filename="jan_overlap.csv",
        result={
            "transactions": [
                {"date": "2026-01-05", "description": "UPI-SALARY-101", "amount": 30000.00, "type": "credit", "category": "Salary"},
                {"date": "2026-01-06", "description": "UPI-STARBUCKS-999", "amount": 150.00, "type": "debit", "category": "Food"},
                {"date": "2026-01-10", "description": "NEFT-RENT-JAN", "amount": 10000.00, "type": "debit", "category": "Rent"},
            ]
        },
    )
    db.add(stmt2)
    db.commit()
    db.refresh(stmt2)
    res2 = ingest_statement_transactions(db, stmt2, account_id=acc.id)
    assert res2["rows_inserted"] == 3
    assert res2["overlap_detected"] == 2  # Salary and 1 Starbucks flagged as overlap

    # All 6 audit rows must be preserved in DB
    all_rows = db.query(Transaction).filter(Transaction.account_id == acc.id).all()
    assert len(all_rows) == 6
    assert sum(1 for t in all_rows if is_overlap_transaction(t)) == 2
    assert sum(1 for t in all_rows if should_contribute_to_balance(t)) == 4

    # Expected balance: 5000.00 + 30000.00 - (150.00 + 150.00 + 10000.00) = 24700.00
    res = client.get(f"/accounts/{acc.id}", headers=headers_a)
    assert res.status_code == 200
    assert res.json()["calculated_balance"] == "24700.00"
    assert res.json()["transaction_count"] == 6


def test_3_multiple_overlapping_statement_periods(balance_env):
    """Test #3: 3 overlapping statement periods preserve exact cumulative non-duplicate balance."""
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    acc = _create_verified_account(db, user_a.id, "ICICI Bank", Decimal("1000.00"))

    # Jan statement: +10000, -2000
    s1 = Statement(
        user_id=user_a.id,
        filename="p1.csv",
        result={
            "transactions": [
                {"date": "2026-01-01", "description": "PAYROLL", "amount": 10000.00, "type": "credit", "category": "Salary"},
                {"date": "2026-01-15", "description": "GROCERY MART", "amount": 2000.00, "type": "debit", "category": "Groceries"},
            ]
        },
    )
    # Jan-Feb statement: overlaps -2000, adds -1500
    s2 = Statement(
        user_id=user_a.id,
        filename="p2.csv",
        result={
            "transactions": [
                {"date": "2026-01-15", "description": "GROCERY MART", "amount": 2000.00, "type": "debit", "category": "Groceries"},
                {"date": "2026-02-02", "description": "POWER BILL", "amount": 1500.00, "type": "debit", "category": "Bills"},
            ]
        },
    )
    # Q1 summary statement: overlaps +10000, -2000, -1500, adds -500
    s3 = Statement(
        user_id=user_a.id,
        filename="p3.csv",
        result={
            "transactions": [
                {"date": "2026-01-01", "description": "PAYROLL", "amount": 10000.00, "type": "credit", "category": "Salary"},
                {"date": "2026-01-15", "description": "GROCERY MART", "amount": 2000.00, "type": "debit", "category": "Groceries"},
                {"date": "2026-02-02", "description": "POWER BILL", "amount": 1500.00, "type": "debit", "category": "Bills"},
                {"date": "2026-03-01", "description": "MOBILE PLAN", "amount": 500.00, "type": "debit", "category": "Bills"},
            ]
        },
    )
    for s in (s1, s2, s3):
        db.add(s)
        db.commit()
        db.refresh(s)
        ingest_statement_transactions(db, s, account_id=acc.id)

    # Expected: 1000 + 10000 - 2000 - 1500 - 500 = 7000.00
    bal, credits, debits = calculate_account_balance_totals(db, acc)
    assert credits == Decimal("10000.00")
    assert debits == Decimal("4000.00")
    assert bal == Decimal("7000.00")


def test_4_and_5_reconciliation_and_merge_with_overlaps(balance_env):
    """Test #4 & #5: In-place reconciliation and merging imported accounts exclude overlap duplicates."""
    client = balance_env["client"]
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    headers_a = balance_env["headers_a"]

    # Verified target account with 10000 opening and 1 existing transaction (-1200)
    target = _create_verified_account(db, user_a.id, "Verified Checking", Decimal("10000.00"))
    existing_tx = Transaction(
        user_id=user_a.id,
        account_id=target.id,
        date=dt.date(2026, 4, 1),
        description="Internet Bill",
        amount=Decimal("1200.00"),
        type="debit",
        classification="expense",
        category="Bills",
        transaction_key="2026-04-01_INTERNET BILL_1200.0",
    )
    db.add(existing_tx)

    # Unreconciled placeholder account containing:
    # - duplicate of Internet Bill (-1200) -> should be marked overlap on merge
    # - already flagged overlap transaction (-9999) -> stays excluded
    # - new valid credit (+4500) -> should be included
    imported = FinancialAccount(
        user_id=user_a.id,
        name="Imported Statements",
        account_type="imported",
        currency="INR",
        opening_balance=Decimal("0.00"),
        is_reconciled=False,
        is_archived=False,
    )
    db.add(imported)
    db.commit()
    db.refresh(imported)

    dup_tx = Transaction(
        user_id=user_a.id,
        account_id=imported.id,
        date=dt.date(2026, 4, 1),
        description="Internet Bill",
        amount=Decimal("1200.00"),
        type="debit",
        classification="expense",
        category="Bills",
        transaction_key="2026-04-01_INTERNET BILL_1200.0",
        import_metadata={"is_overlap": False},
    )
    prior_overlap = Transaction(
        user_id=user_a.id,
        account_id=imported.id,
        date=dt.date(2026, 4, 2),
        description="Duplicate Rent",
        amount=Decimal("9999.00"),
        type="debit",
        classification="expense",
        category="Rent",
        transaction_key="2026-04-02_DUPLICATE RENT_9999.0",
        import_metadata={"is_overlap": True},
    )
    valid_credit = Transaction(
        user_id=user_a.id,
        account_id=imported.id,
        date=dt.date(2026, 4, 5),
        description="Tax Refund",
        amount=Decimal("4500.00"),
        type="credit",
        classification="income",
        category="Income",
        transaction_key="2026-04-05_TAX REFUND_4500.0",
        import_metadata={"is_overlap": False},
    )
    db.add_all([dup_tx, prior_overlap, valid_credit])
    db.commit()

    # Before merge: imported account calculated_balance must be None
    pre_res = client.get(f"/accounts/{imported.id}", headers=headers_a)
    assert pre_res.status_code == 200
    assert pre_res.json()["calculated_balance"] is None

    # Merge imported into target
    merge_res = client.post(
        f"/accounts/{imported.id}/reconcile",
        headers=headers_a,
        json={"merge_into_account_id": target.id},
    )
    assert merge_res.status_code == 200
    merged_acc = merge_res.json()

    # Expected balance: 10000.00 - 1200.00 + 4500.00 = 13300.00
    assert merged_acc["calculated_balance"] == "13300.00"
    assert merged_acc["transaction_count"] == 4  # All audit rows preserved

    db.refresh(dup_tx)
    db.refresh(prior_overlap)
    db.refresh(valid_credit)
    assert dup_tx.import_metadata.get("is_overlap") is True
    assert dup_tx.import_metadata.get("merged_duplicate") is True
    assert prior_overlap.import_metadata.get("is_overlap") is True
    assert valid_credit.import_metadata.get("is_overlap") is False

    # Also test in-place reconciliation excludes any pre-flagged overlap rows
    in_place_acc = FinancialAccount(
        user_id=user_a.id,
        name="Unreconciled Bank",
        account_type="imported",
        opening_balance=Decimal("2000.00"),
        is_reconciled=False,
    )
    db.add(in_place_acc)
    db.commit()
    db.refresh(in_place_acc)
    db.add_all([
        Transaction(
            user_id=user_a.id,
            account_id=in_place_acc.id,
            date=dt.date(2026, 4, 10),
            description="Valid Debit",
            amount=Decimal("500.00"),
            type="debit",
            classification="expense",
            category="Food",
            transaction_key="ip1",
            import_metadata={"is_overlap": False},
        ),
        Transaction(
            user_id=user_a.id,
            account_id=in_place_acc.id,
            date=dt.date(2026, 4, 10),
            description="Overlap Debit",
            amount=Decimal("500.00"),
            type="debit",
            classification="expense",
            category="Food",
            transaction_key="ip2",
            import_metadata={"is_overlap": True},
        ),
    ])
    db.commit()
    rec_res = client.post(
        f"/accounts/{in_place_acc.id}/reconcile",
        headers=headers_a,
        json={"name": "SBI Verified", "account_type": "savings", "masked_identifier": "XX1010"},
    )
    assert rec_res.status_code == 200
    # 2000.00 - 500.00 = 1500.00 (overlap 500 excluded)
    assert rec_res.json()["calculated_balance"] == "1500.00"


def test_7_and_8_transfers_and_missing_null_metadata(balance_env):
    """Test #7 & #8: Paired transfers update individual account balances; null/missing metadata handled safely."""
    client = balance_env["client"]
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    headers_a = balance_env["headers_a"]

    acc1 = _create_verified_account(db, user_a.id, "Checking A", Decimal("20000.00"))
    acc2 = _create_verified_account(db, user_a.id, "Savings B", Decimal("5000.00"))

    # Add transactions with None metadata, empty dict {}, and explicit False
    db.add_all([
        Transaction(
            user_id=user_a.id,
            account_id=acc1.id,
            date=dt.date(2026, 6, 1),
            description="Null meta credit",
            amount=Decimal("1000.00"),
            type="credit",
            classification="income",
            category="Income",
            transaction_key="m1",
            import_metadata=None,
        ),
        Transaction(
            user_id=user_a.id,
            account_id=acc1.id,
            date=dt.date(2026, 6, 2),
            description="Empty dict debit",
            amount=Decimal("250.00"),
            type="debit",
            classification="expense",
            category="Food",
            transaction_key="m2",
            import_metadata={},
        ),
    ])
    db.commit()

    assert is_overlap_metadata(None) is False
    assert is_overlap_metadata({}) is False
    assert is_overlap_metadata({"is_overlap": False}) is False
    assert is_overlap_metadata({"is_overlap": True}) is True

    # Execute paired transfer of 7500.00 from Checking A to Savings B
    trf = client.post(
        "/transactions/transfer",
        headers=headers_a,
        json={
            "from_account_id": acc1.id,
            "to_account_id": acc2.id,
            "amount": "7500.00",
            "date": "2026-06-05",
            "description": "Monthly reserve move",
        },
    )
    assert trf.status_code == 201

    # Checking A: 20000 + 1000 - 250 - 7500 = 13250.00
    # Savings B: 5000 + 7500 = 12500.00
    r1 = client.get(f"/accounts/{acc1.id}", headers=headers_a).json()
    r2 = client.get(f"/accounts/{acc2.id}", headers=headers_a).json()
    assert r1["calculated_balance"] == "13250.00"
    assert r2["calculated_balance"] == "12500.00"


def test_10_and_11_cross_user_isolation_and_cross_module_consistency(balance_env):
    """Test #10 & #11: Cross-user isolation and exact agreement across Accounts, Dashboard, Reports, and AI tools."""
    client = balance_env["client"]
    db = balance_env["db"]
    user_a = balance_env["user_a"]
    user_b = balance_env["user_b"]
    headers_a = balance_env["headers_a"]

    acc_a = _create_verified_account(db, user_a.id, "Alpha Bank", Decimal("10000.00"))
    acc_b = _create_verified_account(db, user_b.id, "Beta Bank", Decimal("500000.00"))

    today = dt.date.today()
    # User A legitimate + overlap + foreign-user poisoned row (different user_id pointing nowhere valid)
    db.add_all([
        Transaction(
            user_id=user_a.id,
            account_id=acc_a.id,
            date=today,
            description="Salary",
            amount=Decimal("40000.00"),
            type="credit",
            classification="income",
            category="Salary",
            transaction_key="u_a1",
            import_metadata={"is_overlap": False},
        ),
        Transaction(
            user_id=user_a.id,
            account_id=acc_a.id,
            date=today,
            description="Salary Duplicate",
            amount=Decimal("40000.00"),
            type="credit",
            classification="income",
            category="Salary",
            transaction_key="u_a1_dup",
            import_metadata={"is_overlap": True},
        ),
        Transaction(
            user_id=user_a.id,
            account_id=acc_a.id,
            date=today,
            description="Groceries",
            amount=Decimal("6500.50"),
            type="debit",
            classification="expense",
            category="Groceries",
            transaction_key="u_a2",
            import_metadata=None,
        ),
        # Cross-user tx in User B's account
        Transaction(
            user_id=user_b.id,
            account_id=acc_b.id,
            date=today,
            description="User B Bonus",
            amount=Decimal("250000.00"),
            type="credit",
            classification="income",
            category="Salary",
            transaction_key="u_b1",
        ),
    ])
    db.commit()

    # Expected User A balance: 10000.00 + 40000.00 - 6500.50 = 43499.50
    expected_bal = 43499.50

    # 1. Accounts API
    acc_res = client.get(f"/accounts/{acc_a.id}", headers=headers_a).json()
    assert acc_res["calculated_balance"] == "43499.50"

    # 2. Dashboard / Cash Flow Analytics API
    cf_res = client.get("/analytics/cash-flow", headers=headers_a).json()
    cf_acc = next(a for a in cf_res["accounts"] if a["id"] == acc_a.id)
    assert float(cf_acc["calculated_balance"]) == expected_bal
    assert float(cf_acc["total_credits"]) == 40000.00
    assert float(cf_acc["total_debits"]) == 6500.50
    assert len(cf_res["accounts"]) == 1  # Strictly isolated from User B

    # 3. Reports API
    rep_res = client.get("/reports/summary", headers=headers_a).json()
    assert rep_res["net_worth"]["verified_liquid_balance"] == expected_bal

    # 4. AI Copilot Tool
    ai_res = get_account_summary(db=db, user=user_a)
    assert ai_res["total_liquid_verified_balance"] == expected_bal
    assert ai_res["accounts"][0]["verified_balance"] == expected_bal
    assert len(ai_res["accounts"]) == 1

