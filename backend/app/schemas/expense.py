
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, ConfigDict


PaymentStatus = Literal["paid", "pending", "overdue"]


class ExpenseCreate(BaseModel):
    vendor: str = Field(min_length=2, max_length=200)
    category: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    expense_date: date
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    payment_status: PaymentStatus = "paid"


class ExpenseUpdate(BaseModel):
    vendor: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=1000)
    expense_date: date | None = None
    amount: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2
    )
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    payment_status: PaymentStatus | None = None


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    vendor: str
    category: str
    description: str | None
    expense_date: date
    amount: Decimal
    currency: str
    payment_status: str
    created_at: datetime
