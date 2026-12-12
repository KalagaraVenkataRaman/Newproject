from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core.config import get_settings


def client_ip(request: Request) -> str:
    """Rate-limit key. Behind Vercel/Render every request arrives from the proxy,
    so without this all farmers would share one limit bucket."""
    if get_settings().trust_proxy_headers:
        real = request.headers.get("x-real-ip")
        if real:
            return real.strip()
        fwd = request.headers.get("x-forwarded-for")
        if fwd:
            return fwd.split(",")[0].strip()
    return get_remote_address(request)


# In-memory store: per instance. Use a Redis storage_uri if strict global limits are needed.
limiter = Limiter(key_func=client_ip, default_limits=[get_settings().rate_limit_default])
