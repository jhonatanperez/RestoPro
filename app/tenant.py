from contextvars import ContextVar
from typing import Optional

tenant_context: ContextVar[Optional[int]] = ContextVar("tenant_id", default=None)


def set_tenant(tenant_id: int) -> None:
    tenant_context.set(tenant_id)


def get_tenant() -> Optional[int]:
    return tenant_context.get()
