from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings

# In-memory store is fine for a single Render instance; switch storage_uri to
# Redis when running more than one instance.
limiter = Limiter(key_func=get_remote_address, default_limits=[get_settings().rate_limit_default])
