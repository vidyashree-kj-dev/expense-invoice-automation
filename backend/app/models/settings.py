
from sqlalchemy import (
    String,
    Integer,
    ForeignKey,
    DateTime,
    Numeric,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.database import Base


class UserSettings(Base):
    __tablename__ = "user_settings"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        unique=True,
        nullable=False,
        index=True
    )

    # Company Profile
    company_name: Mapped[str | None] = mapped_column(
        String(200),
        nullable=True
    )
    business_email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )
    phone: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True
    )
    website: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )
    billing_address: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True
    )
    tax_id: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )
    logo_path: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True
    )

    # Preferences
    currency: Mapped[str] = mapped_column(
        String(3),
        default="EUR",
        nullable=False
    )
    date_format: Mapped[str] = mapped_column(
        String(30),
        default="DD/MM/YYYY",
        nullable=False
    )
    timezone: Mapped[str] = mapped_column(
        String(100),
        default="Asia/Kolkata",
        nullable=False
    )

    # Invoice Settings
    invoice_prefix: Mapped[str] = mapped_column(
        String(20),
        default="INV",
        nullable=False
    )
    default_vat_rate: Mapped[float] = mapped_column(
        Numeric(5, 2),
        default=19.00,
        nullable=False
    )
    payment_terms_days: Mapped[int] = mapped_column(
        Integer,
        default=30,
        nullable=False
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
