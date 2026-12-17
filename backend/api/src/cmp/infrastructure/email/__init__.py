"""Email delivery.

`transport.py` is the seam a deployment replaces. The words live in
`cmp.core.messages`, and the only caller is `cmp.infrastructure.messaging`.
"""

from cmp.infrastructure.email.layout import quoted
from cmp.infrastructure.email.transport import (
    Attachment,
    ConsoleEmailTransport,
    EmailDeferred,
    EmailRejected,
    EmailTransport,
    NullEmailTransport,
    SmtpEmailTransport,
    build_email_transport,
)

__all__ = [
    "Attachment",
    "ConsoleEmailTransport",
    "EmailDeferred",
    "EmailRejected",
    "EmailTransport",
    "NullEmailTransport",
    "SmtpEmailTransport",
    "build_email_transport",
    "quoted",
]
