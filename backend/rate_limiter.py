"""Rate limiting module for PaisaClarity authentication and AI endpoints.

Uses SlowAPI (in-memory storage by default) to protect sensitive endpoints
(/auth/login, /auth/signup, /ai/chat) against brute-force attacks and abuse.

Security design:
1. Fail-closed proxy-header trust:
   - Forwarding headers are IGNORED by default (even when RENDER=true).
   - Headers are inspected ONLY when BOTH TRUST_PROXY_HEADERS=true AND a valid
     non-empty TRUSTED_PROXY_IPS allowlist (comma-separated IPs/CIDRs) are configured.
   - An empty, whitespace-only, or invalid TRUSTED_PROXY_IPS allowlist fails closed.
   - The direct TCP peer (request.client.host) MUST match a network in
     TRUSTED_PROXY_IPS; otherwise all forwarding headers are ignored so direct
     clients cannot spoof them.
2. Verified edge headers vs. X-Forwarded-For:
   - PROXY_HEADER_ORDER defaults to empty (""). Edge headers like CF-Connecting-IP
     and True-Client-IP are NOT trusted unless explicitly listed in PROXY_HEADER_ORDER
     after verifying that upstream infrastructure strips client-supplied copies.
   - X-Forwarded-For is parsed from the right using TRUSTED_PROXY_HOPS (default 1),
     never from the leftmost entry, and all extracted values are validated as IPs.
3. Single-worker deployment default:
   - SlowAPI's default storage is process-local memory. Production deployments must
     run 1 worker (WEB_CONCURRENCY=1) unless configured with a shared backend
     such as Redis.
"""

import ipaddress
import os
from fastapi import Request
from starlette.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded


def should_trust_proxy_headers() -> bool:
    """Trust reverse-proxy forwarding headers ONLY when explicitly enabled.

    Does NOT automatically enable trust based on RENDER=true.
    """
    return os.getenv("TRUST_PROXY_HEADERS", "").strip().lower() in ("true", "1", "yes")


def get_proxy_header_order() -> list[str]:
    """Comma-separated list of edge headers to inspect in priority order.

    Defaults to empty ('') so headers like CF-Connecting-IP or True-Client-IP
    are not trusted unless explicitly opted in for verified proxy infrastructure.
    """
    raw = os.getenv("PROXY_HEADER_ORDER", "")
    return [h.strip().lower() for h in raw.split(",") if h.strip()]


def get_trusted_proxy_hops() -> int:
    """Number of trusted reverse-proxy hops appending to X-Forwarded-For (default 1)."""
    raw = os.getenv("TRUSTED_PROXY_HOPS", "1").strip()
    try:
        hops = int(raw)
        return hops if hops >= 1 else 1
    except ValueError:
        return 1


def get_trusted_proxy_networks() -> list[ipaddress._BaseNetwork]:
    """Comma-separated allowlist of trusted proxy IPs or CIDRs (empty fails closed)."""
    raw = os.getenv("TRUSTED_PROXY_IPS", "")
    networks = []
    for entry in raw.split(","):
        cleaned = entry.strip()
        if not cleaned:
            continue
        try:
            networks.append(ipaddress.ip_network(cleaned, strict=False))
        except ValueError:
            continue
    return networks


def _is_valid_ip(value: str) -> str | None:
    """Return normalized IP string if valid IPv4/IPv6 address, else None."""
    try:
        return str(ipaddress.ip_address(value.strip()))
    except ValueError:
        return None


def _is_trusted_proxy_peer(client_host: str | None) -> bool:
    """Verify request.client.host belongs to the configured TRUSTED_PROXY_IPS allowlist."""
    networks = get_trusted_proxy_networks()
    if not networks:
        return False
    if not client_host:
        return False
    try:
        peer_ip = ipaddress.ip_address(client_host.strip())
    except ValueError:
        return False
    return any(peer_ip in net for net in networks)


def get_client_ip(request: Request) -> str:
    """Extract client IP safely for rate limiting without allowing header spoofing."""
    socket_ip = request.client.host if (request.client and request.client.host) else "127.0.0.1"

    if not should_trust_proxy_headers():
        return socket_ip

    if not _is_trusted_proxy_peer(socket_ip):
        return socket_ip

    # 1. Inspect explicitly opted-in edge headers (empty by default)
    for header in get_proxy_header_order():
        val = request.headers.get(header)
        if val and val.strip():
            candidate = _is_valid_ip(val.split(",")[0].strip())
            if candidate:
                return candidate

    # 2. Inspect X-Forwarded-For from the right according to TRUSTED_PROXY_HOPS
    xff = request.headers.get("x-forwarded-for")
    if xff and xff.strip():
        raw_hops = [ip.strip() for ip in xff.split(",") if ip.strip()]
        trusted_hops = get_trusted_proxy_hops()
        if len(raw_hops) >= trusted_hops:
            candidate = _is_valid_ip(raw_hops[-trusted_hops])
            if candidate:
                return candidate

    return socket_ip


def get_login_rate_limit() -> str:
    """Read login rate limit dynamically from environment or default to 10/minute."""
    return os.getenv("RATE_LIMIT_LOGIN", "10/minute").strip()


def get_signup_rate_limit() -> str:
    """Read signup rate limit dynamically from environment or default to 5/minute."""
    return os.getenv("RATE_LIMIT_SIGNUP", "5/minute").strip()


def is_rate_limit_enabled() -> bool:
    """Check if rate limiting is enabled via RATE_LIMIT_ENABLED env var."""
    val = os.getenv("RATE_LIMIT_ENABLED")
    if val is not None:
        return val.strip().lower() in ("true", "1", "yes")
    return True


class DynamicLimiter(Limiter):
    """SlowAPI Limiter subclass that dynamically checks RATE_LIMIT_ENABLED."""

    def __init__(self, *args, **kwargs):
        self._enabled = True
        super().__init__(*args, **kwargs)

    @property
    def enabled(self) -> bool:
        val = os.getenv("RATE_LIMIT_ENABLED")
        if val is not None:
            return val.strip().lower() in ("true", "1", "yes")
        return self._enabled

    @enabled.setter
    def enabled(self, value: bool) -> None:
        self._enabled = bool(value)


limiter = DynamicLimiter(key_func=get_client_ip)


def custom_rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Custom 429 handler returning standard FastAPI detail format."""
    return JSONResponse(
        status_code=429,
        content={"detail": f"Rate limit exceeded: {exc.detail}. Please try again later."},
    )
