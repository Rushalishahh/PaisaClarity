"""Idempotent synthetic local demonstration seed script for PaisaClarity.

Safety guarantees:
1. Refuses to run unless DATABASE_URL explicitly targets a local SQLite database
   (e.g. demo_local.db) and NEVER connects to Supabase or production hosts.
2. Creates/resets ONLY the local demo user (aarav.sharma@paisaclarity.demo) with
   100% synthetic INR financial records across 12 months (Jan-Dec 2026).
3. Also generates synthetic upload test files in backend/data/demo_uploads/
   covering CSV, overlapping/duplicate CSV, custom-column CSV, XLSX, and PDF.

Usage (from repo root):
    $env:DATABASE_URL="sqlite:///C:/.../backend/demo_local.db"
    $env:ENVIRONMENT="development"
    $env:MOCK_AI="true"
    backend\\venv\\Scripts\\python backend\\scripts\\seed_demo.py --reset
"""

from __future__ import annotations

import argparse
import datetime as dt
from decimal import Decimal
import io
import os
from pathlib import Path
import sys
import uuid

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
DEMO_DB_DEFAULT = BACKEND_DIR / "demo_local.db"
DEMO_UPLOADS_DIR = BACKEND_DIR / "data" / "demo_uploads"

# Enforce isolated database BEFORE importing application modules that call load_dotenv()
raw_db_url = os.environ.get("DATABASE_URL", "").strip()
if not raw_db_url:
    raw_db_url = f"sqlite:///{DEMO_DB_DEFAULT.as_posix()}"
    os.environ["DATABASE_URL"] = raw_db_url

os.environ.setdefault("ENVIRONMENT", "development")
os.environ.setdefault("MOCK_AI", "true")
os.environ.setdefault("AUTO_CREATE_TABLES", "false")
os.environ.setdefault("SECRET_KEY", "paisaclarity-local-demo-secret-key-at-least-32-chars")
os.environ.setdefault("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
os.environ["GEMINI_API_KEY"] = ""
os.environ["OPENAI_API_KEY"] = ""
os.environ.pop("RENDER", None)

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy.engine import make_url

_parsed_url = make_url(raw_db_url)
_is_local_sqlite = raw_db_url.startswith("sqlite:///")
_is_local_postgres = (
    raw_db_url.startswith("postgresql")
    and (_parsed_url.host in ("127.0.0.1", "localhost"))
)
if "supabase" in raw_db_url.lower() or not (_is_local_sqlite or _is_local_postgres):
    raise RuntimeError(
        f"SAFETY ABORT: seed_demo.py only permits isolated local SQLite or localhost PostgreSQL DATABASE_URLs, got: {raw_db_url}"
    )

import pandas as pd
from alembic import command
from alembic.config import Config
from sqlalchemy import text

from database import Base, SessionLocal, engine, mask_url
from auth_utils import hash_password
from models import (
    AIConversation,
    AIMessage,
    Budget,
    BudgetAllocation,
    CategorizationRule,
    Category,
    FinancialAccount,
    FinancialAlert,
    Investment,
    RecurringPayment,
    SavingsContribution,
    SavingsGoal,
    Statement,
    Transaction,
    User,
)
from ingest import parse_statement
from main import _analysis_from_transactions
from backfill import ingest_statement_transactions
from categorizer import normalize_description
from transactions import transactions_to_rows, transaction_key
from alert_routes import evaluate_financial_alerts

DEMO_EMAIL = "aarav.sharma@paisaclarity.demo"
DEMO_PASSWORD = "DemoUser@2026!"
DEMO_FULL_NAME = "Aarav Sharma"


def verify_isolated_database() -> None:
    """Confirm effective SQLAlchemy engine target is strictly local SQLite or localhost PostgreSQL."""
    masked = mask_url(str(engine.url))
    host = engine.url.host
    is_safe_sqlite = masked.startswith("sqlite:///")
    is_safe_pg = masked.startswith("postgresql") and host in ("127.0.0.1", "localhost")
    if "supabase" in masked.lower() or not (is_safe_sqlite or is_safe_pg):
        raise RuntimeError(f"SAFETY ABORT: Refusing to run against non-isolated engine: {masked}")
    print(f"[DEMO] Verified isolated database target: {masked}")


def run_alembic_migrations() -> None:
    """Run Alembic migrations (PostgreSQL) or create_all + stamp head (SQLite)."""
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    cfg.set_main_option("sqlalchemy.url", str(engine.url))
    if str(engine.url).startswith("sqlite:///"):
        # Early migrations use PostgreSQL sa.text('now()'); SQLite dev uses create_all + stamp
        Base.metadata.create_all(bind=engine)
        command.stamp(cfg, "head")
        print("[DEMO] SQLite schema created via metadata and stamped at Alembic head.")
    else:
        command.upgrade(cfg, "head")
        print("[DEMO] Alembic migrations applied to head cleanly.")


def _csv_bytes_from_rows(rows: list[dict]) -> bytes:
    df = pd.DataFrame(rows)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue().encode("utf-8")


def _build_statement_rows(months: list[tuple[int, int]], start_balance: float) -> list[dict]:
    """Generate realistic Indian bank rows across specified (year, month) pairs."""
    rows = []
    bal = start_balance

    def add_row(d: dt.date, desc: str, debit: float | None = None, credit: float | None = None, ref: str = ""):
        nonlocal bal
        if credit:
            bal = round(bal + credit, 2)
        if debit:
            bal = round(bal - debit, 2)
        rows.append({
            "Txn Date": d.strftime("%d/%m/%Y"),
            "Value Date": d.strftime("%d/%m/%Y"),
            "Description": desc,
            "Ref No./Cheque No.": ref,
            "Withdrawal Amt.": f"{debit:.2f}" if debit else "",
            "Deposit Amt.": f"{credit:.2f}" if credit else "",
            "Closing Balance": f"{bal:.2f}",
        })

    for idx, (yr, mo) in enumerate(months):
        add_row(dt.date(yr, mo, 1), f"NEFT-HDFCN{yr}{mo:02d}-ACME INDIA TECH-SALARY", credit=95000.00, ref=f"SAL{yr}{mo:02d}")
        add_row(dt.date(yr, mo, 3), f"NEFT-HSR-LAYOUT-LANDLORD-RENT-{yr}{mo:02d}", debit=22000.00, ref=f"RNT{yr}{mo:02d}")
        add_row(dt.date(yr, mo, 5), f"ACH DR ZERODHA COIN SIP NIFTY50", debit=10000.00, ref=f"SIP{yr}{mo:02d}A")
        add_row(dt.date(yr, mo, 5), f"ACH DR PARAG PARIKH FLEXI CAP SIP", debit=7500.00, ref=f"SIP{yr}{mo:02d}B")
        add_row(dt.date(yr, mo, 6), f"ACH DR NETFLIX INDIA", debit=649.00)
        add_row(dt.date(yr, mo, 7), f"UPI/100{mo}01/BIGBASKET/okicici/groceries", debit=2450.00 + (idx % 3) * 280)
        add_row(dt.date(yr, mo, 9), f"UPI/100{mo}02/SWIGGY/okaxis/dinner", debit=485.00 + (idx % 4) * 65)
        add_row(dt.date(yr, mo, 10), f"BBPS-BESCOM ELECTRICITY BILL {yr}{mo:02d}", debit=1680.00 + (idx % 3) * 190)
        add_row(dt.date(yr, mo, 12), f"UPI/100{mo}03/AIRTEL FIBER/okhdfcbank/broadband", debit=1179.00)
        add_row(dt.date(yr, mo, 13), f"ACH DR SPOTIFY INDIA", debit=119.00)
        add_row(dt.date(yr, mo, 15), f"UPI/100{mo}04/UBER INDIA/okaxis/commute", debit=380.00 + (idx % 3) * 55)
        add_row(dt.date(yr, mo, 16), f"POS 4312XXXXXX9912 DMART BENGALURU", debit=2890.00 + (idx % 2) * 340)
        add_row(dt.date(yr, mo, 18), f"UPI/100{mo}05/ZOMATO/paytm/lunch", debit=520.00 + (idx % 3) * 80)
        add_row(dt.date(yr, mo, 20), f"UPI/100{mo}06/BLINKIT/okicici/quick groceries", debit=840.00 + (idx % 4) * 95)
        add_row(dt.date(yr, mo, 22), f"UPI/100{mo}07/APOLLO PHARMACY/okhdfcbank/meds", debit=690.00 + (idx % 2) * 210)
        add_row(dt.date(yr, mo, 24), f"POS HP PETROL PUMP BENGALURU", debit=1950.00)
        add_row(dt.date(yr, mo, 25), f"UPI/100{mo}08/AMAZON INDIA/okicici/shopping", debit=2150.00 + (idx % 3) * 620)
        add_row(dt.date(yr, mo, 27), f"UPI/100{mo}09/BOOKMYSHOW IMAX/okaxis/movie", debit=780.00)

        # Freelance side-consulting income in Mar, Jun, Sep, Nov 2026
        if mo in (3, 6, 9, 11):
            add_row(dt.date(yr, mo, 19), f"IMPS-CLIENT-UX-AUDIT-FREELANCE-{yr}{mo:02d}", credit=22500.00, ref=f"FRL{mo:02d}")

        # Deliberate spending spikes / anomalies in Oct 2026 (Festive Electronics) & Aug 2026 (Dental Care)
        if mo == 8:
            add_row(dt.date(yr, mo, 21), "POS MANIPAL HOSPITAL DIAGNOSTICS", debit=11400.00)
        if mo == 10:
            add_row(dt.date(yr, mo, 19), "POS CROMA DIWALI APPLIANCES", debit=29500.00)
            add_row(dt.date(yr, mo, 26), "UPI/101099/RAHUL VERMA/okicici/settlement", debit=1350.00)

    return rows


def _ingest_csv_statement(db, user: User, filename: str, csv_bytes: bytes, account: FinancialAccount | None, uploaded_at: dt.datetime | None = None) -> Statement:
    """Parse and persist a synthetic statement using the live backend ingestion pipeline."""
    parsed = parse_statement(csv_bytes, filename)
    df = parsed.transactions
    response = _analysis_from_transactions(df)
    response["ingest_report"] = parsed.report
    response["transactions"] = transactions_to_rows(df)

    # Compute overlap warnings cleanly just like /upload-statement
    prev_stmts = (
        db.query(Statement)
        .filter(Statement.user_id == user.id)
        .order_by(Statement.uploaded_at.asc())
        .all()
    )
    if prev_stmts:
        seen = set()
        for prev in prev_stmts:
            for r in ((prev.result or {}).get("transactions") or []):
                try:
                    seen.add(transaction_key(r.get("date"), r.get("description"), r.get("amount")))
                except Exception:
                    continue
        dup_count = sum(
            1
            for r in response["transactions"]
            if transaction_key(r.get("date"), r.get("description"), r.get("amount")) in seen
        )
        if dup_count:
            response["ingest_report"].setdefault("warnings", []).append(
                f"{dup_count} duplicate transaction(s) already present in earlier statements - excluded from combined (scope=all) totals."
            )

    stmt = Statement(
        user_id=user.id,
        filename=filename,
        result=response,
        uploaded_at=uploaded_at or dt.datetime.now(dt.timezone.utc),
    )
    db.add(stmt)
    db.commit()
    db.refresh(stmt)

    ingest_statement_transactions(db, stmt, account_id=account.id if account else None)
    return stmt


def _generate_demo_upload_files() -> list[Path]:
    """Generate clean, 100% synthetic files for manual user testing in /dashboard."""
    DEMO_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    generated = []

    # 1. Fresh December 2026 HDFC CSV (non-overlapping dates)
    dec_rows = [
        {"Txn Date": "05/12/2026", "Value Date": "05/12/2026", "Description": "UPI/6120501/BIGBASKET/okicici/weekly veg", "Ref No./Cheque No.": "", "Withdrawal Amt.": "1840.00", "Deposit Amt.": "", "Closing Balance": "312450.00"},
        {"Txn Date": "06/12/2026", "Value Date": "06/12/2026", "Description": "UPI/6120601/SWIGGY/okaxis/sunday biryani", "Ref No./Cheque No.": "", "Withdrawal Amt.": "645.00", "Deposit Amt.": "", "Closing Balance": "311805.00"},
        {"Txn Date": "07/12/2026", "Value Date": "07/12/2026", "Description": "UPI/6120701/METRO RAIL BENGALURU/okicici/topup", "Ref No./Cheque No.": "", "Withdrawal Amt.": "500.00", "Deposit Amt.": "", "Closing Balance": "311305.00"},
        {"Txn Date": "08/12/2026", "Value Date": "08/12/2026", "Description": "UPI/6120801/MYNTRA/okhdfcbank/winter jacket", "Ref No./Cheque No.": "", "Withdrawal Amt.": "3299.00", "Deposit Amt.": "", "Closing Balance": "308006.00"},
        {"Txn Date": "09/12/2026", "Value Date": "09/12/2026", "Description": "UPI/6120901/ANANYA GUPTA/okaxis/gift split", "Ref No./Cheque No.": "", "Withdrawal Amt.": "1200.00", "Deposit Amt.": "", "Closing Balance": "306806.00"},
        {"Txn Date": "10/12/2026", "Value Date": "10/12/2026", "Description": "IMPS-FREELANCE-ADVISORY-BONUS", "Ref No./Cheque No.": "FR1201", "Withdrawal Amt.": "", "Deposit Amt.": "15000.00", "Closing Balance": "321806.00"},
    ]
    p_fresh = DEMO_UPLOADS_DIR / "demo_december_hdfc_fresh.csv"
    pd.DataFrame(dec_rows).to_csv(p_fresh, index=False)
    generated.append(p_fresh)

    # 2. Overlapping / Duplicate test CSV (matches Nov 2026 rows + 1 new item)
    overlap_rows = [
        {"Txn Date": "01/11/2026", "Value Date": "01/11/2026", "Description": "NEFT-HDFCN202611-ACME INDIA TECH-SALARY", "Ref No./Cheque No.": "SAL202611", "Withdrawal Amt.": "", "Deposit Amt.": "95000.00", "Closing Balance": "295000.00"},
        {"Txn Date": "03/11/2026", "Value Date": "03/11/2026", "Description": "NEFT-HSR-LAYOUT-LANDLORD-RENT-202611", "Ref No./Cheque No.": "RNT202611", "Withdrawal Amt.": "22000.00", "Deposit Amt.": "", "Closing Balance": "273000.00"},
        {"Txn Date": "06/11/2026", "Value Date": "06/11/2026", "Description": "ACH DR NETFLIX INDIA", "Ref No./Cheque No.": "", "Withdrawal Amt.": "649.00", "Deposit Amt.": "", "Closing Balance": "272351.00"},
        {"Txn Date": "12/12/2026", "Value Date": "12/12/2026", "Description": "UPI/6121201/PHARMEASY/okicici/vitamins", "Ref No./Cheque No.": "", "Withdrawal Amt.": "920.00", "Deposit Amt.": "", "Closing Balance": "271431.00"},
    ]
    p_overlap = DEMO_UPLOADS_DIR / "demo_overlap_duplicate_test.csv"
    pd.DataFrame(overlap_rows).to_csv(p_overlap, index=False)
    generated.append(p_overlap)

    # 3. Excel (.xlsx) ICICI secondary statement
    xlsx_rows = [
        {"Transaction Date": "05/11/2026", "Description": "UPI/ICICI/ZOMATO/dinner", "Withdrawal": 740.00, "Deposit": None, "Balance": 114260.00},
        {"Transaction Date": "11/11/2026", "Description": "UPI/ICICI/AMAZON INDIA/headphones", "Withdrawal": 2499.00, "Deposit": None, "Balance": 111761.00},
        {"Transaction Date": "18/11/2026", "Description": "IMPS-SAVINGS-INTEREST-CREDIT", "Withdrawal": None, "Deposit": 845.00, "Balance": 112606.00},
        {"Transaction Date": "25/11/2026", "Description": "UPI/ICICI/ZEPTO/milk and bread", "Withdrawal": 480.00, "Deposit": None, "Balance": 112126.00},
    ]
    p_xlsx = DEMO_UPLOADS_DIR / "demo_icici_secondary.xlsx"
    pd.DataFrame(xlsx_rows).to_excel(p_xlsx, index=False)
    generated.append(p_xlsx)

    # 4. Custom header names CSV to test Column Mapping recovery modal
    custom_rows = [
        {"Posted On": "02/12/2026", "Memo": "UPI/CUSTOM/THIRD WAVE COFFEE/espresso", "Debit INR": "340.00", "Credit INR": "", "Closing Bal": "99660.00"},
        {"Posted On": "03/12/2026", "Memo": "UPI/CUSTOM/BIGBASKET/fruits", "Debit INR": "1150.00", "Credit INR": "", "Closing Bal": "98510.00"},
        {"Posted On": "04/12/2026", "Memo": "UPI/CUSTOM/UBER INDIA/office cab", "Debit INR": "410.00", "Credit INR": "", "Closing Bal": "98100.00"},
    ]
    p_mapping = DEMO_UPLOADS_DIR / "demo_custom_columns_mapping.csv"
    pd.DataFrame(custom_rows).to_csv(p_mapping, index=False)
    generated.append(p_mapping)

    # 5. Clean bordered PDF statement using ReportLab
    p_pdf = DEMO_UPLOADS_DIR / "demo_axis_statement.pdf"
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

        doc = SimpleDocTemplate(str(p_pdf), pagesize=landscape(A4))
        styles = getSampleStyleSheet()
        pdf_table_data = [
            ["Txn Date", "Value Date", "Description", "Ref No./Cheque No.", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"],
            ["02/12/2026", "02/12/2026", "UPI/AXIS/SWIGGY/lunch", "", "425.00", "", "89575.00"],
            ["04/12/2026", "04/12/2026", "UPI/AXIS/AMAZON/keyboard", "", "2199.00", "", "87376.00"],
            ["06/12/2026", "06/12/2026", "UPI/AXIS/AIRTEL/mobile", "", "599.00", "", "86777.00"],
        ]
        t = Table(pdf_table_data, repeatRows=1)
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.black),
            ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
        ]))
        doc.build([
            Paragraph("<b>AXIS DEMO BANK - Synthetic Statement</b>", styles["Heading3"]),
            Spacer(1, 8),
            t,
        ])
        generated.append(p_pdf)
    except Exception as exc:
        print(f"[DEMO] Skipped PDF generation: {exc}")

    return generated


SYSTEM_CATEGORIES = [
    ("Income", "income"),
    ("Investments", "investment"),
    ("Transfers", "transfer"),
    ("Rent", "expense"),
    ("EMI & Loans", "expense"),
    ("Insurance", "expense"),
    ("Cash Withdrawal", "expense"),
    ("Food", "expense"),
    ("Groceries", "expense"),
    ("Shopping", "expense"),
    ("Transport", "expense"),
    ("Travel", "expense"),
    ("Bills", "expense"),
    ("Entertainment", "expense"),
    ("Health", "expense"),
    ("Education", "expense"),
    ("Other", "expense"),
]


def _ensure_system_categories(db) -> None:
    """Ensure the 17 standard system categories exist (needed for SQLite metadata fallback)."""
    existing = {
        c.name.lower()
        for c in db.query(Category).filter(Category.is_system == True).all()
    }
    added = 0
    for cat_name, cat_type in SYSTEM_CATEGORIES:
        if cat_name.lower() not in existing:
            db.add(Category(name=cat_name, category_type=cat_type, is_system=True, user_id=None))
            added += 1
    if added:
        db.commit()


def seed_demo_data(reset: bool = False) -> None:
    verify_isolated_database()
    run_alembic_migrations()

    db = SessionLocal()
    try:
        _ensure_system_categories(db)
        existing_user = db.query(User).filter(User.email == DEMO_EMAIL).first()
        if existing_user:
            if not reset:
                print(f"[DEMO] Demo user '{DEMO_EMAIL}' already exists. Pass --reset to recreate cleanly.")
                _generate_demo_upload_files()
                return
            print(f"[DEMO] --reset passed: purging existing records for '{DEMO_EMAIL}' (preserving user id {existing_user.id})...")
            db.query(Transaction).filter(Transaction.user_id == existing_user.id).delete()
            db.query(Statement).filter(Statement.user_id == existing_user.id).delete()
            db.query(Investment).filter(Investment.user_id == existing_user.id).delete()
            db.query(FinancialAlert).filter(FinancialAlert.user_id == existing_user.id).delete()
            db.query(RecurringPayment).filter(RecurringPayment.user_id == existing_user.id).delete()
            db.query(SavingsContribution).filter(SavingsContribution.user_id == existing_user.id).delete()
            db.query(SavingsGoal).filter(SavingsGoal.user_id == existing_user.id).delete()
            for b in db.query(Budget).filter(Budget.user_id == existing_user.id).all():
                db.query(BudgetAllocation).filter(BudgetAllocation.budget_id == b.id).delete()
            db.query(Budget).filter(Budget.user_id == existing_user.id).delete()
            for conv in db.query(AIConversation).filter(AIConversation.user_id == existing_user.id).all():
                db.query(AIMessage).filter(AIMessage.conversation_id == conv.id).delete()
            db.query(AIConversation).filter(AIConversation.user_id == existing_user.id).delete()
            db.query(CategorizationRule).filter(CategorizationRule.user_id == existing_user.id).delete()
            db.query(FinancialAccount).filter(FinancialAccount.user_id == existing_user.id).delete()
            db.query(Category).filter(Category.user_id == existing_user.id).delete()
            existing_user.hashed_password = hash_password(DEMO_PASSWORD)
            existing_user.full_name = DEMO_FULL_NAME
            existing_user.alert_preferences = {
                "budget_alerts": True,
                "recurring_alerts": True,
                "unusual_spending_alerts": True,
                "goal_alerts": True,
                "large_expense_threshold": "10000.00",
            }
            db.commit()
            user = existing_user
        else:
            user = User(
                email=DEMO_EMAIL,
                hashed_password=hash_password(DEMO_PASSWORD),
                full_name=DEMO_FULL_NAME,
                alert_preferences={
                    "budget_alerts": True,
                    "recurring_alerts": True,
                    "unusual_spending_alerts": True,
                    "goal_alerts": True,
                    "large_expense_threshold": "10000.00",
                },
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        # Resolve system category map + add 1 user custom category & 1 categorization rule
        custom_cat = Category(
            user_id=user.id,
            name="Cloud & Workspace",
            category_type="expense",
            is_system=False,
            icon="☁️",
            color="#7de3d1",
        )
        db.add(custom_cat)
        db.commit()
        db.refresh(custom_cat)

        cats = {c.name.lower(): c for c in db.query(Category).all()}

        rule_coffee = CategorizationRule(
            user_id=user.id,
            pattern="THIRD WAVE COFFEE",
            category_id=cats["food"].id,
            category_name="Food",
            match_type="contains",
            priority=20,
            is_active=True,
        )
        db.add(rule_coffee)
        db.commit()

        # Create primary financial accounts
        hdfc_acc = FinancialAccount(
            user_id=user.id,
            name="HDFC Salary Savings",
            account_type="savings",
            currency="INR",
            opening_balance=Decimal("125000.00"),
            account_number_mask="XX4821",
            institution_name="HDFC Bank",
            is_reconciled=True,
            is_archived=False,
        )
        icici_acc = FinancialAccount(
            user_id=user.id,
            name="ICICI Secondary Savings",
            account_type="savings",
            currency="INR",
            opening_balance=Decimal("45000.00"),
            account_number_mask="XX9104",
            institution_name="ICICI Bank",
            is_reconciled=True,
            is_archived=False,
        )
        axis_cc = FinancialAccount(
            user_id=user.id,
            name="Axis Millennia Credit Card",
            account_type="credit_card",
            currency="INR",
            opening_balance=Decimal("0.00"),
            account_number_mask="XX7732",
            institution_name="Axis Bank",
            is_reconciled=True,
            is_archived=False,
        )
        zerodha_acc = FinancialAccount(
            user_id=user.id,
            name="Zerodha & Mutual Funds",
            account_type="investment",
            currency="INR",
            opening_balance=Decimal("180000.00"),
            account_number_mask="ZD1902",
            institution_name="Zerodha Coin",
            is_reconciled=True,
            is_archived=False,
        )
        db.add_all([hdfc_acc, icici_acc, axis_cc, zerodha_acc])
        db.commit()
        for a in (hdfc_acc, icici_acc, axis_cc, zerodha_acc):
            db.refresh(a)

        # Statement 1: Jan-Jun 2026 on HDFC Salary Savings
        h1_rows = _build_statement_rows([(2026, m) for m in range(1, 7)], start_balance=125000.00)
        last_bal = float(h1_rows[-1]["Closing Balance"])
        _ingest_csv_statement(
            db, user, "hdfc_salary_h1_2026.csv", _csv_bytes_from_rows(h1_rows), hdfc_acc,
            uploaded_at=dt.datetime(2026, 7, 2, 10, 0, tzinfo=dt.timezone.utc),
        )

        # Statement 2: Jul-Nov 2026 on HDFC Salary Savings
        q3q4_rows = _build_statement_rows([(2026, m) for m in range(7, 12)], start_balance=last_bal)
        _ingest_csv_statement(
            db, user, "hdfc_salary_jul_nov_2026.csv", _csv_bytes_from_rows(q3q4_rows), hdfc_acc,
            uploaded_at=dt.datetime(2026, 12, 1, 9, 30, tzinfo=dt.timezone.utc),
        )

        # Statement 3: Overlapping late-Nov upload WITHOUT account_id -> creates unreconciled
        # "Imported Statements" placeholder account AND exercises overlap detection!
        overlap_stmt_rows = [
            q3q4_rows[-3],  # exact duplicate HP Petrol Pump Nov 24
            q3q4_rows[-2],  # exact duplicate Amazon Nov 25
            {
                "Txn Date": "28/11/2026",
                "Value Date": "28/11/2026",
                "Description": "UPI/112801/ZEPTO/okicici/late night snacks",
                "Ref No./Cheque No.": "",
                "Withdrawal Amt.": "620.00",
                "Deposit Amt.": "",
                "Closing Balance": "301200.00",
            },
            {
                "Txn Date": "29/11/2026",
                "Value Date": "29/11/2026",
                "Description": "IMPS-4029182-ROHAN MEHTA SETTLEMENT",
                "Ref No./Cheque No.": "",
                "Withdrawal Amt.": "1800.00",
                "Deposit Amt.": "",
                "Closing Balance": "299400.00",
            },
        ]
        _ingest_csv_statement(
            db, user, "hdfc_nov_partial_reupload.csv", _csv_bytes_from_rows(overlap_stmt_rows), None,
            uploaded_at=dt.datetime(2026, 12, 2, 11, 15, tzinfo=dt.timezone.utc),
        )

        # Helper to add normalized manual transactions & internal transfers
        today = dt.date.today()
        cur_yr, cur_mo = today.year, today.month

        def add_tx(acc: FinancialAccount, d: dt.date, desc: str, merchant: str, amt: str, tx_type: str, cls: str, cat_name: str):
            cat_obj = cats.get(cat_name.lower())
            amt_dec = Decimal(amt)
            tk = transaction_key(d, desc, amt_dec)
            db.add(Transaction(
                user_id=user.id,
                account_id=acc.id,
                date=d,
                value_date=d,
                description=desc,
                merchant=merchant,
                amount=amt_dec,
                type=tx_type,
                classification=cls,
                category_id=cat_obj.id if cat_obj else None,
                category=cat_name,
                transaction_key=f"{tk[0]}_{tk[1]}_{tk[2]}",
                import_metadata={"source": "manual_demo_seed"},
            ))

        def add_transfer(from_acc: FinancialAccount, to_acc: FinancialAccount, d: dt.date, amt: str, desc: str):
            gid = str(uuid.uuid4())
            amt_dec = Decimal(amt)
            tk_out = transaction_key(d, f"Transfer to {to_acc.name}: {desc}", amt_dec)
            tk_in = transaction_key(d, f"Transfer from {from_acc.name}: {desc}", amt_dec)
            t_cat = cats["transfers"]
            db.add(Transaction(
                user_id=user.id, account_id=from_acc.id, date=d, value_date=d,
                description=f"Transfer to {to_acc.name}: {desc}", merchant="Self Transfer",
                amount=amt_dec, type="debit", classification="transfer",
                category_id=t_cat.id, category="Transfers",
                transaction_key=f"{tk_out[0]}_{tk_out[1]}_{tk_out[2]}",
                transfer_group_id=gid, import_metadata={"source": "manual_demo_seed"},
            ))
            db.add(Transaction(
                user_id=user.id, account_id=to_acc.id, date=d, value_date=d,
                description=f"Transfer from {from_acc.name}: {desc}", merchant="Self Transfer",
                amount=amt_dec, type="credit", classification="transfer",
                category_id=t_cat.id, category="Transfers",
                transaction_key=f"{tk_in[0]}_{tk_in[1]}_{tk_in[2]}",
                transfer_group_id=gid, import_metadata={"source": "manual_demo_seed"},
            ))

        # Internal transfers (monthly HDFC -> ICICI savings sweep + realistic CC repayments leaving liability owed)
        for m in (3, 5, 7, 9, 11):
            add_transfer(hdfc_acc, icici_acc, dt.date(2026, m, 8), "15000.00", "Monthly Emergency Sweep")
            if m in (9, 11):
                add_transfer(hdfc_acc, axis_cc, dt.date(2026, m, 14), "6000.00", "Credit Card Bill Settlement")

        # Credit card & secondary savings expenses across recent months
        add_tx(axis_cc, dt.date(2026, 11, 10), "POS 5544XXXXXX7732 MYNTRA STUDIO", "MYNTRA", "3450.00", "debit", "expense", "Shopping")
        add_tx(axis_cc, dt.date(2026, 11, 17), "UPI/AXISCC/ZOMATO PRO/dinner", "ZOMATO", "1240.00", "debit", "expense", "Food")
        add_tx(icici_acc, dt.date(2026, 11, 20), "IMPS-ICICI-SAVINGS-INTEREST", "INTEREST CREDIT", "1120.00", "credit", "income", "Income")

        # Current month (Dec 2026 up to today) active transactions so MTD budgets, forecast, and alerts come alive!
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 1), "NEFT-HDFCN202612-ACME INDIA TECH-SALARY", "SALARY", "95000.00", "credit", "income", "Income")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 1), "NEFT-HSR-LAYOUT-LANDLORD-RENT-202612", "RENT", "22000.00", "debit", "expense", "Rent")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 2), "UPI/6120201/BIGBASKET/okicici/monthly staples", "BIGBASKET", "3850.00", "debit", "expense", "Groceries")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 2), "UPI/6120202/BLINKIT/okicici/dairy", "BLINKIT", "1680.00", "debit", "expense", "Groceries")
        add_tx(axis_cc, dt.date(cur_yr, cur_mo, 2), "POS CROMA BENGALURU SMARTWATCH", "CROMA", "9850.00", "debit", "expense", "Shopping")
        add_tx(axis_cc, dt.date(cur_yr, cur_mo, 3), "UPI/6120301/SWIGGY/okaxis/team dinner", "SWIGGY", "3420.00", "debit", "expense", "Food")
        add_tx(axis_cc, dt.date(cur_yr, cur_mo, 3), "UPI/6120302/ZOMATO/paytm/dinner", "ZOMATO", "1980.00", "debit", "expense", "Food")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 3), "BBPS-BESCOM ELECTRICITY BILL 202612", "ELECTRICITY", "2180.00", "debit", "expense", "Bills")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 3), "UPI/6120303/UBER INDIA/okaxis/airport", "UBER", "1120.00", "debit", "expense", "Transport")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, 3), "UPI/6120304/APOLLO PHARMACY/okhdfcbank/rx", "APOLLO", "1450.00", "debit", "expense", "Health")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, min(4, today.day)), "UPI/6120401/THIRD WAVE COFFEE/okaxis/coffee", "THIRD WAVE COFFEE", "390.00", "debit", "expense", "Food")
        add_tx(hdfc_acc, dt.date(cur_yr, cur_mo, min(4, today.day)), "UPI/6120402/KIRAN PATEL/okicici/misc split", "KIRAN PATEL", "1450.00", "debit", "expense", "Other")
        add_tx(axis_cc, dt.date(cur_yr, cur_mo, min(4, today.day)), "POS INDIGO AIRLINES FLIGHT BOOKING", "INDIGO", "12800.00", "debit", "expense", "Travel")
        add_transfer(hdfc_acc, icici_acc, dt.date(cur_yr, cur_mo, min(4, today.day)), "15000.00", "December Savings Sweep")
        db.commit()

        # Monthly Budgets (Oct, Nov, Dec 2026) -> current month intentionally has Exceeded + Warning + Healthy categories!
        budget_configs = [
            (2026, 10, Decimal("62000.00")),
            (2026, 11, Decimal("56000.00")),
            (cur_yr, cur_mo, Decimal("54000.00")),
        ]
        for b_yr, b_mo, b_limit in budget_configs:
            budget = Budget(
                user_id=user.id, month=b_mo, year=b_yr,
                total_budget_limit=b_limit, warning_threshold=Decimal("80.00"), is_archived=False,
            )
            db.add(budget)
            db.flush()
            allocs = [
                ("Rent", "22000.00", "Fixed apartment rent"),
                ("Groceries", "6200.00", "Weekly staples & produce"),
                ("Food", "4500.00", "Dining & food delivery"),
                ("Shopping", "6000.00", "Electronics & apparel"),
                ("Bills", "3800.00", "Power, fiber, mobile"),
                ("Transport", "3500.00", "Cabs, metro, fuel"),
                ("Health", "2500.00", "Pharmacy & diagnostics"),
                ("Entertainment", "1500.00", "OTT & cinema"),
            ]
            for c_name, c_amt, c_note in allocs:
                db.add(BudgetAllocation(
                    budget_id=budget.id,
                    category_id=cats[c_name.lower()].id,
                    category_name=c_name,
                    allocated_amount=Decimal(c_amt),
                    notes=c_note,
                ))
        db.commit()

        # Savings Goals at varied completion percentages (+ 1 archived goal)
        goals_spec = [
            {
                "name": "Emergency Reserve Fund",
                "target": Decimal("300000.00"),
                "target_date": dt.date(2027, 6, 30),
                "category": "Emergency",
                "notes": "6 months core living buffer in liquid savings",
                "archived": False,
                "entries": [
                    (dt.date(2026, 4, 10), Decimal("90000.00"), "deposit", "Initial transfer"),
                    (dt.date(2026, 7, 10), Decimal("75000.00"), "deposit", "Q2 bonus allocation"),
                    (dt.date(2026, 10, 12), Decimal("75000.00"), "deposit", "Monthly sweeps combined"),
                ],  # 240k / 300k = 80%
            },
            {
                "name": "Japan Autumn Trip 2027",
                "target": Decimal("180000.00"),
                "target_date": dt.date(2027, 10, 1),
                "category": "Travel",
                "notes": "Flights, JR Pass, Kyoto & Tokyo stay",
                "archived": False,
                "entries": [
                    (dt.date(2026, 8, 5), Decimal("40000.00"), "deposit", "Travel kick-off"),
                    (dt.date(2026, 11, 5), Decimal("32000.00"), "deposit", "Freelance invoice share"),
                ],  # 72k / 180k = 40%
            },
            {
                "name": "MacBook Pro Workstation",
                "target": Decimal("160000.00"),
                "target_date": dt.date(2027, 3, 15),
                "category": "Gadget",
                "notes": "Upgrade dev workstation",
                "archived": False,
                "entries": [
                    (dt.date(2026, 5, 1), Decimal("100000.00"), "deposit", "Core tech fund"),
                    (dt.date(2026, 9, 15), Decimal("52000.00"), "deposit", "Freelance payout"),
                    (dt.date(2026, 10, 22), Decimal("12000.00"), "withdrawal", "Temporary emergency dip"),
                ],  # 140k / 160k = 87.5%
            },
            {
                "name": "Parents Medical Buffer",
                "target": Decimal("250000.00"),
                "target_date": today + dt.timedelta(days=45),  # Tight deadline -> triggers goal-behind alert!
                "category": "Healthcare",
                "notes": "Dedicated family health deductible reserve",
                "archived": False,
                "entries": [
                    (dt.date(2026, 9, 1), Decimal("37500.00"), "deposit", "Initial seed"),
                ],  # 37.5k / 250k = 15%
            },
            {
                "name": "Goa Monsoon Break",
                "target": Decimal("25000.00"),
                "target_date": dt.date(2026, 8, 15),
                "category": "Travel",
                "notes": "Completed short break goal",
                "archived": True,
                "entries": [
                    (dt.date(2026, 6, 1), Decimal("25000.00"), "deposit", "Goal funded in full"),
                ],
            },
        ]
        for g_spec in goals_spec:
            g = SavingsGoal(
                user_id=user.id, name=g_spec["name"], target_amount=g_spec["target"],
                target_date=g_spec["target_date"], category=g_spec["category"],
                notes=g_spec["notes"], is_archived=g_spec["archived"],
            )
            db.add(g)
            db.flush()
            for c_date, c_amt, c_type, c_notes in g_spec["entries"]:
                db.add(SavingsContribution(
                    goal_id=g.id, user_id=user.id, amount=c_amt,
                    contribution_date=c_date, contribution_type=c_type, notes=c_notes,
                ))
        db.commit()

        # Recurring Payments (confirmed, detected candidates, paused)
        recurring_items = [
            RecurringPayment(
                user_id=user.id, account_id=hdfc_acc.id, name="HSR Layout Apartment Rent",
                category="Rent", average_amount=Decimal("22000.00"), frequency="monthly",
                status="confirmed", next_expected_date=dt.date(2027, 1, 3),
                last_payment_date=dt.date(cur_yr, cur_mo, 1), first_seen_date=dt.date(2026, 1, 3),
                occurrence_count=12, is_auto_detected=True, notes="Monthly landlord NEFT",
            ),
            RecurringPayment(
                user_id=user.id, account_id=hdfc_acc.id, name="Netflix Premium India",
                category="Entertainment", average_amount=Decimal("649.00"), frequency="monthly",
                status="confirmed", next_expected_date=today + dt.timedelta(days=2),
                last_payment_date=dt.date(2026, 11, 6), first_seen_date=dt.date(2026, 1, 6),
                occurrence_count=11, is_auto_detected=True, notes="Auto-debit OTT plan",
            ),
            RecurringPayment(
                user_id=user.id, account_id=hdfc_acc.id, name="Airtel Xstream Fiber",
                category="Bills", average_amount=Decimal("1179.00"), frequency="monthly",
                status="confirmed", next_expected_date=today + dt.timedelta(days=1),
                last_payment_date=dt.date(2026, 11, 12), first_seen_date=dt.date(2026, 1, 12),
                occurrence_count=11, is_auto_detected=True, notes="200 Mbps broadband plan",
            ),
            RecurringPayment(
                user_id=user.id, account_id=hdfc_acc.id, name="Spotify Duo India",
                category="Entertainment", average_amount=Decimal("119.00"), frequency="monthly",
                status="detected", next_expected_date=today + dt.timedelta(days=9),
                last_payment_date=dt.date(2026, 11, 13), first_seen_date=dt.date(2026, 1, 13),
                occurrence_count=11, is_auto_detected=True, notes="Auto-detected from UPI/ACH",
            ),
            RecurringPayment(
                user_id=user.id, account_id=hdfc_acc.id, name="Zerodha Nifty 50 Monthly SIP",
                category="Investments", average_amount=Decimal("10000.00"), frequency="monthly",
                status="detected", next_expected_date=today + dt.timedelta(days=1),
                last_payment_date=dt.date(2026, 11, 5), first_seen_date=dt.date(2026, 1, 5),
                occurrence_count=11, is_auto_detected=True, notes="Auto-detected SIP mandate",
            ),
            RecurringPayment(
                user_id=user.id, account_id=axis_cc.id, name="Cult.fit Elite Membership",
                category="Health", average_amount=Decimal("1750.00"), frequency="monthly",
                status="inactive", next_expected_date=None,
                last_payment_date=dt.date(2026, 8, 1), first_seen_date=dt.date(2026, 2, 1),
                occurrence_count=7, is_auto_detected=False, notes="Paused during travel",
            ),
        ]
        db.add_all(recurring_items)
        db.commit()

        # Investments (Market Mutual Funds + Stocks + Policy for XIRR Reality Check)
        investments = [
            Investment(
                user_id=user.id, name="UTI Nifty 50 Index Fund Direct",
                category="market", investment_type="mutual_fund",
                scheme_code="120716", units=Decimal("1150.25"),
                purchase_date=dt.date(2025, 6, 10), invested_amount=Decimal("185000.00"),
            ),
            Investment(
                user_id=user.id, name="Parag Parikh Flexi Cap Direct",
                category="market", investment_type="mutual_fund",
                scheme_code="122639", units=Decimal("1420.00"),
                purchase_date=dt.date(2025, 9, 15), invested_amount=Decimal("112000.00"),
            ),
            Investment(
                user_id=user.id, name="TCS Equity Holding",
                category="market", investment_type="stock",
                scheme_code="TCS.NS", units=Decimal("25"),
                purchase_date=dt.date(2026, 2, 12), invested_amount=Decimal("97500.00"),
            ),
            Investment(
                user_id=user.id, name="LIC Jeevan Anand Endowment Plan",
                category="policy", start_date=dt.date(2022, 4, 1),
                premium_amount=Decimal("4500.00"), premium_frequency="monthly",
                next_due_date=today + dt.timedelta(days=11),
                maturity_date=dt.date(2037, 4, 1), maturity_value=Decimal("1120000.00"),
                invested_amount=Decimal("252000.00"),
            ),
        ]
        db.add_all(investments)
        db.commit()

        # Evaluate financial alerts cleanly via real alert rules
        new_alerts = evaluate_financial_alerts(db, user)

        # Seed 2 AI Copilot conversation threads so Conversation History renders immediately
        conv1 = AIConversation(
            user_id=user.id,
            title="How much did I spend and earn recently?",
            is_archived=False,
        )
        db.add(conv1)
        db.flush()
        db.add_all([
            AIMessage(
                conversation_id=conv1.id, user_id=user.id, role="user",
                content="How much did I spend and earn recently? What is my savings rate?",
            ),
            AIMessage(
                conversation_id=conv1.id, user_id=user.id, role="assistant",
                content=(
                    "[Mock AI Mode] Based on your synthetic transaction ledger across Jan–Dec 2026, "
                    "you recorded consistent ₹95,000/month salary credits plus freelance consulting inflows, "
                    "maintaining a positive net cash flow and healthy monthly surplus.\n\n"
                    "---\n*Disclaimer: PaisaClarity Copilot provides informational insights based on your "
                    "recorded transactions and accounts. It does not provide certified financial advice, "
                    "investment recommendations, or legal tax counsel.*"
                ),
                tool_calls=[{"tool_name": "get_spending_summary", "arguments": {}, "result": {"status": "seeded_demo"}}],
            ),
        ])

        conv2 = AIConversation(
            user_id=user.id,
            title="Am I on track with my monthly budget?",
            is_archived=False,
        )
        db.add(conv2)
        db.flush()
        db.add_all([
            AIMessage(
                conversation_id=conv2.id, user_id=user.id, role="user",
                content="Am I on track with my monthly budget limit?",
            ),
            AIMessage(
                conversation_id=conv2.id, user_id=user.id, role="assistant",
                content=(
                    "[Mock AI Mode] For December 2026, Food and Shopping have exceeded their monthly category allocations, "
                    "while Rent, Bills, Transport, and Health remain on track. Consider reviewing Food & Shopping discretionary spend.\n\n"
                    "---\n*Disclaimer: PaisaClarity Copilot provides informational insights based on your "
                    "recorded transactions and accounts. It does not provide certified financial advice, "
                    "investment recommendations, or legal tax counsel.*"
                ),
                tool_calls=[{"tool_name": "get_budget_status", "arguments": {}, "result": {"status": "seeded_demo"}}],
            ),
        ])
        db.commit()

        files = _generate_demo_upload_files()

        tx_total = db.query(Transaction).filter(Transaction.user_id == user.id).count()
        stmt_total = db.query(Statement).filter(Statement.user_id == user.id).count()
        acct_total = db.query(FinancialAccount).filter(FinancialAccount.user_id == user.id).count()
        alert_total = db.query(FinancialAlert).filter(FinancialAlert.user_id == user.id).count()

        print(f"[DEMO] Seeded user: {DEMO_EMAIL} (password: {DEMO_PASSWORD})")
        print(
            f"[DEMO] Summary -> Accounts: {acct_total}, Statements: {stmt_total}, "
            f"Transactions: {tx_total}, Alerts: {alert_total} ({new_alerts} new), "
            f"Demo upload files generated: {len(files)}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed isolated local PaisaClarity demo database.")
    parser.add_argument("--reset", action="store_true", help="Purge and recreate demo user records.")
    args = parser.parse_args()
    seed_demo_data(reset=args.reset)

