
from datetime import datetime
from decimal import Decimal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    HttpUrl,
)


class SettingsUpdate(BaseModel):
    # Company Profile
    company_name: str | None = Field(default=None, max_length=200)
    business_email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=30)
    website: HttpUrl | None = None
    billing_address: str | None = Field(default=None, max_length=1000)
    tax_id: str | None = Field(default=None, max_length=100)
    logo_path: str | None = Field(default=None, max_length=500)

    # Preferences
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    date_format: str = Field(default="DD/MM/YYYY", max_length=30)
    timezone: str = Field(default="Asia/Kolkata", max_length=100)

    # Invoice Settings
    invoice_prefix: str = Field(default="INV", min_length=1, max_length=20)
    default_vat_rate: Decimal = Field(default=Decimal("19.00"), ge=0, le=100)
    payment_terms_days: int = Field(default=30, ge=0, le=365)


class SettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int

    company_name: str | None
    business_email: EmailStr | None
    phone: str | None
    website: str | None
    billing_address: str | None
    tax_id: str | None
    logo_path: str | None

    currency: str
    date_format: str
    timezone: str

    invoice_prefix: str
    default_vat_rate: Decimal
    payment_terms_days: int

    created_at: datetime
    updated_at: datetime
