"""
Cross-statement transaction access (multi-statement support).

Historically the app analyzed one uploaded file at a time; Statement.result
stored only the derived aggregates. To make combined analytics possible
without a new Transaction table, uploads now ALSO store their canonical
transactions inside Statement.result["transactions"], and this module
merges + de-duplicates them across all of a user's statements.

Privacy note: the stored transactions are the owner's own data, in their
own row, readable only through ownership-checked endpoints. They are
never logged, never shared across users, and PDF passwords are never
stored anywhere.
"""

from decimal import Decimal, ROUND_HALF_UP
import pandas as pd
from sqlalchemy.orm import Session

from categorizer import normalize_description
from models import FinancialAccount, Statement, Transaction

# The canonical transaction contract shared with ingest/normalizer.py.
CANONICAL_COLUMNS = ["date", "value_date", "description", "ref_no", "amount", "type", "balance", "category"]

VALID_SCOPES = ("all", "latest")


def is_overlap_metadata(import_metadata) -> bool:
    """Return True only when import_metadata explicitly flags a row as an overlapping duplicate."""
    return isinstance(import_metadata, dict) and import_metadata.get("is_overlap") is True


def is_overlap_transaction(tx: Transaction) -> bool:
    """Return True if a Transaction ORM row is flagged as an overlapping duplicate."""
    return is_overlap_metadata(tx.import_metadata)


def should_contribute_to_balance(tx: Transaction) -> bool:
    """Return True if a Transaction row should contribute to calculated account balances.

    Excludes confirmed overlapping duplicate records while preserving legitimate
    identical transactions, internal transfers, and rows with missing/null metadata.
    """
    return not is_overlap_transaction(tx)


def calculate_account_balance_totals(
    db: Session, account: FinancialAccount
) -> tuple[Decimal | None, Decimal, Decimal]:
    """Compute (calculated_balance, total_credits, total_debits) for an account.

    - Enforces account + owner scoping (account_id and user_id).
    - Excludes overlapping duplicate transactions (import_metadata['is_overlap'] is True)
      while keeping original audit rows in the database.
    - Preserves transfers and legitimate transactions with identical amounts.
    - Returns calculated_balance=None for unreconciled/imported placeholder accounts.
    - Uses exact Decimal arithmetic compatible with both SQLite and PostgreSQL.
    """
    rows = (
        db.query(Transaction.type, Transaction.amount, Transaction.import_metadata)
        .filter(
            Transaction.account_id == account.id,
            Transaction.user_id == account.user_id,
        )
        .all()
    )

    tot_credits = Decimal("0.00")
    tot_debits = Decimal("0.00")

    for tx_type, amount, import_metadata in rows:
        if is_overlap_metadata(import_metadata):
            continue
        amt = Decimal(str(amount or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if tx_type == "credit":
            tot_credits += amt
        elif tx_type == "debit":
            tot_debits += amt

    tot_credits = tot_credits.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    tot_debits = tot_debits.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    if not account.is_reconciled or account.account_type == "imported":
        return None, tot_credits, tot_debits

    opening = (
        Decimal(str(account.opening_balance)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if account.opening_balance is not None
        else Decimal("0.00")
    )
    bal = (opening + tot_credits - tot_debits).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return bal, tot_credits, tot_debits


def transaction_key(date_value, description, amount):
    """
    Cross-statement duplicate identity: (date, normalized description, amount).

    The description is normalized with the categorizer's normalizer, so
    'UPI-SWIGGY-910620' and 'UPI-SWIGGY-575435' both become 'SWIGGY'.
    Combined with the same date and amount, that identifies the same
    real-world transaction seen in two overlapping files.

    Balance is deliberately NOT part of the cross-file key: overlapping
    statements exported from different windows carry different RUNNING
    balances (their opening balances differ), so requiring balance equality
    would fail to dedupe exactly the rows we must not double-count
    (e.g. the same month of rent appearing in two files). Within a single
    file duplicates don't exist by construction, so balance isn't needed
    as a discriminator either.
    """
    return (
        pd.Timestamp(date_value).date(),
        normalize_description(description),
        round(float(amount), 2),
    )


def transactions_to_rows(df):
    """Serialize the canonical transactions DataFrame into JSON-safe dicts."""
    rows = []
    for r in df.itertuples(index=False):
        value_date = getattr(r, "value_date", None)
        ref_no = getattr(r, "ref_no", None)
        rows.append({
            "date": pd.Timestamp(r.date).date().isoformat(),
            "value_date": (
                pd.Timestamp(value_date).date().isoformat()
                if value_date is not None and pd.notna(value_date) else None
            ),
            "description": str(r.description),
            "ref_no": None if ref_no is None or pd.isna(ref_no) else str(ref_no),
            "amount": round(float(r.amount), 2),
            "type": str(r.type),
            "balance": (
                round(float(r.balance), 2)
                if r.balance is not None and pd.notna(r.balance) else None
            ),
        })
    return rows


def dataframe_from_rows(rows):
    """Rebuild the canonical transactions DataFrame from stored dicts."""
    df = pd.DataFrame(rows if rows else [])
    for col in CANONICAL_COLUMNS:
        if col not in df.columns:
            df[col] = None
    df = df[CANONICAL_COLUMNS].copy()
    df["date"] = pd.to_datetime(df["date"])
    df["value_date"] = pd.to_datetime(df["value_date"], errors="coerce")
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")
    df["balance"] = pd.to_numeric(df["balance"], errors="coerce")
    df["type"] = df["type"].astype(str)
    df["description"] = df["description"].astype(str)
    return df.sort_values("date", kind="stable").reset_index(drop=True)


def _merge_statement_rows(statements):
    """
    Merge transactions across statements oldest-first, dropping rows whose
    (date, normalized description, amount) was already seen in an EARLIER
    statement. Repeats WITHIN one file are kept (two same-price coffees on
    the same day are real), but a file repeats a transaction that an earlier
    file already contributed, it is dropped as the overlap duplicate.
    Returns (merged_rows, duplicates_dropped).
    """
    seen = set()
    merged = []
    duplicates = 0
    for statement in statements:
        rows = (statement.result or {}).get("transactions") or []
        local = set()
        for r in rows:
            try:
                key = transaction_key(r.get("date"), r.get("description"), r.get("amount"))
            except (TypeError, ValueError):
                # Malformed stored row - keep it rather than silently losing data.
                merged.append(r)
                continue
            if key in local:
                # Repeat inside the same file: a real, separate transaction.
                merged.append(r)
                continue
            local.add(key)
            if key in seen:
                duplicates += 1  # same transaction already contributed by an earlier file
                continue
            seen.add(key)
            merged.append(r)
    return merged, duplicates


def get_user_transactions(db: Session, user_id: int, scope: str = "all", statement_id=None):
    """
    Transactions for one user, sourced from the normalized Transaction table when
    available, or safely falling back to Statement.result JSON blobs for legacy records.

    scope="all":    every active transaction for the user, excluding cross-file
                    overlapping duplicates. Manual transactions are included.
    scope="latest": only the newest statement's transactions.

    statement_id:   restrict to one specific statement (ownership-checked;
                    raises LookupError when missing or not owned).

    Raises ValueError for an unknown scope and LookupError for a missing /
    foreign statement. Returns the canonical DataFrame.
    """
    if scope not in VALID_SCOPES:
        raise ValueError(f"scope must be one of {VALID_SCOPES}")

    if statement_id is not None:
        statement = (
            db.query(Statement)
            .filter(Statement.id == statement_id, Statement.user_id == user_id)
            .first()
        )
        if statement is None:
            raise LookupError("Statement not found")

        txs = (
            db.query(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.statement_id == statement_id)
            .order_by(Transaction.date.asc(), Transaction.id.asc())
            .all()
        )
        if txs:
            rows = [
                {
                    "date": tx.date.isoformat(),
                    "value_date": tx.value_date.isoformat() if tx.value_date else None,
                    "description": tx.description,
                    "ref_no": tx.ref_no,
                    "amount": float(tx.amount),
                    "type": tx.type,
                    "balance": float(tx.balance) if tx.balance is not None else None,
                    "category": tx.category,
                }
                for tx in txs
            ]
            return dataframe_from_rows(rows)

        rows = (statement.result or {}).get("transactions") or []
        return dataframe_from_rows(rows)

    if scope == "latest":
        statement = (
            db.query(Statement)
            .filter(Statement.user_id == user_id)
            .order_by(Statement.uploaded_at.desc())
            .first()
        )
        if not statement:
            return dataframe_from_rows([])

        txs = (
            db.query(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.statement_id == statement.id)
            .order_by(Transaction.date.asc(), Transaction.id.asc())
            .all()
        )
        if txs:
            rows = [
                {
                    "date": tx.date.isoformat(),
                    "value_date": tx.value_date.isoformat() if tx.value_date else None,
                    "description": tx.description,
                    "ref_no": tx.ref_no,
                    "amount": float(tx.amount),
                    "type": tx.type,
                    "balance": float(tx.balance) if tx.balance is not None else None,
                    "category": tx.category,
                }
                for tx in txs
            ]
            return dataframe_from_rows(rows)

        rows = (statement.result or {}).get("transactions") or []
        return dataframe_from_rows(rows)

    # scope == "all"
    tx_count = db.query(Transaction.id).filter(Transaction.user_id == user_id).count()
    if tx_count > 0:
        txs = (
            db.query(Transaction)
            .filter(Transaction.user_id == user_id)
            .order_by(Transaction.date.asc(), Transaction.id.asc())
            .all()
        )
        rows = []
        for tx in txs:
            if is_overlap_transaction(tx):
                continue
            rows.append({
                "date": tx.date.isoformat(),
                "value_date": tx.value_date.isoformat() if tx.value_date else None,
                "description": tx.description,
                "ref_no": tx.ref_no,
                "amount": float(tx.amount),
                "type": tx.type,
                "balance": float(tx.balance) if tx.balance is not None else None,
                "category": tx.category,
            })
        return dataframe_from_rows(rows)

    # Fallback to Statement.result JSON blobs for legacy records
    statements = (
        db.query(Statement)
        .filter(Statement.user_id == user_id)
        .order_by(Statement.uploaded_at.asc())
        .all()
    )
    merged, _duplicates = _merge_statement_rows(statements)
    return dataframe_from_rows(merged)
