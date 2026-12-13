
from typing import Literal

from pydantic import BaseModel


class InvoiceStatusUpdate(BaseModel):
    status: Literal[
        "draft",
        "sent",
        "paid",
        "overdue",
        "cancelled"
    ]
